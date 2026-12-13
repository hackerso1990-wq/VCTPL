"""خدمة الإشعارات المركزية للمنصة."""
from typing import Optional
from apps.authentication.models import Notification, User
from apps.universities.models import University


def send_notification(
    recipient: User,
    *,
    notification_type: str = Notification.NotificationType.GENERAL,
    title: str,
    message: str,
    university: Optional[University] = None,
    entity_type: str = "",
    entity_id: str = "",
) -> Notification:
    return Notification.objects.create(
        recipient=recipient,
        university=university,
        notification_type=notification_type,
        title=title,
        message=message,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id else "",
    )
