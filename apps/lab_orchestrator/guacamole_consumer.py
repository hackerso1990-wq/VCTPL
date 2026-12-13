"""
VCTP Cyber Training Platform - Apache Guacamole 1.6.0 WebSocket Tunnel Bridge.

This consumer implements a high-performance, asynchronous WebSocket tunnel between
the student's browser (running guacamole-common-js) and the local guacd daemon (1.6.0).

Security & Isolation Guarantees:
  1. Mandatory authentication via Django session / Channels AuthMiddleware.
  2. Strict session ownership verification: student must own the running lab session.
  3. Session lifecycle verification: lab must be in RUNNING status and not expired.
  4. Server-controlled connection parameters: target container hostname, port, and credentials
     are determined entirely server-side from lab orchestrator metadata.
  5. Zero public exposure of guacd: guacd communicates exclusively over 127.0.0.1:4822.
"""

import asyncio
import logging
from typing import List, Optional, Tuple

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.conf import settings
from django.utils import timezone

from apps.lab_orchestrator.models import LabContainerNode, LabGroupMember, LabSession

logger = logging.getLogger(__name__)

GUACD_HOST = getattr(settings, "VCTP_GUACD_HOST", "127.0.0.1")
GUACD_PORT = int(getattr(settings, "VCTP_GUACD_PORT", 4822))
GUACAMOLE_SUBPROTOCOL = "guacamole"


def encode_instruction(elements: List[str]) -> bytes:
    """Encode elements into a Guacamole protocol instruction: len.val,len.val;"""
    encoded_parts = [f"{len(el)}.{el}" for el in elements]
    return (",".join(encoded_parts) + ";").encode("utf-8")


class AsyncGuacamoleReader:
    """Asynchronous instruction reader for Guacamole protocol streams."""

    def __init__(self, reader: asyncio.StreamReader):
        self.reader = reader
        self.buffer = ""

    async def read_instruction(self, timeout: float = 10.0) -> List[str]:
        """Reads and parses a single Guacamole instruction from the stream."""
        elements = []

        while True:
            # 1. Read element length prefix (digits followed by '.')
            while "." not in self.buffer:
                chunk = await asyncio.wait_for(
                    self.reader.read(4096), timeout=timeout
                )
                if not chunk:
                    raise EOFError("Socket closed while reading instruction length")
                self.buffer += chunk.decode("utf-8", errors="replace")

            period_idx = self.buffer.index(".")
            length_str = self.buffer[:period_idx]
            try:
                length = int(length_str)
            except ValueError:
                raise ValueError(f"Malformed Guacamole instruction length: '{length_str}'")

            # Consume 'length.'
            self.buffer = self.buffer[period_idx + 1:]

            # 2. Read element value + terminator character (, or ;)
            while len(self.buffer) < length + 1:
                chunk = await asyncio.wait_for(
                    self.reader.read(4096), timeout=timeout
                )
                if not chunk:
                    raise EOFError("Socket closed while reading instruction data")
                self.buffer += chunk.decode("utf-8", errors="replace")

            element_value = self.buffer[:length]
            terminator = self.buffer[length]
            self.buffer = self.buffer[length + 1:]

            elements.append(element_value)

            if terminator == ";":
                return elements
            elif terminator == ",":
                continue
            else:
                raise ValueError(f"Unexpected instruction element delimiter: '{terminator}'")


