import sys
from decimal import Decimal
from django.core.management.base import BaseCommand
from apps.lab_orchestrator.models import DockerHost, ResourceReservation, ComponentResourceProfile
from apps.lab_orchestrator.resource_manager import ResourceManager
from apps.lab_orchestrator.docker_host import DockerHostClient

class Command(BaseCommand):
    help = "اكتشاف ومزامنة السعة العتادية لخادم Docker وتحديث ميزانيات الموارد للمختبرات"

    def add_arguments(self, parser):
        parser.add_argument(
            "--daemon-url",
            type=str,
            default=None,
            help="عنوان Docker Daemon المراد اكتشافه (الافتراضي: unix://var/run/docker.sock)",
        )
        parser.add_argument(
            "--seed-profiles",
            action="store_true",
            help="تهيئة ملفات الموارد الافتراضية المعتمدة (Archetypes)",
        )
        parser.add_argument(
            "--reserve-cpu",
            type=float,
            default=None,
            help="تحديث احتياطي النظام للمعالج (Cores)",
        )
        parser.add_argument(
            "--reserve-ram-mb",
            type=int,
            default=None,
            help="تحديث احتياطي النظام للذاكرة (MB)",
        )

    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING("=== [VCTP Resource Manager] اكتشاف السعة العتادية وميزانية الموارد ==="))
        
        rm = ResourceManager()

        # Seed profiles if requested or if none exist
        if options["seed_profiles"] or not ComponentResourceProfile.objects.exists():
            self.stdout.write(self.style.WARNING("جاري فحص وتهيئة ملفات الموارد الافتراضية (Resource Profiles)..."))
            created = rm.ensure_default_profiles()
            self.stdout.write(self.style.SUCCESS(f"تم إنشاء/تحديث {len(created)} ملفات موارد معتمدة."))

        daemon_url = options.get("daemon_url")
        client = DockerHostClient(daemon_url=daemon_url) if daemon_url else rm.docker_host_client

        # Discover or get default host
        host = rm.get_or_create_primary_host()

        if options.get("reserve_cpu") is not None:
            host.system_reserved_cpu_cores = Decimal(str(options["reserve_cpu"]))
            self.stdout.write(self.style.SUCCESS(f"تم تحديث احتياطي المعالج إلى: {host.system_reserved_cpu_cores} Cores"))

        if options.get("reserve_ram_mb") is not None:
            host.system_reserved_memory_bytes = options["reserve_ram_mb"] * 1024 * 1024
            self.stdout.write(self.style.SUCCESS(f"تم تحديث احتياطي الذاكرة إلى: {options['reserve_ram_mb']} MB"))

        self.stdout.write("جاري الاستعلام المباشر من Docker Engine...")
        try:
            host = rm.sync_host_capacity(host)
            self.stdout.write(self.style.SUCCESS("✓ تم الاتصال بمحرك Docker ومزامنة البيانات بنجاح."))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f"✗ فشل الاتصال بمحرك Docker: {str(e)}"))
            return

        # Calculate current allocations
        active_reservations = host.reservations.filter(
            status__in=[ResourceReservation.Status.RESERVED, ResourceReservation.Status.ACTIVE]
        )
        total_reserved_cpu = sum(r.reserved_cpu_cores for r in active_reservations) or Decimal("0.0")
        total_reserved_mem = sum(r.reserved_memory_bytes for r in active_reservations) or 0
        total_containers = sum(r.allocated_containers_count for r in active_reservations) or 0

        free_cpu = max(Decimal("0.0"), host.effective_cpu_budget - total_reserved_cpu)
        free_mem_bytes = max(0, host.effective_memory_budget - total_reserved_mem)

        # Print formatted summary table
        self.stdout.write("\n" + "=" * 65)
        self.stdout.write(f"اسم الخادم:           {host.name}")
        self.stdout.write(f"عنوان Docker Daemon:  {host.daemon_url}")
        self.stdout.write(f"حالة الخادم:          {host.get_status_display()}")
        self.stdout.write(f"نظام التشغيل:         {host.operating_system or 'N/A'}")
        self.stdout.write(f"إصدار Docker:         {host.server_version or 'N/A'}")
        self.stdout.write("-" * 65)
        self.stdout.write(f"إجمالي المعالج المكتشف:    {host.total_cpu_cores} Cores")
        self.stdout.write(f"إجمالي الذاكرة المكتشفة:   {host.total_memory_bytes / (1024**3):.2f} GB ({host.total_memory_bytes // (1024*1024)} MB)")
        self.stdout.write("-" * 65)
        self.stdout.write(f"احتياطي النظام (CPU):     {host.system_reserved_cpu_cores} Cores")
        self.stdout.write(f"احتياطي النظام (RAM):     {host.system_reserved_memory_bytes / (1024**2):.0f} MB")
        self.stdout.write("-" * 65)
        self.stdout.write(f"ميزانية المختبرات الفعالة (CPU): {host.effective_cpu_budget} Cores")
        self.stdout.write(f"ميزانية المختبرات الفعالة (RAM): {host.effective_memory_budget / (1024**3):.2f} GB ({host.effective_memory_budget // (1024*1024)} MB)")
        self.stdout.write(f"الحد الأقصى للحاويات:            {host.max_containers_limit} containers")
        self.stdout.write("-" * 65)
        self.stdout.write(f"المحجوز حالياً (نشط):       {total_reserved_cpu} Cores | {total_reserved_mem // (1024*1024)} MB | {total_containers} حاويات ({active_reservations.count()} جلسات)")
        self.stdout.write(f"المتاح الفعلي الآن:         {free_cpu} Cores | {free_mem_bytes // (1024*1024)} MB")
        self.stdout.write("=" * 65 + "\n")
