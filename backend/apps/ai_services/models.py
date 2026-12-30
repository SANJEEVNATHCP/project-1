import uuid
from django.db import models


class AIInteraction(models.Model):
    class Provider(models.TextChoices):
        OPENAI = "openai", "OpenAI"
        ANTHROPIC = "anthropic", "Anthropic"
        GEMINI = "gemini", "Google Gemini"
        MOCK = "mock", "Mock Deterministic"

    class FeatureContext(models.TextChoices):
        MODEL_COMPARE = "model_compare", "Model Comparison (M10)"
        PROMPT_LAB = "prompt_lab", "Prompt Engineering Lab (M11)"
        AGENT_RUNNER = "agent_runner", "Agent Simulation Runner (M12-M16)"
        RUBRIC_ADVISOR = "rubric_advisor", "Advisory Rubric Feedback"
        SECURITY_TEST = "security_test", "Security & Prompt Injection Lab (M17)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile",
        on_delete=models.CASCADE,
        related_name="ai_interactions",
    )
    module = models.ForeignKey(
        "curriculum.Module",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="ai_interactions",
    )
    provider = models.CharField(max_length=20, choices=Provider.choices)
    model_name = models.CharField(max_length=120)
    feature_context = models.CharField(max_length=30, choices=FeatureContext.choices)
    prompt_text = models.TextField()
    response_text = models.TextField(blank=True)
    tokens_in = models.PositiveIntegerField(default=0)
    tokens_out = models.PositiveIntegerField(default=0)
    estimated_cost_usd = models.DecimalField(max_digits=10, decimal_places=6, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "ai_services_aiinteraction"
        indexes = [
            models.Index(fields=["student", "created_at"], name="idx_ai_student_created"),
            models.Index(fields=["feature_context", "created_at"], name="idx_ai_ctx_created"),
        ]


class AIToolCategory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=60, unique=True)
    order_index = models.PositiveSmallIntegerField(default=1)
    name = models.CharField(max_length=120)
    introduction = models.TextField()
    what_it_does = models.TextField()
    how_marketers_use_it = models.TextField()
    common_applications_json = models.JSONField(default=list, blank=True)
    capabilities_json = models.JSONField(default=list, blank=True)
    strengths_json = models.JSONField(default=list, blank=True)
    limitations_json = models.JSONField(default=list, blank=True)
    appropriate_situations_json = models.JSONField(default=list, blank=True)
    human_review_situations_json = models.JSONField(default=list, blank=True)
    guided_example_json = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_aitoolcategory"
        ordering = ["order_index"]

    def __str__(self) -> str:
        return self.name


class AIToolCatalogueEntry(models.Model):
    class IntegrationStatus(models.TextChoices):
        EXAMPLE = "example", "Educational Example"
        DEMO = "demo", "Demo Mode Simulated"
        LIVE_CONFIGURED = "live_configured", "Live Provider Configured"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    category = models.ForeignKey(
        AIToolCategory,
        on_delete=models.CASCADE,
        related_name="catalogue_tools",
    )
    name = models.CharField(max_length=120)
    description = models.TextField()
    main_purpose = models.CharField(max_length=255)
    capabilities_json = models.JSONField(default=list, blank=True)
    typical_applications_json = models.JSONField(default=list, blank=True)
    strengths_json = models.JSONField(default=list, blank=True)
    limitations_json = models.JSONField(default=list, blank=True)
    example_use_case = models.TextField()
    privacy_considerations = models.TextField()
    integration_status = models.CharField(
        max_length=24,
        choices=IntegrationStatus.choices,
        default=IntegrationStatus.DEMO,
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_aitoolcatalogueentry"
        ordering = ["category__order_index", "name"]
        constraints = [
            models.UniqueConstraint(fields=["category", "name"], name="uq_aitool_cat_name"),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.category.name})"


class StudentAIToolExploration(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile",
        on_delete=models.CASCADE,
        related_name="ai_tool_explorations",
    )
    category = models.ForeignKey(
        AIToolCategory,
        on_delete=models.CASCADE,
        related_name="student_explorations",
    )
    tool = models.ForeignKey(
        AIToolCatalogueEntry,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="student_explorations",
    )
    opened_at = models.DateTimeField(auto_now_add=True)
    interaction_completed = models.BooleanField(default=False)
    last_prompt_text = models.TextField(blank=True, default="")
    last_response_text = models.TextField(blank=True, default="")
    mode_used = models.CharField(max_length=20, default="demo")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_studentaitoolexploration"
        constraints = [
            models.UniqueConstraint(fields=["student", "category"], name="uq_aiexplore_student_cat"),
        ]


