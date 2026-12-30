from django.db import models

class Phase(models.Model):
    number = models.PositiveSmallIntegerField(unique=True)
    title = models.CharField(max_length=200)
    class Meta: ordering = ["number"]

class Module(models.Model):
    phase = models.ForeignKey(Phase, on_delete=models.CASCADE, related_name="modules")
    number = models.PositiveSmallIntegerField(unique=True, db_index=True)
    title = models.CharField(max_length=200)
    boss_pass_score = models.PositiveSmallIntegerField(default=70)
    class Meta: ordering = ["number"]

class Topic(models.Model):
    module = models.ForeignKey(Module, on_delete=models.CASCADE, related_name="topics")
    order = models.PositiveSmallIntegerField(default=1)
    title = models.CharField(max_length=200)
    class Meta:
        ordering = ["module__number", "order"]
        indexes = [models.Index(fields=["module", "order"])]

class Lesson(models.Model):
    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="lessons")
    title = models.CharField(max_length=200)
    body = models.TextField()
    is_draft = models.BooleanField(default=True, db_index=True)  # trainer verification required

class Activity(models.Model):
    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="activities")
    title = models.CharField(max_length=200)
    instructions = models.TextField(blank=True)
    xp = models.PositiveSmallIntegerField(default=10)

class Question(models.Model):
    module = models.ForeignKey(Module, on_delete=models.CASCADE, related_name="questions")
    text = models.TextField()
    choices = models.JSONField(default=list)
    correct_index = models.PositiveSmallIntegerField()  # never serialized pre-submit

class Assignment(models.Model):
    module = models.ForeignKey(Module, on_delete=models.CASCADE, related_name="assignments")
    title = models.CharField(max_length=200)
    instructions = models.TextField(blank=True)
