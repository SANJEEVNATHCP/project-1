from django.conf import settings
from django.db import models

class Submission(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending"; APPROVED = "approved"; REVISION = "revision_requested"
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="submissions")
    assignment = models.ForeignKey("curriculum.Assignment", on_delete=models.CASCADE)
    file = models.FileField(upload_to="submissions/%Y/%m/", null=True, blank=True)
    text = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                 on_delete=models.SET_NULL, related_name="reviews")
    feedback = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta: indexes = [models.Index(fields=["status", "-created_at"])]
