"""Thin views for scenarios/datasets (Prompt 27). Logic in scenarios.py service."""
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.simulator_engine.scenarios import (
    ScenarioDatasetService, ensure_scenario_data, serialize_dataset, serialize_scenario,
    validate_records,
)
from apps.simulators.models import BusinessScenario, ScenarioDataset
from apps.students.models import StudentProfile


def _student(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


class ModuleScenariosView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request, module_number):
        result = ScenarioDatasetService.scenarios_for_module(_student(request.user), int(module_number))
        return Response(result)


class ModuleDatasetsView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request, module_number):
        datasets = ScenarioDatasetService.datasets_for_module(int(module_number))
        return Response({"datasets": datasets})


class AdminScenarioListCreateView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        ScenarioDatasetService.require_admin(request.user)
        ensure_scenario_data()
        rows = BusinessScenario.objects.all()
        return Response({"scenarios": [serialize_scenario(s) for s in rows]})
    def post(self, request):
        scen = ScenarioDatasetService.create_scenario(request.user, request.data)
        return Response(serialize_scenario(scen), status=status.HTTP_201_CREATED)


class AdminScenarioDetailView(APIView):
    permission_classes = [IsAuthenticated]
    def patch(self, request, slug):
        ScenarioDatasetService.require_admin(request.user)
        ensure_scenario_data()
        try:
            scen = BusinessScenario.objects.get(slug=slug)
        except BusinessScenario.DoesNotExist:
            return Response({"detail": "Scenario not found."}, status=status.HTTP_404_NOT_FOUND)
        for field in ("status", "industry", "business_type", "category", "description", "difficulty", "available_budget"):
            if field in request.data:
                setattr(scen, field, request.data[field])
        if "status" in request.data and request.data["status"] == BusinessScenario.Status.PUBLISHED:
            scen.version += 1
        scen.save()
        return Response(serialize_scenario(scen))


class AdminDatasetListView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        ScenarioDatasetService.require_admin(request.user)
        ensure_scenario_data()
        rows = ScenarioDataset.objects.all().order_by("module__number", "slug", "-version")
        return Response({"datasets": [serialize_dataset(d) for d in rows]})


class AdminDatasetValidateView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request, slug):
        ScenarioDatasetService.require_admin(request.user)
        ensure_scenario_data()
        base = ScenarioDataset.objects.filter(slug=slug).order_by("-version").first()
        if base is None:
            return Response({"detail": "Dataset not found."}, status=status.HTTP_404_NOT_FOUND)
        errors = validate_records(request.data.get("records", []), base.field_definitions, base.validation_rules)
        return Response({"is_valid": not errors, "validation_errors": errors})


class AdminDatasetPublishVersionView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request, slug):
        ds = ScenarioDatasetService.publish_dataset_version(
            request.user, slug, request.data.get("records", []),
            request.data.get("field_definitions"), request.data.get("validation_rules"))
        return Response(serialize_dataset(ds), status=status.HTTP_201_CREATED)


class AdminDatasetUploadCsvView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request, slug):
        ds = ScenarioDatasetService.upload_csv(request.user, slug, request.data.get("csv_text", ""))
        return Response(serialize_dataset(ds), status=status.HTTP_201_CREATED)
