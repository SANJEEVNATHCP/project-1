import uuid
from django.core.validators import MinValueValidator
from django.db import models


class SimulatorConfiguration(models.Model):
    class SimulatorType(models.TextChoices):
        LANDING_PAGE = "landing_page", "Landing Page & CRO"
        SEO_SERP = "seo_serp", "SEO & SERP"
        CONTENT_CALENDAR = "content_calendar", "Content Calendar"
        SOCIAL_CALENDAR = "social_calendar", "Social Media Calendar"
        GOOGLE_ADS = "google_ads", "Google Ads"
        META_ADS = "meta_ads", "Meta Ads"
        EMAIL_WHATSAPP = "email_whatsapp", "Email & WhatsApp"
        GA4_SANDBOX = "ga4_sandbox", "GA4 Analytics Sandbox"
        CRM_LEAD = "crm_lead", "CRM & Lead Scoring"
        SECURITY_LAB = "security_lab", "AI Agent Security Lab"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    module = models.OneToOneField(
        "curriculum.Module",
        on_delete=models.CASCADE,
        related_name="simulator_config",
    )
    simulator_type = models.CharField(max_length=40, choices=SimulatorType.choices)
    title = models.CharField(max_length=255)
    rules_json = models.JSONField(default=dict, blank=True)
    defaults_json = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "simulators_simulatorconfiguration"

    def __str__(self) -> str:
        return f"{self.simulator_type} (M{self.module.number:02d})"


