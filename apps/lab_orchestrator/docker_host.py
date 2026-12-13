import logging
import os
from decimal import Decimal
from typing import Any, Dict, List, Optional

import docker
import docker.errors

logger = logging.getLogger(__name__)


class DockerHostUnavailableError(RuntimeError):
    """خطأ عدم إتاحة خادم أو محرك Docker."""


class DockerHostClient:
    """
    طبقة التجريد والاتصال بمحرك Docker (Docker Host Abstraction Layer).
    
    تتيح عزل بقية أجزاء المنصة عن تفاصيل الاتصال بخادم Docker واحد،
    وتوفر واجهة موحدة لاكتشاف السعة العتادية، والتحقق الصارم من وجود الصور
    محلياً دون سحبها تلقائياً، وإدارة الحاويات والشبكات.
    """

    def __init__(self, client: Optional[docker.DockerClient] = None, daemon_url: Optional[str] = None):
        self._daemon_url = daemon_url or os.environ.get("DOCKER_HOST") or "unix://var/run/docker.sock"
        if client is not None:
            self.client = client
        else:
            try:
                if self._daemon_url.startswith("unix://"):
                    self.client = docker.from_env()
                else:
                    self.client = docker.DockerClient(base_url=self._daemon_url)
                self.ping()
            except Exception as exc:
                logger.error("تعذر تهيئة الاتصال بمحرك Docker على %s: %s", self._daemon_url, exc)
                raise DockerHostUnavailableError(f"محرك Docker غير متاح على ({self._daemon_url}): {exc}") from exc

    def ping(self) -> bool:
        """فحص استجابة محرك Docker والتأكد من جاهزيته."""
        try:
            return bool(self.client.ping())
        except Exception as exc:
            logger.warning("فشل فحص نبض محرك Docker: %s", exc)
            return False

    def discover_capacity(self) -> Dict[str, Any]:
        """
        اكتشاف السعة العتادية والتشغيلية الموثوقة من Docker Engine.
        يستخرج عدد الأنوية NCPU، وإجمالي الذاكرة MemTotal بالبايت،
        ومعلومات نظام التشغيل ونسخة الخادم والحاويات النشطة.
        """
        try:
            info = self.client.info() or {}
            ncpu = int(info.get("NCPU") or 1)
            mem_total = int(info.get("MemTotal") or 0)
            os_name = str(info.get("OperatingSystem") or "")
            server_version = str(info.get("ServerVersion") or "")
            containers_total = int(info.get("Containers") or 0)
            containers_running = int(info.get("ContainersRunning") or 0)

            return {
                "ncpu": Decimal(str(ncpu)),
                "mem_total_bytes": mem_total,
                "operating_system": os_name,
                "server_version": server_version,
                "containers_total": containers_total,
                "containers_running": containers_running,
            }
        except Exception as exc:
            logger.error("فشل اكتشاف سعة خادم Docker: %s", exc)
            raise DockerHostUnavailableError(f"فشل جلب معلومات سعة الخادم من Docker: {exc}") from exc

    def image_exists_locally(self, image_name: str) -> bool:
        """
        التحقق الصارم من وجود صورة Docker محلياً على الخادم.
        
        ملاحظة معمارية إلزامية:
        هذه الدالة تفحص الصور الموجودة فقط عبر client.images.get.
        لا تقوم إطلاقاً بسحب الصورة (No Auto-Pull) عند غيابها،
        تطبيقاً لقرار الأمان واستقرار ميزانية الموارد المعتمد للمنصة.
        """
        clean_name = (image_name or "").strip()
        if not clean_name:
            return False
        try:
            self.client.images.get(clean_name)
            return True
        except docker.errors.ImageNotFound:
            logger.warning("صورة Docker المطلوبة غير موجودة محلياً على الخادم: %s", clean_name)
            return False
        except Exception as exc:
            logger.warning("خطأ أثناء الاستعلام عن وجود الصورة %s محلياً: %s", clean_name, exc)
            return False

    def get_image_details(self, image_name: str) -> Optional[Dict[str, Any]]:
        """جلب الخصائص الفنية للصورة المحلية (الحجم، المعمارية، نظام التشغيل، التاقات)."""
        try:
            img = self.client.images.get(image_name)
            attrs = img.attrs or {}
            return {
                "id": img.id,
                "short_id": getattr(img, "short_id", str(img.id)[:12]),
                "tags": img.tags or [],
                "size_bytes": attrs.get("Size", 0),
                "architecture": attrs.get("Architecture", ""),
                "os": attrs.get("Os", ""),
                "created": attrs.get("Created", ""),
                "labels": (attrs.get("Config") or {}).get("Labels") or {},
            }
        except docker.errors.ImageNotFound:
            return None
        except Exception as exc:
            logger.warning("تعذر جلب تفاصيل الصورة %s: %s", image_name, exc)
            return None
