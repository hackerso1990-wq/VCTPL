from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import (
    User, UniversityMembership, StudentProfile, 
    InstructorProfile, Role, Permission, RolePermission, UserRole, AuditLog
)

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'is_staff', 'is_active', 'date_joined')

@admin.register(UniversityMembership)
class UniversityMembershipAdmin(admin.ModelAdmin):
    list_display = ('user', 'university', 'membership_type', 'status', 'created_at')
    list_filter = ('membership_type', 'status', 'university')
    search_fields = ('user__username', 'university__name')

@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ('student_number', 'membership', 'department', 'academic_level')
    search_fields = ('student_number', 'membership__user__username')

@admin.register(InstructorProfile)
class InstructorProfileAdmin(admin.ModelAdmin):
    list_display = ('membership', 'employee_number', 'department', 'job_title')
    search_fields = ('membership__user__username', 'employee_number')

admin.site.register(Role)
admin.site.register(Permission)
admin.site.register(RolePermission)
admin.site.register(UserRole)

@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ('action', 'actor', 'university', 'outcome', 'created_at')
    list_filter = ('outcome', 'action', 'university')
    readonly_fields = ('created_at',)
