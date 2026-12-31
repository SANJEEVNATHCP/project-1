"""Phase 2 curriculum structure.

Source: user-provided module/chapter list (2026-12-31).
Titles are preserved exactly as provided, without trailing full stops.
"""

PHASE_2 = {
    "number": 2,
    "title": "AI-Powered Marketing",
    "modules": [
        {
            "number": 10,
            "title": "AI Marketing Tools & Prompt Execution",
            "chapters": [
                {"order": 1, "title": "AI tool integration or access"},
                {"order": 2, "title": "AI content generation"},
                {"order": 3, "title": "Product description generation"},
                {"order": 4, "title": "SEO keyword generation"},
                {"order": 5, "title": "Social media caption generation"},
                {"order": 6, "title": "AI poster and creative generation"},
                {"order": 7, "title": "Competitor advertisement analysis"},
                {"order": 8, "title": "AI output comparison and fact-checking"},
            ],
        },
        {
            "number": 11,
            "title": "AI Prompt Development & Testing",
            "chapters": [
                {"order": 1, "title": "SEO prompt development"},
                {"order": 2, "title": "Content generation prompts"},
                {"order": 3, "title": "Social media prompts"},
                {"order": 4, "title": "Advertising prompts"},
                {"order": 5, "title": "Email marketing prompts"},
                {"order": 6, "title": "Analytics prompts"},
                {"order": 7, "title": "Prompt testing and optimisation"},
                {"order": 8, "title": "Reusable prompt library creation"},
            ],
        },
    ],
}

# Convenience aliases for seed/integration code.
PHASE = PHASE_2
MODULES = PHASE_2["modules"]