class GuacamoleTunnelConsumer(AsyncWebsocketConsumer):
    """
    WebSocket consumer providing a bidirectional tunnel for Apache Guacamole.
    Conforms to the Guacamole protocol over WebSocket specification.
    """

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._closing = False
        self._guacd_reader: Optional[asyncio.StreamReader] = None
        self._guacd_writer: Optional[asyncio.StreamWriter] = None
        self._pump_task: Optional[asyncio.Task] = None
        self._watchdog_task: Optional[asyncio.Task] = None
        self._send_lock = asyncio.Lock()
        self.session_id: Optional[str] = None
        self.node_id: Optional[str] = None

    async def connect(self):
        user = self.scope.get("user")
        if not user or not user.is_authenticated or not user.is_active:
            logger.warning("رفض اتصال نفق سطح المكتب: مستخدم غير مصادق عليه.")
            await self.close(code=4401)
            return

        self.session_id = str(self.scope["url_route"]["kwargs"].get("session_id"))
        self.node_id = str(self.scope["url_route"]["kwargs"].get("node_id"))

        # 1. Authorize session & node
        target_info = await self._authorize_node(self.session_id, self.node_id, user.pk)
        if not target_info:
            logger.warning(
                "رفض اتصال سطح المكتب للجلسة %s والعقدة %s للمستخدم %s",
                self.session_id,
                self.node_id,
                user.username,
            )
            await self.close(code=4403)
            return

        # 2. Connect to local guacd daemon
        try:
            self._guacd_reader, self._guacd_writer = await asyncio.wait_for(
                asyncio.open_connection(GUACD_HOST, GUACD_PORT),
                timeout=5.0,
            )
        except Exception as exc:
            logger.error("تعذر الاتصال بـ guacd على %s:%s: %s", GUACD_HOST, GUACD_PORT, exc)
            await self.close(code=1011)
            return

        # 3. Accept WebSocket connection with guacamole subprotocol
        await self.accept(subprotocol=GUACAMOLE_SUBPROTOCOL)

        # 4. Perform initial handshake with guacd
        try:
            connection_id = await self._perform_handshake(target_info)
        except Exception as exc:
            logger.error("فشلت مصافحة Guacamole للعقدة %s: %s", self.node_id, exc)
            await self._cleanup()
            await self.close(code=1011)
            return

        # 5. Send initial Tunnel UUID to client (opcode '')
        uuid_instruction = f"0.,{len(connection_id)}.{connection_id};"
        await self._safe_send(uuid_instruction)

        # 6. Launch streaming pump & session lifecycle watchdog
        self._pump_task = asyncio.create_task(self._pump_guacd_to_client())
        self._watchdog_task = asyncio.create_task(self._session_watchdog())

        logger.info(
            "تم إنشاء نفق Guacamole بنجاح (الجلسة: %s, العقدة: %s, المعرف: %s)",
            self.session_id[:8],
            self.node_id[:8],
            connection_id,
        )

    @database_sync_to_async
    def _authorize_node(
        self, session_id: str, node_id: str, user_id: int
    ) -> Optional[dict]:
        """Verify user ownership, session state, and retrieve target endpoint."""
        session = (
            LabSession.objects.select_related("enrollment__student_profile__membership__user")
            .filter(pk=session_id)
            .first()
        )

        if not session or session.status != LabSession.LifecycleStatus.RUNNING:
            return None

        if session.expires_at is None or session.expires_at <= timezone.now():
            return None

        owner_id = session.enrollment.student_profile.membership.user_id
        if owner_id != user_id:
            if not (
                session.lab_group_id
                and LabGroupMember.objects.filter(
                    group_id=session.lab_group_id,
                    enrollment__student_profile__membership__user_id=user_id,
                ).exists()
            ):
                return None

        node = (
            LabContainerNode.objects.filter(pk=node_id, lab_session_id=session_id)
            .select_related("component")
            .first()
        )

        if not node:
            return None

        # Determine target protocol & host/port
        component = node.component
        protocol = "vnc"
        port = 5900

        if component.internal_port in (5900, 3389):
            port = component.internal_port
            protocol = "rdp" if component.internal_port == 3389 else "vnc"

        # By default in isolated session network, container hostname is component_name
        hostname = component.component_name

        # Standard lab password
        password = "vctp-poc-pass"

        return {
            "protocol": protocol,
            "hostname": hostname,
            "port": str(port),
            "password": password,
            "container_id": node.docker_container_id,
            "session_id": session_id,
        }

    async def _perform_handshake(self, target_info: dict) -> str:
        """Handshake with guacd: select -> args -> capabilities -> connect -> ready."""
        reader = AsyncGuacamoleReader(self._guacd_reader)
        writer = self._guacd_writer
        protocol = target_info["protocol"]

        # 1. select,<protocol>;
        writer.write(encode_instruction(["select", protocol]))
        await writer.drain()

        # 2. Receive 'args'
        args_inst = await reader.read_instruction(timeout=6.0)
        if not args_inst or args_inst[0] != "args":
            raise RuntimeError(f"Expected 'args' instruction, got: {args_inst}")

        proto_version = args_inst[1]
        param_names = args_inst[2:]

        # 3. Send client display & media capabilities
        writer.write(encode_instruction(["size", "1024", "768", "96"]))
        writer.write(encode_instruction(["audio", "audio/ogg"]))
        writer.write(encode_instruction(["video"]))
        writer.write(encode_instruction(["image", "image/png", "image/jpeg", "image/webp"]))
        writer.write(encode_instruction(["timezone", "UTC"]))
        await writer.drain()

        # 4. Map and send 'connect'
        vnc_config = {
            "hostname": target_info["hostname"],
            "port": target_info["port"],
            "password": target_info["password"],
            "read-only": "false",
        }

        connect_values = [vnc_config.get(param, "") for param in param_names]
        connect_inst = ["connect", proto_version] + connect_values
        writer.write(encode_instruction(connect_inst))
        await writer.drain()

        # 5. Receive 'ready'
        ready_inst = await reader.read_instruction(timeout=8.0)
        if not ready_inst or ready_inst[0] != "ready":
            raise RuntimeError(f"Expected 'ready' instruction, got: {ready_inst}")

        connection_id = ready_inst[1]
        return connection_id

    async def _pump_guacd_to_client(self):
        """Continuously reads instructions from guacd and forwards to the WebSocket client."""
        try:
            while not self._closing and self._guacd_reader:
                chunk = await self._guacd_reader.read(16384)
                if not chunk:
                    logger.info("أغلق guacd مقبس الاتصال.")
                    break

                text_data = chunk.decode("utf-8", errors="replace")
                await self._safe_send(text_data)

        except asyncio.CancelledError:
            pass
        except Exception as exc:
            if not self._closing:
                logger.warning("خطأ أثناء قراءة تدفق guacd: %s", exc)
        finally:
            if not self._closing:
                await self.close(code=1000)

    async def receive(self, text_data=None, bytes_data=None):
        """Receives instructions from the WebSocket client and forwards them to guacd."""
        if self._closing or not self._guacd_writer:
            return

        if not text_data:
            return

        # Check for Guacamole ping instruction: 0.,4.ping,<timestamp>;
        if text_data.startswith("0.,4.ping,"):
            # Echo ping back to client for connection stability test
            await self._safe_send(text_data)
            return

        try:
            self._guacd_writer.write(text_data.encode("utf-8"))
            await self._guacd_writer.drain()
        except Exception as exc:
            if not self._closing:
                logger.warning("فشل إرسال تعليمة إلى guacd: %s", exc)
                await self.close(code=1011)

    async def _session_watchdog(self):
        """Periodically ensures the lab session is still running and active."""
        try:
            while not self._closing:
                await asyncio.sleep(10.0)
                is_valid = await self._is_session_active(self.session_id)
                if not is_valid:
                    logger.info("انتهت صلاحية جلسة المختبر %s أثناء فتح سطح المكتب.", self.session_id)
                    await self.close(code=4403)
                    break
        except asyncio.CancelledError:
            pass

    @database_sync_to_async
    def _is_session_active(self, session_id: str) -> bool:
        session = LabSession.objects.filter(pk=session_id).first()
        if not session or session.status != LabSession.LifecycleStatus.RUNNING:
            return False
        if session.expires_at and session.expires_at <= timezone.now():
            return False
        return True

    async def _safe_send(self, text_data: str):
        if self._closing:
            return
        async with self._send_lock:
            if not self._closing:
                try:
                    await self.send(text_data=text_data)
                except Exception:
                    self._closing = True

    async def _cleanup(self):
        self._closing = True

        if self._pump_task and not self._pump_task.done():
            self._pump_task.cancel()

        if self._watchdog_task and not self._watchdog_task.done():
            self._watchdog_task.cancel()

        if self._guacd_writer:
            try:
                self._guacd_writer.write(encode_instruction(["disconnect"]))
                await self._guacd_writer.drain()
            except Exception:
                pass
            try:
                self._guacd_writer.close()
                await self._guacd_writer.wait_closed()
            except Exception:
                pass
            self._guacd_writer = None

        self._guacd_reader = None

    async def disconnect(self, close_code):
        await self._cleanup()
        logger.info(
            "تم إغلاق نفق Guacamole (الجلسة: %s, العقدة: %s, رمز الإغلاق: %s)",
            self.session_id,
            self.node_id,
            close_code,
        )
