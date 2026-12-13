from django.contrib import admin
from django.utils.html import format_html
from django.contrib import messages
from .models import (
    Lab, LabScenario, ScenarioComponent, LabAssignment, LabSession, LabContainerNode,
    DockerHost, ComponentResourceProfile, ResourceReservation
)
from .resource_manager import ResourceManager

class ScenarioComponentInline(admin.TabularInline):
    model = ScenarioComponent
    extra = 1
    fields = ('component_name', 'docker_image', 'resource_profile', 'cpu_limit', 'memory_limit', 'is_accessible_via_web')

@admin.register(Lab)
class LabAdmin(admin.ModelAdmin):
    list_display = ('name', 'difficulty', 'visibility', 'owner_university', 'status')
    list_filter = ('difficulty', 'visibility', 'status')
    search_fields = ('name',)

@admin.register(LabScenario)
class LabScenarioAdmin(admin.ModelAdmin):
    list_display = ('title', 'lab', 'version', 'time_limit_seconds', 'status')
    inlines = [ScenarioComponentInline]

@admin.register(ScenarioComponent)
class ScenarioComponentAdmin(admin.ModelAdmin):
    list_display = ('component_name', 'scenario', 'docker_image', 'resource_profile', 'memory_limit', 'cpu_limit', 'is_accessible_via_web')
    list_filter = ('scenario__lab', 'resource_profile__archetype')
    search_fields = ('component_name', 'docker_image')

@admin.register(LabAssignment)
class LabAssignmentAdmin(admin.ModelAdmin):
    list_display = ('lab_scenario', 'university_course', 'status', 'due_at')
    list_filter = ('status', 'university_course__university')

class LabContainerNodeInline(admin.TabularInline):
    model = LabContainerNode
    extra = 0
    readonly_fields = ('component', 'docker_container_id', 'assigned_host_port', 'created_at')

class ResourceReservationInline(admin.StackedInline):
    model = ResourceReservation
    extra = 0
    readonly_fields = ('host', 'reserved_cpu_cores', 'reserved_memory_bytes', 'allocated_containers_count', 'status', 'reserved_at', 'released_at')
    can_delete = False

@admin.register(LabSession)
class LabSessionAdmin(admin.ModelAdmin):
    list_display = ('id', 'enrollment', 'status', 'queue_position', 'expires_at', 'cleanup_status')
    list_filter = ('status', 'cleanup_status')
    readonly_fields = ('created_at',)
    inlines = [LabContainerNodeInline, ResourceReservationInline]

admin.site.register(LabContainerNode)


@admin.register(DockerHost)
class DockerHostAdmin(admin.ModelAdmin):
    list_display = (
        'name', 'status', 'is_active', 'total_cpu_cores', 
        'display_total_ram', 'effective_cpu_budget', 'display_effective_ram', 
        'max_containers_limit', 'last_heartbeat_at'
    )
    list_filter = ('status', 'is_active')
    search_fields = ('name', 'daemon_url')
    readonly_fields = ('server_version', 'operating_system', 'last_heartbeat_at', 'created_at', 'updated_at')
    actions = ['sync_host_capacity_action']

    fieldsets = (
        ("معلومات الاتصال والحالة", {
            'fields': ('name', 'daemon_url', 'is_active', 'status', 'server_version', 'operating_system', 'last_heartbeat_at')
        }),
        ("السعة العتادية المكتشفة", {
            'fields': ('total_cpu_cores', 'total_memory_bytes')
        }),
        ("احتياطي النظام والمنصة", {
            'fields': ('system_reserved_cpu_cores', 'system_reserved_memory_bytes')
        }),
        ("الميزانية المعتمدة للمختبرات (0 تعني تلقائي)", {
            'fields': ('cpu_budget_cores', 'memory_budget_bytes', 'max_containers_limit')
        }),
        ("التواريخ", {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )

    def display_total_ram(self, obj):
        return f"{obj.total_memory_bytes / (1024**3):.2f} GB"
    display_total_ram.short_description = "إجمالي الذاكرة"

    def display_effective_ram(self, obj):
        return f"{obj.effective_memory_budget / (1024**3):.2f} GB"
    display_effective_ram.short_description = "ميزانية الذاكرة الفعالة"

    def sync_host_capacity_action(self, request, queryset):
        rm = ResourceManager()
        count = 0
        for host in queryset:
            try:
                rm.sync_host_capacity(host)
                count += 1
            except Exception as e:
                self.message_user(request, f"فشل مزامنة الخادم {host.name}: {str(e)}", level=messages.ERROR)
        if count > 0:
            self.message_user(request, f"تمت مزامنة مواصفات {count} خادم بنجاح من Docker Engine.", level=messages.SUCCESS)
    sync_host_capacity_action.short_description = "مزامنة السعة العتادية والنبض من Docker Engine"


@admin.register(ComponentResourceProfile)
class ComponentResourceProfileAdmin(admin.ModelAdmin):
    list_display = (
        'name', 'archetype', 'image_pattern', 'cpu_limit', 
        'memory_limit', 'storage_limit_mb', 'is_approved', 'is_default'
    )
    list_filter = ('archetype', 'is_approved', 'is_default')
    search_fields = ('name', 'image_pattern', 'description')
    actions = ['approve_profiles', 'unapprove_profiles']

    fieldsets = (
        ("المواصفات والتصنيف", {
            'fields': ('name', 'archetype', 'image_pattern', 'description')
        }),
        ("حدود الموارد", {
            'fields': ('cpu_limit', 'memory_limit', 'memory_limit_bytes', 'storage_limit_mb')
        }),
        ("سياسة الاعتماد والافتراض", {
            'fields': ('is_approved', 'is_default')
        }),
    )

    def approve_profiles(self, request, queryset):
        updated = queryset.update(is_approved=True)
        self.message_user(request, f"تم اعتماد {updated} ملف موارد بنجاح.", level=messages.SUCCESS)
    approve_profiles.short_description = "اعتماد الملفات المحددة للمختبرات"

    def unapprove_profiles(self, request, queryset):
        updated = queryset.update(is_approved=False)
        self.message_user(request, f"تم إلغاء اعتماد {updated} ملف موارد.", level=messages.WARNING)
    unapprove_profiles.short_description = "إلغاء اعتماد الملفات المحددة"


@admin.register(ResourceReservation)
class ResourceReservationAdmin(admin.ModelAdmin):
    list_display = (
        'id', 'session_link', 'host', 'reserved_cpu_cores', 
        'display_reserved_ram', 'allocated_containers_count', 'status', 'reserved_at', 'released_at'
    )
    list_filter = ('status', 'host')
    search_fields = ('session__id', 'session__enrollment__student_profile__membership__user__username')
    readonly_fields = (
        'session', 'host', 'reserved_cpu_cores', 'reserved_memory_bytes', 
        'allocated_containers_count', 'status', 'reserved_at', 'released_at'
    )

    def display_reserved_ram(self, obj):
        return f"{obj.reserved_memory_bytes // (1024*1024)} MB"
    display_reserved_ram.short_description = "الذاكرة المحجوزة"

    def session_link(self, obj):
        return format_html('<a href="/admin/lab_orchestrator/labsession/{}/change/">جلسة {}</a>', obj.session.id, str(obj.session.id)[:8])
    session_link.short_description = "جلسة المختبر"

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