class SimulatorSession(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    module_progress = models.ForeignKey(
        "progress.StudentModuleProgress",
        on_delete=models.CASCADE,
        related_name="simulator_sessions",
    )
    configuration = models.ForeignKey(
        SimulatorConfiguration,
        on_delete=models.PROTECT,
        related_name="sessions",
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    input_state_json = models.JSONField(default=dict, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "simulators_simulatorsession"
        indexes = [
            models.Index(fields=["module_progress", "status"], name="idx_simsession_mod_status"),
        ]


class SimulatorResult(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session = models.ForeignKey(
        SimulatorSession,
        on_delete=models.CASCADE,
        related_name="results",
    )
    run_number = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    validated_input_json = models.JSONField(default=dict, blank=True)
    output_data_json = models.JSONField(default=dict, blank=True)
    validation_errors_json = models.JSONField(default=list, blank=True)
    performance_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    passed_rules = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "simulators_simulatorresult"
        constraints = [
            models.UniqueConstraint(fields=["session", "run_number"], name="uq_simresult_session_run"),
        ]
        indexes = [
            models.Index(fields=["session", "passed_rules"], name="idx_simresult_passed"),
        ]


class Simulation(models.Model):
    """DB-backed configuration for one reusable simulation (Prompt 24)."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ACTIVE = "active", "Active"
        ARCHIVED = "archived", "Archived"

    class ImplementationStatus(models.TextChoices):
        PLANNED = "planned", "Planned"
        IN_DEVELOPMENT = "in_development", "In development"
        READY_FOR_TESTING = "ready_for_testing", "Ready for testing"
        TESTED = "tested", "Tested"
        PUBLISHED = "published", "Published"

    # Only these may be presented/started as fully operational simulations.
    PLAYABLE_STATUSES = {ImplementationStatus.TESTED, ImplementationStatus.PUBLISHED}

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(unique=True, max_length=120)  # Simulation ID used by API/frontend
    category = models.CharField(max_length=80, blank=True)
    required_inputs = models.JSONField(default=list, blank=True)
    expected_outputs = models.JSONField(default=list, blank=True)
    prerequisites = models.JSONField(default=list, blank=True)
    completion_requirements = models.TextField(blank=True)
    evaluation_method = models.CharField(max_length=120, blank=True)
    implementation_status = models.CharField(
        max_length=24, choices=ImplementationStatus.choices,
        default=ImplementationStatus.PLANNED,
    )
    entry_point = models.CharField(max_length=200, blank=True)  # frontend route, when playable
    is_main = models.BooleanField(default=True)  # False = supporting simulation
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    module = models.ForeignKey(
        "curriculum.Module", on_delete=models.CASCADE, related_name="simulations"
    )
    simulator_type = models.CharField(max_length=40, blank=True)
    engine_key = models.CharField(max_length=80)  # registry key -> handler class
    learning_objectives = models.JSONField(default=list, blank=True)
    instructions = models.JSONField(default=dict, blank=True)
    input_config = models.JSONField(default=dict, blank=True)
    processing_config = models.JSONField(default=dict, blank=True)
    output_config = models.JSONField(default=dict, blank=True)
    evaluation_criteria = models.JSONField(default=dict, blank=True)
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "simulators_simulation"
        ordering = ["module__number", "slug"]
        indexes = [models.Index(fields=["module", "status"], name="idx_sim_mod_status")]

    def __str__(self) -> str:
        return f"{self.slug} v{self.version} (M{self.module.number:02d})"

    @property
    def phase_number(self):
        return self.module.phase.number

    @property
    def is_playable(self):
        return self.implementation_status in self.PLAYABLE_STATUSES and self.status == self.Status.ACTIVE


class SimulationExecution(models.Model):
    """One immutable-ish run. Completed/failed rows are never overwritten;
    a rerun creates a new row with run_number+1 (history preservation)."""

    class Status(models.TextChoices):
        NOT_STARTED = "not_started", "Not started"
        READY = "ready", "Ready"
        IN_PROGRESS = "in_progress", "In progress"
        PROCESSING = "processing", "Processing"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        SUBMITTED = "submitted", "Submitted"

    TERMINAL = {Status.COMPLETED, Status.FAILED, Status.SUBMITTED}

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile", on_delete=models.CASCADE, related_name="simulation_executions"
    )
    simulation = models.ForeignKey(
        Simulation, on_delete=models.PROTECT, related_name="executions"
    )
    module_progress = models.ForeignKey(
        "progress.StudentModuleProgress",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="simulation_executions",
    )
    run_number = models.PositiveIntegerField(validators=[MinValueValidator(1)], default=1)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.NOT_STARTED
    )
    simulation_version = models.PositiveIntegerField(default=1)
    input_snapshot = models.JSONField(default=dict, blank=True)
    output_snapshot = models.JSONField(default=dict, blank=True)
    validation_errors = models.JSONField(default=list, blank=True)
    error_message = models.TextField(blank=True)
    score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    passed = models.BooleanField(null=True, blank=True)
    evaluation = models.JSONField(default=dict, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "simulators_simulationexecution"
        ordering = ["-run_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "simulation", "run_number"],
                name="uq_simexec_student_sim_run",
            )
        ]
        indexes = [
            models.Index(fields=["student", "simulation", "status"], name="idx_simexec_stu_sim_st")
        ]

    def __str__(self) -> str:
        return f"{self.simulation.slug}#{self.run_number} [{self.status}]"


class BusinessScenario(models.Model):
    """Fictional, internally consistent business scenario (Prompt 27)."""

    class Category(models.TextChoices):
        RETAIL = "retail", "Retail Business"
        EDUCATION = "education", "Educational Institution"
        SAAS = "saas", "SaaS Company"
        LOCAL_SERVICE = "local_service", "Local Service Business"
        ECOMMERCE = "ecommerce", "E-commerce Business"
        HEALTHCARE = "healthcare", "Healthcare Service Organisation"
        PROFESSIONAL = "professional_service", "Professional Service Business"
        STARTUP = "startup", "Startup"

    class Difficulty(models.TextChoices):
        BEGINNER = "beginner", "Beginner"
        INTERMEDIATE = "intermediate", "Intermediate"
        ADVANCED = "advanced", "Advanced"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"
        ARCHIVED = "archived", "Archived"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(unique=True, max_length=120)
    business_name = models.CharField(max_length=255)
    industry = models.CharField(max_length=120, blank=True)
    business_type = models.CharField(max_length=120, blank=True)
    category = models.CharField(max_length=40, choices=Category.choices, default=Category.LOCAL_SERVICE)
    description = models.TextField(blank=True)
    products_services = models.JSONField(default=list, blank=True)
    target_audience = models.JSONField(default=dict, blank=True)
    objectives = models.JSONField(default=list, blank=True)
    challenges = models.JSONField(default=list, blank=True)
    available_budget = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    budget_currency = models.CharField(max_length=10, default="INR")
    existing_channels = models.JSONField(default=list, blank=True)
    competitors = models.JSONField(default=list, blank=True)
    difficulty = models.CharField(max_length=20, choices=Difficulty.choices, default=Difficulty.BEGINNER)
    module = models.ForeignKey(
        "curriculum.Module", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="business_scenarios",
    )
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "simulators_businessscenario"
        ordering = ["category", "business_name"]
        indexes = [models.Index(fields=["module", "status"], name="idx_scen_mod_status")]

    def __str__(self) -> str:
        return f"{self.business_name} ({self.category})"

    @property
    def phase_number(self):
        return self.module.phase.number if self.module else None


class ScenarioDataset(models.Model):
    """Versioned educational dataset for a scenario+module (Prompt 27).
    A new version supersedes (never edits) the previous row, so historical
    student executions — which snapshot their own inputs/outputs — are unaffected."""

    class DatasetType(models.TextChoices):
        CSV = "csv", "CSV"
        JSON = "json", "Structured JSON"
        DATABASE = "database", "Database-backed"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"
        SUPERSEDED = "superseded", "Superseded"
        ARCHIVED = "archived", "Archived"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=140)  # dataset key; unique per (slug, version)
    name = models.CharField(max_length=255)
    scenario = models.ForeignKey(
        BusinessScenario, on_delete=models.CASCADE, related_name="datasets"
    )
    module = models.ForeignKey(
        "curriculum.Module", on_delete=models.CASCADE, related_name="scenario_datasets"
    )
    dataset_type = models.CharField(max_length=16, choices=DatasetType.choices, default=DatasetType.JSON)
    version = models.PositiveIntegerField(default=1)
    records = models.JSONField(default=list, blank=True)
    field_definitions = models.JSONField(default=list, blank=True)  # [{name, type, description}]
    validation_rules = models.JSONField(default=dict, blank=True)  # {required:[...], types:{field:type}, ranges:{field:[lo,hi]}}
    source_description = models.TextField(blank=True)
    intended_use = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "simulators_scenariodataset"
        ordering = ["module__number", "slug", "-version"]
        constraints = [
            models.UniqueConstraint(fields=["slug", "version"], name="uq_dataset_slug_version")
        ]
        indexes = [models.Index(fields=["module", "status"], name="idx_dataset_mod_status")]

    def __str__(self) -> str:
        return f"{self.slug} v{self.version} (M{self.module.number:02d})"


class LandingPageAudit(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile",
        on_delete=models.CASCADE,
        related_name="landing_page_audits",
    )
    simulator_session = models.ForeignKey(
        SimulatorSession,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="landing_page_audits",
    )
    landing_page_url = models.URLField(max_length=500)
    page_headline = models.CharField(max_length=255)
    supporting_description = models.TextField(blank=True, default="")
    product_service_details = models.TextField(blank=True, default="")
    main_cta = models.CharField(max_length=120, blank=True, default="")
    form_fields_json = models.JSONField(default=list, blank=True)
    trust_elements_json = models.JSONField(default=list, blank=True)
    mobile_usability_json = models.JSONField(default=dict, blank=True)
    conversion_event = models.CharField(max_length=80, blank=True, default="")
    conversion_event_notes = models.TextField(blank=True, default="")
    self_assessment_json = models.JSONField(default=dict, blank=True)
    evaluation_result_json = models.JSONField(default=dict, blank=True)
    overall_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    is_manual_audit = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "simulators_landingpageaudit"
        indexes = [
            models.Index(fields=["student", "created_at"], name="idx_lpaudit_student_created"),
        ]

    def __str__(self) -> str:
        return f"LandingPageAudit({self.landing_page_url} - {self.overall_score})"


class OptimisationChallenge(models.Model):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        DECISIONS_SAVED = "decisions_saved", "Decisions Saved"
        COMPLETED = "completed", "Completed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "students.StudentProfile",
        on_delete=models.CASCADE,
        related_name="optimisation_challenges",
    )
    simulator_session = models.ForeignKey(
        SimulatorSession,
        on_delete=models.CASCADE,
        related_name="optimisation_challenges",
    )
    baseline_result = models.ForeignKey(
        SimulatorResult,
        on_delete=models.CASCADE,
        related_name="baseline_challenges",
    )
    resimulated_result = models.ForeignKey(
        SimulatorResult,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="resimulated_challenges",
    )
    problems_json = models.JSONField(default=list, blank=True)
    decisions_json = models.JSONField(default=list, blank=True)
    comparison_json = models.JSONField(default=dict, blank=True)
    evaluation_json = models.JSONField(default=dict, blank=True)
    evaluation_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.OPEN)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "simulators_optimisationchallenge"
        indexes = [
            models.Index(fields=["student", "created_at"], name="idx_optchallenge_student"),
        ]

    def __str__(self) -> str:
        return f"OptimisationChallenge({self.id} - {self.status})"


class OptimisationDecisionRecord(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    challenge = models.ForeignKey(
        OptimisationChallenge,
        on_delete=models.CASCADE,
        related_name="decision_records",
    )
    problem_code = models.CharField(max_length=80)
    selected_action = models.CharField(max_length=80)
    reason = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "simulators_optimisationdecisionrecord"
        constraints = [
            models.UniqueConstraint(fields=["challenge", "problem_code"], name="uq_optdecision_challenge_problem"),
        ]
