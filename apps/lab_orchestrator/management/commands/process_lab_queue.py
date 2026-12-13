import logging
import time

from django.core.management.base import BaseCommand, CommandError
from django.db import close_old_connections, transaction
from django.utils import timezone

from apps.lab_orchestrator.models import LabSession
from apps.lab_orchestrator.service import LabOrchestrationService

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Process queued VCTP lab sessions using the existing orchestrator."

    def add_arguments(self, parser):
        parser.add_argument(
            "--once",
            action="store_true",
            help="Process at most one queued session, then exit.",
        )
        parser.add_argument(
            "--poll-interval",
            type=float,
            default=2.0,
            help="Seconds to wait when the queue is empty (default: 2).",
        )

    # ------------------------------------------------------------------
    # حجز ذري: يحجز جلسة QUEUED واحدة ويعيد معرّفها أو None.
    # يستخدم SELECT FOR UPDATE SKIP LOCKED داخل معاملة تُغلق فور
    # تسجيل الحجز (cleanup_status='CLAIMED')، فيبقى الحجز مسجّلًا في
    # قاعدة البيانات حتى بعد انتهاء المعاملة، مما يمنع عاملًا آخر من التقاط
    # نفس الجلسة.
    #
    # ملاحظة معمارية:
    # دورة حياة الجلسة (status) لا تتغير هنا، بل يتولاها محرك
    # LabOrchestrationService.provision_session عند الانتقال إلى PROVISIONING
    # ثم RUNNING مع ضبط started_at و expires_at و queue_position ذريًا.
    #
    # ملاحظة التزامن:
    # SELECT FOR UPDATE SKIP LOCKED معتمد في PostgreSQL ≥ 9.5.
    # إذا كانت قاعدة البيانات SQLite (بيئة الاختبار) فإن SKIP LOCKED
    # تتصرف كـ SELECT FOR UPDATE البسيطة، ولا تُثبت سلامة التزامن الحقيقي.
    # ------------------------------------------------------------------
    @staticmethod
    def _claim_one_queued_session():
        """
        يحجز جلسة QUEUED واحدة ذريًا تمهيدًا لتجهيزها.
        يُعيد session_id (str) عند النجاح، أو None إن لم تكن هناك جلسات.
        """
        with transaction.atomic():
            session = (
                LabSession.objects.select_for_update(skip_locked=True)
                .filter(
                    status=LabSession.LifecycleStatus.QUEUED,
                    cleanup_status="PENDING",
                )
                .order_by("created_at", "id")
                .first()
            )
            if session is None:
                return None

            # تسجيل الحجز المستمر بعد انتهاء المعاملة دون تغيير status هنا
            LabSession.objects.filter(
                pk=session.pk,
                status=LabSession.LifecycleStatus.QUEUED,
                cleanup_status="PENDING",
            ).update(
                cleanup_status="CLAIMED",
            )
            return str(session.pk)

    @staticmethod
    def _expire_overdue_sessions():
        """فحص وتنظيف الجلسات التي تجاوزت مدة صلاحيتها الزمنية تلقائيًا."""
        now = timezone.now()
        overdue_ids = list(
            LabSession.objects.filter(
                status=LabSession.LifecycleStatus.RUNNING,
                expires_at__lt=now,
            ).values_list("id", flat=True)[:5]
        )
        for s_id in overdue_ids:
            try:
                LabOrchestrationService().expire_session(s_id)
            except Exception as e:
                logger.warning("تعذر تنظيف الجلسة منتهية الصلاحية %s: %s", s_id, e)

    def handle(self, *args, **options):
        interval = options["poll_interval"]
        if interval <= 0:
            raise CommandError("--poll-interval must be greater than zero.")

        self.stdout.write(self.style.SUCCESS("VCTP queue worker started."))

        while True:
            close_old_connections()

            # تنظيف الجلسات منتهية الصلاحية واستعادة الحجوزات العالقة في كل دورة
            self._expire_overdue_sessions()
            stale_cutoff = timezone.now() - timezone.timedelta(minutes=5)
            LabSession.objects.filter(
                status=LabSession.LifecycleStatus.QUEUED,
                cleanup_status="CLAIMED",
                created_at__lt=stale_cutoff,
            ).update(cleanup_status="PENDING")

            session_id = self._claim_one_queued_session()

            if session_id is None:
                if options["once"]:
                    self.stdout.write("Queue is empty.")
                    return
                time.sleep(interval)
                continue

            self.stdout.write(f"Processing session {session_id}")

            try:
                # provision_session تتحقق من الحالة وتنتقل ذريًا إلى PROVISIONING
                # ثم RUNNING مع ضبط started_at و expires_at و queue_position=0.
                LabOrchestrationService().provision_session(session_id)

                self.stdout.write(
                    self.style.SUCCESS(f"Finished session {session_id}")
                )
            except Exception as exc:
                # محرك التشغيل مسؤول عن تسجيل حالة الفشل والتنظيف.
                logger.exception(
                    "Queue worker failed while processing session %s",
                    session_id,
                )
                self.stderr.write(
                    self.style.ERROR(
                        f"Session {session_id} failed: {exc}"
                    )
                )
                # إذا فشل التجهيز وبقيت الجلسة محجوزة كـ QUEUED+CLAIMED، نسجّل الفشل
                LabSession.objects.filter(
                    pk=session_id,
                    status=LabSession.LifecycleStatus.QUEUED,
                    cleanup_status="CLAIMED",
                ).update(
                    status=LabSession.LifecycleStatus.FAILED,
                    cleanup_status="FAILED",
                )

            if options["once"]:
                return
