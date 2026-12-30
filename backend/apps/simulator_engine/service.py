"""SimulationExecutionService: lifecycle + permissions + history.
Views stay thin; handlers stay math-only. Legacy Google Ads paths unaffected."""
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.curriculum.models import Module
from apps.curriculum.services import CurriculumStructureService
from apps.progress.models import StudentModuleProgress
from apps.progress.services import ProgressionService
from apps.simulators.budget_calculator import DEFAULT_SCENARIO
from apps.simulators.models import Simulation, SimulationExecution

from .definitions import ensure_simulation_registry
from .registry import get_handler, registered_keys

TEST_SLUG = "campaign-budget-calculator"


def ensure_reference_simulation() -> Simulation:
    """Seed the one reference simulation used to verify the engine.
    Individual module simulations are added later via the registry."""
    CurriculumStructureService.ensure_default_course()
    m6 = Module.objects.get(number=6)
    sim, _ = Simulation.objects.get_or_create(
        slug=TEST_SLUG,
        defaults={
            "name": "Campaign Budget Calculator (Reference Simulation)",
            "description": "Estimate clicks, conversions, CPA/ROAS and profitability from budget assumptions.",
            "module": m6,
            "simulator_type": "budget_calculator",
            "engine_key": "budget_calculator",
            "learning_objectives": [
                "Calculate expected clicks/conversions from budget, CPC and CVR",
                "Judge profitability against break-even CPA/ROAS",
            ],
            "instructions": {
                "steps": ["Enter budget assumptions", "Run simulation", "Analyse results", "Adjust inputs and rerun"],
                "fictional_note": "Educational estimates only; no real ad spend.",
            },
            "input_config": {"fields": ["monthly_budget", "aov", "avg_cpc", "estimated_ctr_percent",
                                        "estimated_cvr_percent", "gross_margin_percent", "target_cpa"],
                             "defaults": DEFAULT_SCENARIO},
            "processing_config": {"engine": "budget_calculator"},
            "output_config": {"sections": ["budget_summary", "estimates", "profitability", "scenarios"]},
            "evaluation_criteria": {"pass_when": "profitability.is_profitable == true"},
            "version": 1,
            "status": Simulation.Status.ACTIVE,
        },
    )
    return sim


def serialize_simulation(sim: Simulation, accessible=True):
    return {
        "id": str(sim.id), "simulation_id": sim.slug, "slug": sim.slug,
        "name": sim.name, "description": sim.description,
        "phase_id": sim.phase_number, "phase_number": sim.phase_number,
        "module_id": sim.module_id, "module_number": sim.module.number,
        "module_title": sim.module.title,
        "simulation_type": sim.simulator_type, "engine_key": sim.engine_key,
        "learning_objectives": sim.learning_objectives,
        "instructions": sim.instructions, "input_config": sim.input_config,
        "processing_config": sim.processing_config, "output_config": sim.output_config,
        "evaluation_criteria": sim.evaluation_criteria,
        "version": sim.version, "status": sim.status, "is_accessible": accessible,
        # Prompt 25 registry fields
        "category": sim.category, "required_inputs": sim.required_inputs,
        "expected_outputs": sim.expected_outputs, "prerequisites": sim.prerequisites,
        "completion_requirements": sim.completion_requirements,
        "evaluation_method": sim.evaluation_method,
        "implementation_status": sim.implementation_status,
        "is_playable": sim.is_playable, "entry_point": sim.entry_point,
        "is_main": sim.is_main,
        "engine_registered": sim.engine_key in registered_keys(),
    }


def serialize_execution(ex: SimulationExecution):
    return {
        "id": str(ex.id), "simulation_id": ex.simulation.slug,
        "module_number": ex.simulation.module.number,
        "run_number": ex.run_number, "status": ex.status,
        "simulation_version": ex.simulation_version,
        "input_snapshot": ex.input_snapshot, "output_snapshot": ex.output_snapshot,
        "validation_errors": ex.validation_errors, "error_message": ex.error_message,
        "score": float(ex.score) if ex.score is not None else None,
        "passed": ex.passed, "evaluation": ex.evaluation,
        "started_at": ex.started_at, "completed_at": ex.completed_at,
        "submitted_at": ex.submitted_at, "created_at": ex.created_at,
    }


