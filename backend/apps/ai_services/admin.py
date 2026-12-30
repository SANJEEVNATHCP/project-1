from django.contrib import admin

from .models import (
    AIInteraction,
    AIToolCatalogueEntry,
    AIToolCategory,
    PromptLabPrompt,
    PromptLabTask,
    PromptTemplate,
    StudentAIToolExploration,
    StudentAIToolReflection,
    StudentPromptLibraryEntry,
)


@admin.register(AIToolCategory)
class AIToolCategoryAdmin(admin.ModelAdmin):
    list_display = ("order_index", "name", "slug", "updated_at")
    ordering = ("order_index",)


@admin.register(AIToolCatalogueEntry)
class AIToolCatalogueEntryAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "integration_status", "is_active", "updated_at")
    list_filter = ("category", "integration_status", "is_active")
    search_fields = ("name", "description", "main_purpose")


admin.site.register(AIInteraction)
admin.site.register(StudentAIToolExploration)
admin.site.register(StudentAIToolReflection)
admin.site.register(PromptLabTask)
admin.site.register(PromptLabPrompt)
admin.site.register(PromptTemplate)
admin.site.register(StudentPromptLibraryEntry)
