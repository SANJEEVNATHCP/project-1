from django.conf import settings
from django.db import models

class AssessmentAttempt(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="attempts")
    module = models.ForeignKey("curriculum.Module", on_delete=models.CASCADE)
    score = models.PositiveSmallIntegerField()
    passed = models.BooleanField(db_index=True)
    answers = models.JSONField(default=dict)
    idempotency_key = models.CharField(max_length=200, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta: indexes = [models.Index(fields=["user", "module", "-created_at"])]
