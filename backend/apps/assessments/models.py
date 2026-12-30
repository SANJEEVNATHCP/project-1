import uuid
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Assessment(models.Model):
    class AssessmentType(models.TextChoices):
        KNOWLEDGE_CHECK = "knowledge_check", "Knowledge Check"
        MODULE_ASSESSMENT = "module_assessment", "Module Assessment"
        PRACTICAL = "practical", "Practical Assessment"
        SCENARIO_BASED = "scenario_based", "Scenario-Based Assessment"
        PROJECT_DELIVERABLE = "project_deliverable", "Project & Deliverable Assessment"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    module = models.OneToOneField(
        "curriculum.Module",
        on_delete=models.CASCADE,
        related_name="assessment",
    )
    assessment_type = models.CharField(
        max_length=30, choices=AssessmentType.choices, default=AssessmentType.MODULE_ASSESSMENT
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    instructions = models.TextField(blank=True)
    max_score = models.PositiveSmallIntegerField(default=100)
    passing_score = models.PositiveSmallIntegerField(
        default=70, validators=[MinValueValidator(1), MaxValueValidator(100)]
    )
    max_attempts = models.PositiveSmallIntegerField(null=True, blank=True, default=5)
    time_limit_minutes = models.PositiveSmallIntegerField(null=True, blank=True)
    critical_failure_rules = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "assessments_assessment"

    def __str__(self) -> str:
        return f"Assessment(M{self.module.number:02d})"


class AssessmentCriterion(models.Model):
    class EvaluationMethod(models.TextChoices):
        RULE = "rule", "Rule-Based"
        RUBRIC = "rubric", "Rubric-Based"
        SCENARIO = "scenario", "Scenario-Based"
        AI_ASSISTED = "ai_assisted", "AI-Assisted (advisory)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    assessment = models.ForeignKey(Assessment, on_delete=models.CASCADE, related_name="criteria")
    code = models.CharField(max_length=60)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    weight = models.PositiveSmallIntegerField(default=10)
    is_required = models.BooleanField(default=True)
    is_critical = models.BooleanField(default=False)
    recommended_topic = models.CharField(max_length=255, blank=True)
    # Prompt 28 rubric structure
    evaluation_method = models.CharField(
        max_length=16, choices=EvaluationMethod.choices, default=EvaluationMethod.RUBRIC
    )
    scoring_scale = models.CharField(max_length=40, default="0 to weight")
    expected_evidence = models.TextField(blank=True)
    feedback_rules = models.JSONField(default=list, blank=True)  # [advice when below threshold]
    check_spec = models.JSONField(default=dict, blank=True)  # deterministic server-side check

    class Meta:
        db_table = "assessments_assessmentcriterion"
        constraints = [
            models.UniqueConstraint(fields=["assessment", "code"], name="uq_criterion_assessment_code"),
        ]


class AssessmentQuestion(models.Model):
    class QuestionType(models.TextChoices):
        SINGLE_CHOICE = "single_choice", "Single Choice"
        MULTIPLE_CHOICE = "multiple_choice", "Multiple Choice"
        TRUE_FALSE = "true_false", "True / False"
        SHORT_ANSWER = "short_answer", "Short Answer"
        SCENARIO_BASED = "scenario_based", "Scenario-Based"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    assessment = models.ForeignKey(Assessment, on_delete=models.CASCADE, related_name="questions")
    order_index = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)])
    question_type = models.CharField(
        max_length=25, choices=QuestionType.choices, default=QuestionType.SINGLE_CHOICE
    )
    scenario_text = models.TextField(blank=True)
    question_text = models.TextField()
    options_json = models.JSONField(default=list, blank=True)
    correct_option_index = models.PositiveSmallIntegerField(null=True, blank=True)
    correct_indices_json = models.JSONField(default=list, blank=True)
    rubric_keywords_json = models.JSONField(default=list, blank=True)
    model_answer = models.TextField(blank=True)
    marks = models.DecimalField(max_digits=5, decimal_places=2, default=10)
    explanation = models.TextField(blank=True)

    class Meta:
        db_table = "assessments_assessmentquestion"
        ordering = ["order_index"]
        constraints = [
            models.UniqueConstraint(fields=["assessment", "order_index"], name="uq_question_assessment_order"),
        ]


class AssessmentAttempt(models.Model):
    class Status(models.TextChoices):
        IN_PROGRESS = "in_progress", "In Progress"
        SUBMITTED = "submitted", "Submitted"
        EVALUATED = "evaluated", "Evaluated"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    module_progress = models.ForeignKey(
        "progress.StudentModuleProgress",
        on_delete=models.CASCADE,
        related_name="assessment_attempts",
    )
    assessment = models.ForeignKey(
        Assessment,
        on_delete=models.PROTECT,
        related_name="attempts",
    )
    attempt_number = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.IN_PROGRESS)
    started_at = models.DateTimeField(auto_now_add=True)
    submitted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "assessments_assessmentattempt"
        constraints = [
            models.UniqueConstraint(
                fields=["module_progress", "assessment", "attempt_number"],
                name="uq_assess_attempt_num",
            ),
        ]
        indexes = [
            models.Index(fields=["module_progress", "status"], name="idx_assess_mod_status"),
        ]


class AssessmentAnswer(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    attempt = models.ForeignKey(AssessmentAttempt, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(AssessmentQuestion, on_delete=models.PROTECT, related_name="answers")
    selected_option_index = models.PositiveSmallIntegerField(null=True, blank=True)
    selected_indices_json = models.JSONField(default=list, blank=True)
    text_answer = models.TextField(blank=True)
    marks_awarded = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    is_correct = models.BooleanField(default=False)
    explanation = models.TextField(blank=True)
    answered_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "assessments_assessmentanswer"
        constraints = [
            models.UniqueConstraint(fields=["attempt", "question"], name="uq_answer_attempt_question"),
        ]


class AssessmentResult(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    attempt = models.OneToOneField(
        AssessmentAttempt,
        on_delete=models.CASCADE,
        related_name="result",
    )
    quiz_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    criterion_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    final_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    passed = models.BooleanField(default=False)
    critical_failure = models.BooleanField(default=False)
    critical_failure_reasons_json = models.JSONField(default=list, blank=True)
    criterion_feedback_json = models.JSONField(default=dict, blank=True)
    weak_criteria_json = models.JSONField(default=list, blank=True)
    recommended_topics_json = models.JSONField(default=list, blank=True)
    ai_advisory_notes = models.JSONField(default=dict, blank=True)
    feedback_summary = models.TextField(blank=True)
    reviewer_feedback = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_results",
    )
    evaluated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "assessments_assessmentresult"
        indexes = [
            models.Index(fields=["passed", "evaluated_at"], name="idx_result_passed_eval"),
        ]
