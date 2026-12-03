from django.urls import path
from .views import ImproveResumeView, HealthCheckView

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("improve-resume/", ImproveResumeView.as_view(), name="improve-resume"),
]
