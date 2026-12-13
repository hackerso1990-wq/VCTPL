from django.urls import path

from apps.lab_orchestrator.consumers import LabTerminalConsumer
from apps.lab_orchestrator.guacamole_consumer import GuacamoleTunnelConsumer

websocket_urlpatterns = [
    path(
        "ws/labs/<uuid:session_id>/nodes/<uuid:node_id>/terminal/",
        LabTerminalConsumer.as_asgi(),
        name="lab-terminal",
    ),
    path(
        "ws/labs/<uuid:session_id>/nodes/<uuid:node_id>/desktop/",
        GuacamoleTunnelConsumer.as_asgi(),
        name="lab-desktop-tunnel",
    ),
]
