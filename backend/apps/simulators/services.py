from decimal import Decimal
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.curriculum.models import Module
from apps.curriculum.services import CurriculumStructureService
from apps.progress.models import StudentModuleProgress
from apps.progress.services import ProgressionService
from apps.simulators.models import (
    SimulatorConfiguration,
    SimulatorResult,
    SimulatorSession,
)
from apps.simulators.simulation_engine import CampaignSimulationEngine
from apps.students.models import PracticeBrand

SUPPORTED_CAMPAIGN_TYPES = {
    "search": {"label": "Search Campaign", "operational": True},
    "display": {"label": "Display Campaign", "operational": False},
    "video": {"label": "Video Campaign", "operational": False},
    "shopping": {"label": "Shopping Campaign", "operational": False},
    "app": {"label": "App Campaign", "operational": False},
    "performance_max": {"label": "Performance Max", "operational": False},
}


class GoogleAdsSimulatorService:
    @staticmethod
    def get_or_create_config() -> SimulatorConfiguration:
        CurriculumStructureService.ensure_default_course()
        m6 = Module.objects.get(number=6)
        config, _ = SimulatorConfiguration.objects.get_or_create(
            module=m6,
            defaults={
                "simulator_type": SimulatorConfiguration.SimulatorType.GOOGLE_ADS,
                "title": "Google Ads Search Campaign Simulator",
                "rules_json": {
                    "min_ad_groups": 1,
                    "min_keywords_per_group": 1,
                    "min_rsa_ads": 1,
                    "min_headlines": 3,
                    "max_headline_chars": 30,
                    "min_descriptions": 2,
                    "max_description_chars": 90,
                },
                "defaults_json": {
                    "current_step": 1,
                    "campaign_type": "search",
                    "objective": "",
                    "campaign_name": "",
                    "practice_brand_name": "",
                    "landing_page_url": "",
                    "target_location": "",
                    "language": "English",
                    "daily_budget": 500,
                    "duration_days": 30,
                    "bidding_strategy": "maximize_clicks",
                    "conversion_goal": "lead_form_submit",
                    "ad_groups": [],
                    "negative_keywords": [],
                    "responsive_search_ads": [],
                    "assets": {"sitelinks": [], "callouts": []},
                },
            },
        )
        return config

    @staticmethod
    def _get_or_create_session(student) -> SimulatorSession:
        config = GoogleAdsSimulatorService.get_or_create_config()
        # Use Module 06 progress if unlocked, else attach to student's current module progress for educational sandbox
        overview = ProgressionService.get_overview(student)
        m6_mp = StudentModuleProgress.objects.filter(
            enrollment_id=overview["enrollment_id"],
            module__number=6,
        ).first()
        target_mp = m6_mp or StudentModuleProgress.objects.filter(
            enrollment_id=overview["enrollment_id"],
            module__number=overview["current_module_number"],
        ).first()

        session = (
            SimulatorSession.objects.filter(module_progress=target_mp, configuration=config)
            .order_by("-started_at")
            .first()
        )
        if session is None:
            defaults = dict(config.defaults_json)
            brand = PracticeBrand.objects.filter(student=student).first()
            if brand:
                defaults["practice_brand_name"] = brand.brand_name
                defaults["landing_page_url"] = brand.website_url or ""
                defaults["target_location"] = brand.target_location or brand.location or ""
            session = SimulatorSession.objects.create(
                module_progress=target_mp,
                configuration=config,
                status=SimulatorSession.Status.ACTIVE,
                input_state_json=defaults,
            )
        return session

    @staticmethod
    def validate_campaign_state(state: dict) -> dict[str, str]:
        errors: dict[str, str] = {}

        if not str(state.get("objective", "")).strip():
            errors["objective"] = "Select a campaign objective."

        if not str(state.get("campaign_name", "")).strip():
            errors["campaign_name"] = "Campaign name is required."

        c_type = str(state.get("campaign_type", "search")).strip()
        if c_type != "search":
            errors["campaign_type"] = (
                f"'{c_type}' is an educational concept only in V1. Select 'search' to run the simulator."
            )

        if not str(state.get("target_location", "")).strip():
            errors["target_location"] = "Specify at least one target location."

        if not str(state.get("language", "")).strip():
            errors["language"] = "Select a target language."

        try:
            daily_budget = float(state.get("daily_budget", 0))
            if daily_budget <= 0:
                errors["daily_budget"] = "Daily budget must be greater than 0."
        except (TypeError, ValueError):
            errors["daily_budget"] = "Daily budget must be a valid number."

        try:
            duration = int(state.get("duration_days", 0))
            if duration < 1 or duration > 365:
                errors["duration_days"] = "Campaign duration must be between 1 and 365 days."
        except (TypeError, ValueError):
            errors["duration_days"] = "Campaign duration must be a valid integer."

        if not str(state.get("bidding_strategy", "")).strip():
            errors["bidding_strategy"] = "Select a bidding strategy."

        if not str(state.get("conversion_goal", "")).strip():
            errors["conversion_goal"] = "Select a conversion goal."

        ad_groups = state.get("ad_groups", [])
        if not isinstance(ad_groups, list) or len(ad_groups) == 0:
            errors["ad_groups"] = "Create at least one ad group."
        else:
            for idx, ag in enumerate(ad_groups, start=1):
                if not isinstance(ag, dict) or not str(ag.get("name", "")).strip():
                    errors[f"ad_group_{idx}"] = f"Ad group #{idx} must have a name."
                kws = ag.get("keywords", []) if isinstance(ag, dict) else []
                if not isinstance(kws, list) or len(kws) == 0:
                    errors[f"ad_group_{idx}_keywords"] = f"Ad group #{idx} must contain at least one keyword."

        rsas = state.get("responsive_search_ads", [])
        if not isinstance(rsas, list) or len(rsas) == 0:
            errors["responsive_search_ads"] = "Create at least one Responsive Search Ad."
        else:
            for idx, rsa in enumerate(rsas, start=1):
                headlines = rsa.get("headlines", []) if isinstance(rsa, dict) else []
                descriptions = rsa.get("descriptions", []) if isinstance(rsa, dict) else []
                valid_h = [
                    h
                    for h in headlines
                    if 0 < len((h.get("text", "") if isinstance(h, dict) else str(h)).strip()) <= 30
                ]
                valid_d = [d for d in descriptions if isinstance(d, str) and 0 < len(d.strip()) <= 90]
                if len(valid_h) < 3:
                    errors[f"rsa_{idx}_headlines"] = (
                        f"RSA #{idx} needs at least 3 non-empty headlines (max 30 chars each)."
                    )
                if len(valid_d) < 2:
                    errors[f"rsa_{idx}_descriptions"] = (
                        f"RSA #{idx} needs at least 2 non-empty descriptions (max 90 chars each)."
                    )

        return errors

    @staticmethod
    def get_draft(student) -> dict:
        session = GoogleAdsSimulatorService._get_or_create_session(student)
        latest = session.results.order_by("-run_number").first()
        return {
            "session_id": str(session.id),
            "status": session.status,
            "campaign_types": SUPPORTED_CAMPAIGN_TYPES,
            "input_state": session.input_state_json,
            "latest_result": (
                {
                    "run_number": latest.run_number,
                    "output_data": latest.output_data_json,
                    "performance_score": float(latest.performance_score),
                    "passed_rules": latest.passed_rules,
                    "created_at": latest.created_at,
                }
                if latest
                else None
            ),
        }

    @staticmethod
    @transaction.atomic
    def save_draft(student, data: dict) -> dict:
        session = GoogleAdsSimulatorService._get_or_create_session(student)
        merged = {**(session.input_state_json or {}), **(data or {})}
        session.input_state_json = merged
        session.save(update_fields=["input_state_json", "updated_at"])
        return GoogleAdsSimulatorService.get_draft(student)

    @staticmethod
    @transaction.atomic
    def submit_simulation(student, data: dict | None = None) -> dict:
        session = GoogleAdsSimulatorService._get_or_create_session(student)
        state = {**(session.input_state_json or {}), **(data or {})}
        session.input_state_json = state
        session.save(update_fields=["input_state_json", "updated_at"])

        errors = GoogleAdsSimulatorService.validate_campaign_state(state)
        if errors:
            raise ValidationError({"validation_errors": errors})

        next_run = (session.results.order_by("-run_number").first().run_number + 1) if session.results.exists() else 1
        explicit_seed = (data or {}).get("seed") if isinstance(data, dict) else None
        output_data = CampaignSimulationEngine.run(
            student=student,
            state=state,
            campaign_version=next_run,
            explicit_seed=explicit_seed,
        )
        performance_score = Decimal(str(output_data.get("performance_score", 0)))

        result = SimulatorResult.objects.create(
            session=session,
            run_number=next_run,
            validated_input_json=state,
            output_data_json=output_data,
            validation_errors_json=[],
            performance_score=performance_score,
            passed_rules=True,
        )
        session.status = SimulatorSession.Status.COMPLETED
        session.save(update_fields=["status", "updated_at"])

        return {
            "run_number": result.run_number,
            "output_data": result.output_data_json,
            "performance_score": float(result.performance_score),
            "passed_rules": result.passed_rules,
            "created_at": result.created_at,
        }

    @staticmethod
    def get_simulation_history(student) -> list[dict]:
        session = GoogleAdsSimulatorService._get_or_create_session(student)
        runs = session.results.order_by("-run_number")
        history = []
        for r in runs:
            meta = (r.output_data_json or {}).get("simulation_meta", {})
            history.append(
                {
                    "id": str(r.id),
                    "run_number": r.run_number,
                    "campaign_version": meta.get("campaign_version", r.run_number),
                    "simulation_version": meta.get("simulation_version", "1.0.0"),
                    "seed": meta.get("seed", ""),
                    "performance_score": float(r.performance_score),
                    "passed_rules": r.passed_rules,
                    "inputs_snapshot": r.validated_input_json,
                    "results": r.output_data_json,
                    "created_at": r.created_at.isoformat(),
                }
            )
        return history
