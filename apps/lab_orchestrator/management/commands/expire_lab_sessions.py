from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.lab_orchestrator.models import LabSession
from apps.lab_orchestrator.service import LabOrchestrationService


class Command(BaseCommand):
    help = "إنهاء جلسات المختبر المنتهية وتنظيف موارد Docker"

    def handle(self, *args, **options):
        session_ids = list(
            LabSession.objects.filter(
                status=LabSession.LifecycleStatus.RUNNING,
                expires_at__lte=timezone.now(),
            ).values_list("id", flat=True)
        )

        if not session_ids:
            self.stdout.write("لا توجد جلسات منتهية الصلاحية.")
            return

        service = LabOrchestrationService()
        expired_count = 0

        for session_id in session_ids:
            try:
                if service.expire_session(session_id):
                    expired_count += 1
                    self.stdout.write(
                        self.style.SUCCESS(
                            f"تم إنهاء الجلسة وتنظيف مواردها: {session_id}"
                        )
                    )
                else:
                    self.stdout.write(
                        f"لم تكتمل معالجة الجلسة: {session_id}"
                    )
            except Exception as exc:
                self.stderr.write(
                    self.style.ERROR(
                        f"خطأ في الجلسة {session_id}: {exc}"
                    )
                )

        self.stdout.write(
            f"اكتملت المعالجة. الجلسات التي نُظفت بنجاح: {expired_count}"
        )