class SimulationExecutionService:
    @staticmethod
    def _progress_for(student, sim: Simulation) -> StudentModuleProgress:
        overview = ProgressionService.get_overview(student)
        mp = StudentModuleProgress.objects.filter(
            enrollment_id=overview["enrollment_id"], module=sim.module
        ).first()
        return mp

    @staticmethod
    def _check_access(student, sim: Simulation) -> StudentModuleProgress:
        mp = SimulationExecutionService._progress_for(student, sim)
        if mp is None or mp.status == StudentModuleProgress.Status.LOCKED:
            raise PermissionDenied(detail="MODULE_LOCKED: complete the current module first.")
        return mp

    @staticmethod
    def _check_playable(sim: Simulation) -> None:
        if not sim.is_playable:
            raise PermissionDenied(
                detail=f"SIMULATION_NOT_PUBLISHED: '{sim.slug}' is {sim.implementation_status.replace('_', ' ')} and cannot be started yet.")

    @staticmethod
    def get_simulation(student, slug: str) -> Simulation:
        ensure_simulation_registry()
        from .scenarios import ensure_scenario_data
        ensure_scenario_data()  # engine simulations may reference scenarios (e.g. M01)
        try:
            sim = Simulation.objects.select_related("module__phase").get(slug=slug, status=Simulation.Status.ACTIVE)
        except Simulation.DoesNotExist:
            raise ValidationError({"simulation_id": f"Unknown simulation '{slug}'."}) from None
        return sim

    @staticmethod
    def list_simulations(student):
        """Student-facing: only tested/published simulations (never planned as playable)."""
        ensure_simulation_registry()
        sims = Simulation.objects.select_related("module__phase").filter(
            status=Simulation.Status.ACTIVE,
            implementation_status__in=list(Simulation.PLAYABLE_STATUSES),
        )
        out = []
        for sim in sims:
            mp = SimulationExecutionService._progress_for(student, sim)
            accessible = bool(mp and mp.status != StudentModuleProgress.Status.LOCKED)
            out.append(serialize_simulation(sim, accessible))
        return out

    @staticmethod
    def admin_catalogue(user):
        """All registered simulations for authorised administrators/instructors."""
        role = getattr(user, "role", "student")
        if not (getattr(user, "is_staff", False) or role in ("admin", "instructor")):
            raise PermissionDenied(detail="ADMIN_ONLY: simulation catalogue is for administrators.")
        ensure_simulation_registry()
        sims = Simulation.objects.select_related("module__phase").all().order_by("module__number", "-is_main", "slug")
        from .definitions import definition_counts
        return {"counts": definition_counts(), "simulations": [serialize_simulation(s) for s in sims]}

    @staticmethod
    def simulations_for_module(student, module_number: int):
        """Module integration: registry entries for a module with student playability.
        Unpublished entries are returned as not-playable (never as playable)."""
        ensure_simulation_registry()
        sims = Simulation.objects.select_related("module__phase").filter(
            module__number=module_number, status=Simulation.Status.ACTIVE).order_by("-is_main", "slug")
        mp = None
        if sims:
            mp = SimulationExecutionService._progress_for(student, sims[0])
        accessible = bool(mp and mp.status != StudentModuleProgress.Status.LOCKED)
        return [serialize_simulation(s, accessible) for s in sims]

    @staticmethod
    def _own_execution(student, execution_id) -> SimulationExecution:
        try:
            return SimulationExecution.objects.select_related("simulation").get(id=execution_id, student=student)
        except (SimulationExecution.DoesNotExist, ValueError, TypeError):
            raise ValidationError({"execution_id": "Execution not found."}) from None

    @staticmethod
    @transaction.atomic
    def start(student, slug: str) -> SimulationExecution:
        sim = SimulationExecutionService.get_simulation(student, slug)
        SimulationExecutionService._check_playable(sim)
        mp = SimulationExecutionService._check_access(student, sim)
        existing = SimulationExecution.objects.filter(
            student=student, simulation=sim, status=SimulationExecution.Status.IN_PROGRESS
        ).order_by("-run_number").first()
        if existing:
            return existing
        next_run = (SimulationExecution.objects.filter(student=student, simulation=sim)
                    .order_by("-run_number").values_list("run_number", flat=True).first() or 0) + 1
        defaults = dict((sim.input_config or {}).get("defaults") or {})
        return SimulationExecution.objects.create(
            student=student, simulation=sim, module_progress=mp, run_number=next_run,
            status=SimulationExecution.Status.IN_PROGRESS,
            simulation_version=sim.version, input_snapshot=defaults,
        )

    @staticmethod
    def save_inputs(student, execution_id, inputs: dict) -> SimulationExecution:
        ex = SimulationExecutionService._own_execution(student, execution_id)
        if ex.status in SimulationExecution.TERMINAL:
            raise ValidationError({"status": "Completed/failed executions are immutable; start a rerun."})
        ex.input_snapshot = {**(ex.input_snapshot or {}), **(inputs or {})}
        ex.status = SimulationExecution.Status.IN_PROGRESS
        ex.save(update_fields=["input_snapshot", "status", "updated_at"])
        return ex

    @staticmethod
    @transaction.atomic
    def execute(student, execution_id=None, slug=None, inputs=None) -> SimulationExecution:
        """Execute draft (by id) or create+execute a run (by slug+inputs).
        Every execute after the first creates a NEW row — history preserved."""
        if execution_id:
            source = SimulationExecutionService._own_execution(student, execution_id)
            sim = source.simulation
            merged = {**(source.input_snapshot or {}), **(inputs or {})}
            if source.status in (SimulationExecution.Status.COMPLETED, SimulationExecution.Status.SUBMITTED):
                next_run = (SimulationExecution.objects.filter(student=student, simulation=sim)
                            .order_by("-run_number").values_list("run_number", flat=True).first() or 0) + 1
                ex = SimulationExecution.objects.create(
                    student=student, simulation=sim, module_progress=source.module_progress,
                    run_number=next_run, status=SimulationExecution.Status.PROCESSING,
                    simulation_version=sim.version, input_snapshot=merged)
            else:
                ex = source
                ex.input_snapshot = merged
                ex.status = SimulationExecution.Status.PROCESSING
                ex.save(update_fields=["input_snapshot", "status", "updated_at"])
        else:
            sim = SimulationExecutionService.get_simulation(student, slug)
            SimulationExecutionService._check_playable(sim)
            mp = SimulationExecutionService._check_access(student, sim)
            next_run = (SimulationExecution.objects.filter(student=student, simulation=sim)
                        .order_by("-run_number").values_list("run_number", flat=True).first() or 0) + 1
            merged = {**(sim.input_config.get("defaults") or {}), **(inputs or {})}
            ex = SimulationExecution.objects.create(
                student=student, simulation=sim, module_progress=mp, run_number=next_run,
                status=SimulationExecution.Status.PROCESSING,
                simulation_version=sim.version, input_snapshot=merged)

        handler = get_handler(sim.engine_key)
        errors = handler.validate(ex.input_snapshot, sim)
        if errors:
            ex.status = SimulationExecution.Status.FAILED
            ex.validation_errors = [{"field": k, "message": v} for k, v in errors.items()]
            ex.error_message = "Input validation failed."
            ex.completed_at = timezone.now()
            ex.save(update_fields=["status", "validation_errors", "error_message", "completed_at", "updated_at"])
            return ex
        try:
            result = handler.run(ex.input_snapshot, sim)
        except Exception as exc:  # failed execution must be recorded, not swallowed
            ex.status = SimulationExecution.Status.FAILED
            ex.error_message = str(exc)[:1000]
            ex.completed_at = timezone.now()
            ex.save(update_fields=["status", "error_message", "completed_at", "updated_at"])
            return ex
        ex.status = SimulationExecution.Status.COMPLETED
        ex.output_snapshot = result.output
        ex.score = Decimal(str(result.score)) if result.score is not None else None
        ex.passed = result.passed
        ex.evaluation = result.evaluation
        ex.completed_at = timezone.now()
        ex.save(update_fields=["status", "output_snapshot", "score", "passed", "evaluation", "completed_at", "updated_at"])
        return ex

    @staticmethod
    def history(student, slug: str):
        sim = SimulationExecutionService.get_simulation(student, slug)
        qs = SimulationExecution.objects.filter(student=student, simulation=sim).order_by("-run_number")
        return [serialize_execution(e) for e in qs]

    @staticmethod
    def compare(student, slug: str, run_a=None, run_b=None):
        sim = SimulationExecutionService.get_simulation(student, slug)
        qs = list(SimulationExecution.objects.filter(student=student, simulation=sim)
                  .filter(status__in=[SimulationExecution.Status.COMPLETED, SimulationExecution.Status.SUBMITTED])
                  .order_by("-run_number"))
        if len(qs) < 1:
            raise ValidationError({"executions": "No completed executions to compare."})
        def pick(n, default):
            if n is None: return default
            return next((e for e in qs if e.run_number == int(n)), default)
        b = pick(run_b, qs[0]); a = pick(run_a, qs[1] if len(qs) > 1 else qs[0])
        def flat(d, prefix=""):
            out = {}
            for k, v in (d or {}).items():
                if isinstance(v, dict): out.update(flat(v, f"{prefix}{k}."))
                elif isinstance(v, (int, float)): out[f"{prefix}{k}"] = v
            return out
        fa, fb = flat(a.output_snapshot), flat(b.output_snapshot)
        diff = {k: {"from": fa.get(k), "to": fb.get(k), "delta": (fb[k] - fa[k]) if k in fa and k in fb else None}
                for k in sorted(set(fa) | set(fb))}
        return {"simulation_id": slug, "from_run": a.run_number, "to_run": b.run_number,
                "from": serialize_execution(a), "to": serialize_execution(b), "numeric_diff": diff}

    @staticmethod
    def submit_for_assessment(student, execution_id) -> SimulationExecution:
        ex = SimulationExecutionService._own_execution(student, execution_id)
        if ex.status != SimulationExecution.Status.COMPLETED:
            raise ValidationError({"status": f"Only completed executions can be submitted (now {ex.status})."})
        ex.status = SimulationExecution.Status.SUBMITTED
        ex.submitted_at = timezone.now()
        ex.save(update_fields=["status", "submitted_at", "updated_at"])
        return ex