class StudentAIToolReflection(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile",
        on_delete=models.CASCADE,
        related_name="ai_tool_reflections",
    )
    category = models.ForeignKey(
        AIToolCategory,
        on_delete=models.CASCADE,
        related_name="student_reflections",
    )
    what_category_does = models.TextField()
    marketing_task = models.TextField()
    important_limitation = models.TextField()
    human_review_situation = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_studentaitoolreflection"
        constraints = [
            models.UniqueConstraint(fields=["student", "category"], name="uq_aireflect_student_cat"),
        ]


class ComparisonScenario(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=60, unique=True)
    order_index = models.PositiveSmallIntegerField(default=1)
    title = models.CharField(max_length=160)
    learning_objectives_json = models.JSONField(default=list, blank=True)
    scenario_context = models.TextField()
    task_description = models.TextField()
    common_prompt = models.TextField()
    supplied_facts_json = models.JSONField(default=list, blank=True)
    focus_criteria_json = models.JSONField(default=list, blank=True)
    claim_verification_json = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_comparisonscenario"
        ordering = ["order_index"]

    def __str__(self) -> str:
        return self.title


class ComparisonOutput(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    scenario = models.ForeignKey(
        ComparisonScenario,
        on_delete=models.CASCADE,
        related_name="outputs",
    )
    label = models.CharField(max_length=40)  # e.g., "Sample Output A", "Sample Output B"
    order_index = models.PositiveSmallIntegerField(default=1)
    content_text = models.TextField()
    is_simulated = models.BooleanField(default=True)
    educational_notes = models.TextField(blank=True, default="")
    strengths_json = models.JSONField(default=list, blank=True)
    weaknesses_json = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = "ai_services_comparisonoutput"
        ordering = ["order_index"]
        constraints = [
            models.UniqueConstraint(fields=["scenario", "label"], name="uq_compoutput_scen_label"),
        ]


class StudentComparisonSubmission(models.Model):
    class Status(models.TextChoices):
        OPENED = "opened", "Opened"
        EVALUATED = "evaluated", "Evaluated"
        VERIFIED = "verified", "Claims Verified"
        SUBMITTED = "submitted", "Submitted"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile",
        on_delete=models.CASCADE,
        related_name="comparison_submissions",
    )
    scenario = models.ForeignKey(
        ComparisonScenario,
        on_delete=models.CASCADE,
        related_name="student_submissions",
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPENED)
    ratings_json = models.JSONField(default=dict, blank=True)
    evidence_comments_json = models.JSONField(default=dict, blank=True)
    calculated_scores_json = models.JSONField(default=dict, blank=True)
    claim_verification_json = models.JSONField(default=dict, blank=True)
    final_selection_json = models.JSONField(default=dict, blank=True)
    feedback_json = models.JSONField(default=dict, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_studentcomparisonsubmission"
        constraints = [
            models.UniqueConstraint(fields=["student", "scenario"], name="uq_compsub_student_scen"),
        ]


class ResponsibleAIChallenge(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=60, unique=True)
    order_index = models.PositiveSmallIntegerField(default=1)
    title = models.CharField(max_length=160)
    challenge_type = models.CharField(max_length=40)
    max_points = models.PositiveSmallIntegerField(default=15)
    introduction = models.TextField()
    learning_objectives_json = models.JSONField(default=list, blank=True)
    supplied_evidence_json = models.JSONField(default=list, blank=True)
    items_json = models.JSONField(default=list, blank=True)
    rubric_json = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_responsibleaichallenge"
        ordering = ["order_index"]

    def __str__(self) -> str:
        return f"{self.order_index}. {self.title} ({self.max_points} pts)"


class StudentResponsibleAIAttempt(models.Model):
    class Status(models.TextChoices):
        OPENED = "opened", "Opened"
        COMPLETED = "completed", "Completed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile",
        on_delete=models.CASCADE,
        related_name="responsible_ai_attempts",
    )
    challenge = models.ForeignKey(
        ResponsibleAIChallenge,
        on_delete=models.CASCADE,
        related_name="student_attempts",
    )
    attempt_number = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPENED)
    submitted_answers_json = models.JSONField(default=dict, blank=True)
    score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    feedback_json = models.JSONField(default=dict, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_studentresponsibleaiattempt"
        ordering = ["challenge__order_index", "-attempt_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "challenge", "attempt_number"],
                name="uq_resai_student_chal_attempt",
            ),
        ]


class PromptLabTask(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=60, unique=True)
    order_index = models.PositiveSmallIntegerField(default=1)
    title = models.CharField(max_length=180)
    channel = models.CharField(max_length=100)
    business_objective = models.TextField()
    target_audience = models.TextField()
    business_context = models.TextField()
    expected_output = models.TextField()
    constraints_json = models.JSONField(default=list, blank=True)
    starter_example_json = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_promptlabtask"
        ordering = ["order_index"]

    def __str__(self) -> str:
        return f"{self.order_index}. {self.title}"


