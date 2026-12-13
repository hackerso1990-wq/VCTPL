import asyncio
import logging

import docker
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.utils import timezone

from apps.lab_orchestrator.models import LabContainerNode, LabSession

logger = logging.getLogger(__name__)


class LabTerminalConsumer(AsyncJsonWebsocketConsumer):
    """طرفية تفاعلية مستمرة داخل حاوية جلسة المختبر."""

    async def connect(self):
        user = self.scope.get("user")

        if not user or not user.is_authenticated:
            await self.close(code=4401)
            return

        self._closing = False
        self._stream = None
        self._raw_socket = None
        self._docker_client = None
        self._exec_id = None
        self._reader_task = None
        self._send_lock = asyncio.Lock()

        session_id = self.scope["url_route"]["kwargs"]["session_id"]
        node_id = self.scope["url_route"]["kwargs"]["node_id"]

        container_id = await self.authorize_container(
            session_id, node_id, user.pk
        )

        if not container_id:
            await self.close(code=4403)
            return

        try:
            (
                self._docker_client,
                self._exec_id,
                self._stream,
                self._raw_socket,
            ) = await asyncio.to_thread(
                self._start_terminal, container_id
            )
        except Exception:
            logger.exception("تعذر إنشاء الطرفية التفاعلية")
            await self.close(code=1011)
            return

        await self.accept()

        self._reader_task = asyncio.create_task(
            self._read_terminal_output()
        )

        await self._safe_send({
            "type": "ready",
            "message": "الطرفية التفاعلية جاهزة.",
            "protocol": "json",
            "input_format": {
                "type": "input",
                "data": "نص الإدخال أو محارف التحكم",
            },
            "resize_format": {
                "type": "resize",
                "cols": 80,
                "rows": 24,
            },
        })

    @database_sync_to_async
    def authorize_container(self, session_id, node_id, user_id):
        session = (
            LabSession.objects
            .select_related(
                "enrollment__student_profile__membership__user"
            )
            .filter(pk=session_id)
            .first()
        )

        if session is None:
            return None

        if session.status != LabSession.LifecycleStatus.RUNNING:
            return None

        if (
            session.expires_at is None
            or session.expires_at <= timezone.now()
        ):
            return None

        owner_id = session.enrollment.student_profile.membership.user_id
        if owner_id != user_id:
            return None

        return (
            LabContainerNode.objects
            .filter(
                pk=node_id,
                lab_session_id=session_id,
            )
            .exclude(docker_container_id__isnull=True)
            .exclude(docker_container_id="")
            .values_list("docker_container_id", flat=True)
            .first()
        )

    @staticmethod
    def _start_terminal(container_id):
        client = docker.from_env()
        stream = None

        try:
            container = client.containers.get(container_id)

            if container.status != "running":
                raise RuntimeError("Lab container is not running")

            # إنشاء جلسة PTY تفاعلية مع stdin و stdout و stderr.
            exec_info = client.api.exec_create(
                container=container.id,
                cmd=["/bin/sh", "-i"],
                stdin=True,
                stdout=True,
                stderr=True,
                tty=True,
            )

            exec_id = exec_info["Id"]

            stream = client.api.exec_start(
                exec_id,
                socket=True,
                tty=True,
            )

            # فك أغلفة Socket الخاصة بـ Docker SDK للوصول
            # إلى مقبس الاتصال الخام المستخدم للإرسال والاستقبال.
            raw_socket = stream
            for _ in range(5):
                inner = getattr(raw_socket, "_sock", None)
                if inner is None:
                    break
                raw_socket = inner

            if not hasattr(raw_socket, "recv") or not hasattr(
                raw_socket, "sendall"
            ):
                raise RuntimeError("Unsupported Docker socket type")

            return client, exec_id, stream, raw_socket

        except Exception:
            if stream is not None:
                try:
                    stream.close()
                except Exception:
                    pass
            client.close()
            raise

    async def receive_json(self, content, **kwargs):
        if self._closing or self._raw_socket is None:
            return

        message_type = content.get("type")

        if message_type == "input":
            data = content.get("data")

            if not isinstance(data, str):
                await self._safe_send({
                    "type": "error",
                    "message": "يجب أن يكون data نصًا.",
                })
                return

            if len(data) > 8192:
                await self._safe_send({
                    "type": "error",
                    "message": "حجم الإدخال يتجاوز الحد المسموح.",
                })
                return

            try:
                # يتضمن ذلك Ctrl+C عندما تكون data مساوية لـ \x03.
                await asyncio.to_thread(
                    self._raw_socket.sendall,
                    data.encode("utf-8"),
                )
            except Exception:
                if not self._closing:
                    await self._safe_send({
                        "type": "error",
                        "message": "انقطع الاتصال بالطرفية.",
                    })
                    await self.close(code=1011)

        elif message_type == "resize":
            cols = content.get("cols")
            rows = content.get("rows")

            if (
                type(cols) is not int
                or type(rows) is not int
                or not 1 <= cols <= 500
                or not 1 <= rows <= 300
            ):
                await self._safe_send({
                    "type": "error",
                    "message": "أبعاد الطرفية غير صالحة.",
                })
                return

            try:
                await asyncio.to_thread(
                    self._docker_client.api.exec_resize,
                    self._exec_id,
                    height=rows,
                    width=cols,
                )
            except Exception:
                logger.exception("تعذر تغيير حجم الطرفية")
                await self._safe_send({
                    "type": "error",
                    "message": "تعذر تغيير حجم الطرفية.",
                })

        else:
            await self._safe_send({
                "type": "error",
                "message": "نوع الرسالة غير مدعوم.",
            })

    async def _read_terminal_output(self):
        try:
            while not self._closing:
                chunk = await asyncio.to_thread(
                    self._raw_socket.recv, 4096
                )

                if not chunk:
                    await self._safe_send({
                        "type": "terminal_exit",
                        "message": "انتهى اتصال الطرفية.",
                    })
                    break

                await self._safe_send({
                    "type": "output",
                    "data": chunk.decode("utf-8", errors="replace"),
                })

        except asyncio.CancelledError:
            raise
        except Exception:
            if not self._closing:
                logger.info("انتهى اتصال مخرجات الطرفية")
        finally:
            if not self._closing:
                await self.close()

    async def _safe_send(self, payload):
        if self._closing:
            return

        async with self._send_lock:
            if not self._closing:
                await self.send_json(payload)

    async def disconnect(self, close_code):
        self._closing = True

        # إغلاق المقبس أولًا لفك أي عملية recv معلقة.
        if self._stream is not None:
            try:
                self._stream.close()
            except Exception:
                pass

        if self._raw_socket is not None:
            try:
                self._raw_socket.close()
            except Exception:
                pass

        task = self._reader_task
        if task is not None and task is not asyncio.current_task():
            task.cancel()
            try:
                await task
            except (asyncio.CancelledError, Exception):
                pass

        if self._docker_client is not None:
            try:
                await asyncio.to_thread(self._docker_client.close)
            except Exception:
                pass
