from django.conf import settings
from django.db import models

class ModuleProgress(models.Model):
    class Status(models.TextChoices):
        LOCKED = "locked"; ACTIVE = "active"; MASTERED = "mastered"
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="module_progress")
    module = models.ForeignKey("curriculum.Module", on_delete=models.CASCADE, related_name="progress")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.LOCKED, db_index=True)
    best_score = models.PositiveSmallIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)
    class Meta:
        unique_together = [("user", "module")]
        indexes = [models.Index(fields=["user", "status"])]

class StepCompletion(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="steps")
    topic = models.ForeignKey("curriculum.Topic", on_delete=models.CASCADE, related_name="completions")
    step = models.CharField(max_length=40)  # learn/watch/explore/practice/challenge/results
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta: unique_together = [("user", "topic", "step")]

class XPLedger(models.Model):
    """Append-only XP. Idempotency key prevents double-award on retries."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="xp_entries")
    amount = models.IntegerField()
    reason = models.CharField(max_length=200)
    idempotency_key = models.CharField(max_length=200, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta: indexes = [models.Index(fields=["user", "-created_at"])]

class Badge(models.Model):
    code = models.CharField(max_length=60, unique=True)
    title = models.CharField(max_length=120)

class UserBadge(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="badges")
    badge = models.ForeignKey(Badge, on_delete=models.CASCADE)
    awarded_at = models.DateTimeField(auto_now_add=True)
    class Meta: unique_together = [("user", "badge")]

class Note(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notes")
    topic = models.ForeignKey("curriculum.Topic", on_delete=models.CASCADE)
    text = models.TextField()
    updated_at = models.DateTimeField(auto_now=True)
    class Meta: unique_together = [("user", "topic")]

class VideoProgress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    topic = models.ForeignKey("curriculum.Topic", on_delete=models.CASCADE)
    seconds_watched = models.PositiveIntegerField(default=0)
    completed = models.BooleanField(default=False)
    class Meta: unique_together = [("user", "topic")]