class PromptLabPrompt(models.Model):
    class PromptingMethod(models.TextChoices):
        ZERO_SHOT = "zero_shot", "Zero-Shot"
        FEW_SHOT = "few_shot", "Few-Shot"

    class OutputFormat(models.TextChoices):
        PLAIN_TEXT = "plain_text", "Plain text"
        HEADINGS = "headings", "Headings and sections"
        BULLETS = "bullets", "Bullet points"
        TABLE = "table", "Table"
        JSON = "json", "JSON-style structured output"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile",
        on_delete=models.CASCADE,
        related_name="prompt_lab_prompts",
    )
    task = models.ForeignKey(
        PromptLabTask,
        on_delete=models.CASCADE,
        related_name="student_prompts",
    )
    version_number = models.PositiveSmallIntegerField(default=1)
    parent_prompt = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="child_versions",
    )
    role = models.TextField()
    task_instruction = models.TextField()
    context = models.TextField()
    constraints = models.TextField()
    output_format = models.CharField(
        max_length=20,
        choices=OutputFormat.choices,
        default=OutputFormat.PLAIN_TEXT,
    )
    prompting_method = models.CharField(
        max_length=20,
        choices=PromptingMethod.choices,
        default=PromptingMethod.ZERO_SHOT,
    )
    few_shot_examples_json = models.JSONField(default=list, blank=True)
    combined_prompt = models.TextField()
    execution_mode = models.CharField(max_length=20, default="SIMULATED")
    demonstration_output = models.TextField(blank=True)
    evaluation_json = models.JSONField(default=dict, blank=True)
    overall_score = models.FloatField(default=0.0)
    is_final_selected = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_promptlabprompt"
        ordering = ["task__order_index", "-version_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "task", "version_number"],
                name="uq_promptlab_student_task_ver",
            ),
        ]
        indexes = [
            models.Index(fields=["student", "task", "version_number"], name="idx_plab_stu_task_ver"),
        ]


class PromptTemplateCategory(models.TextChoices):
    SEO_CONTENT = "seo_content", "SEO and Content Marketing"
    SOCIAL_MEDIA = "social_media", "Social Media Marketing"
    PAID_ADVERTISING = "paid_advertising", "Paid Advertising"
    EMAIL_CUSTOMER = "email_customer", "Email and Customer Communication"
    MARKETING_ANALYTICS = "marketing_analytics", "Marketing Analytics"


class PromptTemplate(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=80, unique=True)
    order_index = models.PositiveSmallIntegerField(default=1)
    name = models.CharField(max_length=180)
    category = models.CharField(max_length=40, choices=PromptTemplateCategory.choices)
    description = models.TextField()
    marketing_objective = models.TextField()
    target_audience = models.TextField()
    role = models.TextField()
    task_instruction = models.TextField()
    context = models.TextField()
    constraints = models.TextField()
    output_format = models.CharField(
        max_length=20,
        choices=PromptLabPrompt.OutputFormat.choices,
        default=PromptLabPrompt.OutputFormat.HEADINGS,
    )
    recommended_method = models.CharField(
        max_length=20,
        choices=PromptLabPrompt.PromptingMethod.choices,
        default=PromptLabPrompt.PromptingMethod.ZERO_SHOT,
    )
    variables_json = models.JSONField(default=list, blank=True)
    example_completed_prompt = models.TextField()
    when_to_use = models.TextField()
    common_mistakes = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_prompttemplate"
        ordering = ["order_index"]

    def __str__(self) -> str:
        return f"{self.order_index}. {self.name}"


class StudentPromptLibraryEntry(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile",
        on_delete=models.CASCADE,
        related_name="prompt_library_entries",
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    category = models.CharField(
        max_length=40,
        choices=PromptTemplateCategory.choices,
        default=PromptTemplateCategory.SEO_CONTENT,
    )
    task = models.ForeignKey(
        PromptLabTask,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="library_entries",
    )
    source_template = models.ForeignKey(
        PromptTemplate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="library_entries",
    )
    source_prompt = models.ForeignKey(
        PromptLabPrompt,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="library_entries",
    )
    role = models.TextField()
    task_instruction = models.TextField()
    context = models.TextField()
    constraints = models.TextField()
    output_format = models.CharField(
        max_length=20,
        choices=PromptLabPrompt.OutputFormat.choices,
        default=PromptLabPrompt.OutputFormat.PLAIN_TEXT,
    )
    prompting_method = models.CharField(
        max_length=20,
        choices=PromptLabPrompt.PromptingMethod.choices,
        default=PromptLabPrompt.PromptingMethod.ZERO_SHOT,
    )
    few_shot_examples_json = models.JSONField(default=list, blank=True)
    tags_json = models.JSONField(default=list, blank=True)
    is_favourite = models.BooleanField(default=False)
    is_archived = models.BooleanField(default=False)
    reused_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ai_services_studentpromptlibraryentry"
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["student", "is_archived", "-updated_at"], name="idx_plib_stu_arch_upd"),
            models.Index(fields=["student", "category"], name="idx_plib_stu_cat"),
        ]
