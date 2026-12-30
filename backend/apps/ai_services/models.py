from django.conf import settings
from django.db import models

class AIInteraction(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ai_interactions")
    feature = models.CharField(max_length=60, default="tutor", db_index=True)
    prompt = models.TextField()
    response = models.TextField()
    mode = models.CharField(max_length=10, default="demo")  # demo | live
    created_at = models.DateTimeField(auto_now_add=True)
