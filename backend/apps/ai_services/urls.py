from django.urls import path

from .views import (
    AIToolCatalogueDetailView,
    AIToolCatalogueListView,
    AIToolCategoryDetailView,
    AIToolCategoryListView,
    AIToolExploreView,
    AIToolProgressView,
    AIToolReflectionView,
)

urlpatterns = [
    path("categories/", AIToolCategoryListView.as_view(), name="m10-ai-categories"),
    path("categories/<uuid:category_id>/", AIToolCategoryDetailView.as_view(), name="m10-ai-category-detail"),
    path("catalogue/", AIToolCatalogueListView.as_view(), name="m10-ai-catalogue"),
    path("catalogue/<uuid:tool_id>/", AIToolCatalogueDetailView.as_view(), name="m10-ai-catalogue-detail"),
    path("explore/", AIToolExploreView.as_view(), name="m10-ai-explore"),
    path("reflections/", AIToolReflectionView.as_view(), name="m10-ai-reflections"),
    path("progress/", AIToolProgressView.as_view(), name="m10-ai-progress"),
]
