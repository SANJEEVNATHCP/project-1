from django.db import transaction

from apps.ai_services.models import AIToolCatalogueEntry, AIToolCategory

FICTIONAL_BUSINESS = {
    "brand": "GreenLeaf Naturals",
    "business": "Organic skincare products",
    "product": "Aloe Vera Face Gel",
    "target_audience": "Adults interested in skincare",
    "marketing_objective": "Improve product awareness and customer engagement",
}

CATEGORIES_DATA = [
    {
        "slug": "text-writing",
        "order_index": 1,
        "name": "AI Text and Writing Tools",
        "introduction": "AI text and writing tools use Large Language Models (LLMs) to draft, rewrite, and polish marketing copy.",
        "what_it_does": "Generates product descriptions, blog introductions, social captions, email drafts, and tone variations from written prompts.",
        "how_marketers_use_it": "Marketers provide a product brief, audience, and tone, then edit AI drafts for brand voice and factual accuracy.",
        "common_applications_json": [
            "Product descriptions",
            "Blog introductions",
            "Social media captions",
            "Email drafts",
            "Marketing content rewriting",
            "Grammar and tone improvement",
        ],
        "capabilities_json": [
            "Fast first-draft generation",
            "Tone adaptation (friendly, formal, concise)",
            "Headline and CTA brainstorming",
            "Grammar and readability refinement",
        ],
        "strengths_json": [
            "Eliminates blank-page syndrome",
            "Produces multiple variations in seconds",
            "Helps structure clear customer-facing messages",
        ],
        "limitations_json": [
            "May invent product ingredients or clinical claims (hallucinations)",
            "Can sound generic without specific brand details",
            "Does not verify legal or advertising compliance",
        ],
        "appropriate_situations_json": [
            "Drafting initial product descriptions or email outlines",
            "Rewriting existing copy for a shorter social caption",
        ],
        "human_review_situations_json": [
            "Verifying ingredient lists, pricing, and regulatory claims",
            "Ensuring authentic brand voice before publishing",
        ],
        "guided_example_json": {
            "request_prompt": "Create a product description for GreenLeaf Naturals Aloe Vera Face Gel.",
            "purpose": "Demonstrates how AI turns a brief product prompt into structured e-commerce copy.",
            "sample_response": (
                "[DEMO SAMPLE OUTPUT — GreenLeaf Naturals]\n\n"
                "Refresh and hydrate your daily skincare routine with GreenLeaf Naturals Aloe Vera Face Gel. "
                "Crafted for adults seeking lightweight, non-greasy moisture, this soothing gel absorbs quickly to "
                "leave skin feeling calm and balanced.\n\n"
                "Key Highlights:\n"
                "• Lightweight daily hydration for normal to combination skin\n"
                "• Cooling botanical feel suitable for morning or evening routines\n"
                "• Simple, clean routine essential for everyday skincare"
            ),
            "demonstrates": "Structured benefit-focused copy generated from a minimal prompt.",
            "weaknesses": [
                "Does not verify actual ingredient percentages or certifications unless supplied.",
                "Needs human review to confirm skin-type suitability and packaging claims.",
            ],
            "reflection_prompt": "What factual details must GreenLeaf Naturals verify before publishing this description?",
        },
        "tools": [
            {
                "name": "ChatGPT / General LLM Copy Assistant",
                "description": "Conversational text generator used to draft product copy, blogs, and email campaigns.",
                "main_purpose": "Drafting and rewriting marketing text from structured briefs.",
                "capabilities_json": ["Long-form & short-form drafting", "Tone rewriting", "Brainstorming hooks"],
                "typical_applications_json": ["Product pages", "Welcome emails", "Social captions"],
                "strengths_json": ["Flexible across formats", "Fast iteration"],
                "limitations_json": ["May fabricate facts if not grounded", "Generic phrasing without brand examples"],
                "example_use_case": "Drafting 3 product description options for Aloe Vera Face Gel.",
                "privacy_considerations": "Never paste confidential customer lists or unreleased pricing into public tools.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.DEMO,
            },
            {
                "name": "AI Grammar & Tone Editor",
                "description": "Writing assistant focused on clarity, grammar, and consistent brand tone.",
                "main_purpose": "Polishing human-written or AI-drafted marketing copy.",
                "capabilities_json": ["Grammar correction", "Clarity suggestions", "Tone consistency checks"],
                "typical_applications_json": ["Landing page proofreading", "Newsletter editing"],
                "strengths_json": ["Keeps human authorship central", "High precision for mechanics"],
                "limitations_json": ["Does not generate full campaign strategy"],
                "example_use_case": "Refining GreenLeaf Naturals newsletter copy for warm, clear readability.",
                "privacy_considerations": "Use enterprise privacy settings when reviewing internal documents.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.EXAMPLE,
            },
        ],
    },
    {
        "slug": "research",
        "order_index": 2,
        "name": "AI Research Tools",
        "introduction": "AI research tools organise, summarise, and extract themes from supplied documents, reviews, and market notes.",
        "what_it_does": "Summarises topics, organises audience insights, and structures competitor notes from supplied sample information.",
        "how_marketers_use_it": "Marketers feed customer surveys, reviews, or industry articles to surface recurring questions and themes quickly.",
        "common_applications_json": [
            "Topic research",
            "Competitor research using supplied sample information",
            "Audience research",
            "Marketing trend summaries",
            "Information summarisation",
            "Research result organisation",
        ],
        "capabilities_json": [
            "Document & review summarisation",
            "Theme and pain-point extraction",
            "Structured comparison tables",
        ],
        "strengths_json": [
            "Condenses large notes in seconds",
            "Highlights recurring customer questions",
        ],
        "limitations_json": [
            "May misquote sources or omit subtle context",
            "Cannot replace primary customer interviews or live market data",
        ],
        "appropriate_situations_json": [
            "Summarising supplied survey responses or product reviews",
            "Organising topic outlines before writing content",
        ],
        "human_review_situations_json": [
            "Checking cited statistics against original sources",
            "Making final positioning or pricing decisions",
        ],
        "guided_example_json": {
            "request_prompt": "Summarise the supplied sample audience research and identify three marketing insights.",
            "purpose": "Shows how AI extracts structured audience insights from sample skincare research notes.",
            "sample_response": (
                "[DEMO SAMPLE OUTPUT — Supplied Audience Research Summary]\n\n"
                "Three Key Insights for GreenLeaf Naturals:\n"
                "1. Lightweight Feel Matters: Adult buyers prefer non-sticky gel textures for humid weather.\n"
                "2. Ingredient Transparency: Shoppers look for clear ingredient explanations before first purchase.\n"
                "3. Routine Simplicity: Busy adults favour multi-use products (morning hydration + after-sun calm)."
            ),
            "demonstrates": "Rapid synthesis of qualitative notes into actionable messaging themes.",
            "weaknesses": [
                "Reflects only the supplied sample; cannot verify broader market size.",
                "Requires human judgement to prioritise which insight fits current inventory.",
            ],
            "reflection_prompt": "Why should marketers check original survey quotes alongside an AI summary?",
        },
        "tools": [
            {
                "name": "AI Document & Research Synthesiser",
                "description": "Summarises uploaded or pasted research notes, reviews, and articles.",
                "main_purpose": "Turning unstructured research text into structured themes.",
                "capabilities_json": ["Bullet summaries", "Pain-point clustering", "Q&A over supplied text"],
                "typical_applications_json": ["Customer review analysis", "Topic briefing"],
                "strengths_json": ["Saves reading time", "Easy to structure findings"],
                "limitations_json": ["Can miss nuance or sarcasm in reviews", "Outdated if relying on model memory alone"],
                "example_use_case": "Extracting top 3 customer concerns from GreenLeaf Naturals sample reviews.",
                "privacy_considerations": "Remove customer names and emails before pasting survey responses.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.DEMO,
            },
            {
                "name": "AI Search & Citation Assistant",
                "description": "Research assistant that pairs summaries with source links for verification.",
                "main_purpose": "Exploring industry trends with traceable references.",
                "capabilities_json": ["Trend overviews", "Source-linked summaries"],
                "typical_applications_json": ["Market trend briefs", "Educational blog research"],
                "strengths_json": ["Easier fact-checking via links"],
                "limitations_json": ["Linked sources still require human verification for credibility"],
                "example_use_case": "Gathering background context on natural skincare consumer trends.",
                "privacy_considerations": "Avoid entering proprietary campaign budgets into public search prompts.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.EXAMPLE,
            },
        ],
    },
    {
        "slug": "image",
        "order_index": 3,
        "name": "AI Image Tools",
        "introduction": "AI image tools generate visual concepts, mood boards, and background variations from text descriptions.",
        "what_it_does": "Produces product scene concepts, social visual ideas, ad creative mockups, and background edits.",
        "how_marketers_use_it": "Marketers test creative directions and mood boards rapidly before commissioning final photography or design.",
        "common_applications_json": [
            "Product image concepts",
            "Social media creative concepts",
            "Advertisement visual concepts",
            "Image editing and enhancement concepts",
            "Brand visual consistency",
        ],
        "capabilities_json": [
            "Text-to-image concepting",
            "Background replacement & lighting mockups",
            "Aspect-ratio adaptation for social feeds",
        ],
        "strengths_json": [
            "Fast visual brainstorming",
            "Low-cost creative exploration before studio shoots",
        ],
        "limitations_json": [
            "Can distort product labels, hands, or packaging text",
            "May misrepresent real product texture or colour",
        ],
        "appropriate_situations_json": [
            "Creating mood boards and social creative concepts",
            "Testing background aesthetics for campaign planning",
        ],
        "human_review_situations_json": [
            "Ensuring packaging, label spelling, and product appearance match reality",
            "Checking copyright and commercial usage rights",
        ],
        "guided_example_json": {
            "request_prompt": "Create a visual concept description for a social media post promoting Aloe Vera Face Gel.",
            "purpose": "Illustrates how marketers specify lighting, props, and mood for an AI visual concept.",
            "sample_response": (
                "[DEMO SAMPLE OUTPUT — Visual Concept Brief]\n\n"
                "Scene Concept: Minimalist morning bathroom vanity bathed in soft natural sunlight. A clear frosted jar "
                "of GreenLeaf Naturals Aloe Vera Face Gel rests on travertine stone beside fresh cut aloe leaves and "
                "subtle water droplets. Clean sage-green and white palette conveying calm, natural hydration.\n"
                "Suggested Overlay Text (human-designed): 'Lightweight Daily Hydration — Aloe Vera Face Gel'."
            ),
            "demonstrates": "Translating brand positioning into a clear visual art-direction prompt.",
            "weaknesses": [
                "AI-generated packaging must not replace real product photos in e-commerce listings.",
                "Typography should be added by a designer to avoid garbled AI text.",
            ],
            "reflection_prompt": "When should a brand use real photography instead of AI-generated product images?",
        },
        "tools": [
            {
                "name": "AI Visual Concept Generator",
                "description": "Text-to-image tool for mood boards, social backgrounds, and ad creative concepts.",
                "main_purpose": "Exploring visual directions quickly from descriptive prompts.",
                "capabilities_json": ["Scene generation", "Style exploration", "Aspect ratio presets"],
                "typical_applications_json": ["Campaign mood boards", "Lifestyle background concepts"],
                "strengths_json": ["Rapid ideation", "Rich visual variety"],
                "limitations_json": ["Text rendering errors on labels", "Potential licensing/copyright ambiguity"],
                "example_use_case": "Visualising a botanical flat-lay concept for Aloe Vera Face Gel.",
                "privacy_considerations": "Do not upload unreleased product prototypes without approved enterprise terms.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.DEMO,
            },
            {
                "name": "AI Image Retouch & Background Editor",
                "description": "Design assistant for background cleanup, resizing, and lighting adjustments.",
                "main_purpose": "Preparing existing product photos for multiple ad placements.",
                "capabilities_json": ["Background removal", "Smart crop/resize", "Lighting cleanup"],
                "typical_applications_json": ["E-commerce catalog prep", "Social banner resizing"],
                "strengths_json": ["Preserves real product photography", "Saves repetitive editing time"],
                "limitations_json": ["Over-editing can make skin or textures look artificial"],
                "example_use_case": "Adapting a studio photo of Aloe Vera Face Gel for Instagram Stories.",
                "privacy_considerations": "Respect model/photographer release agreements.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.EXAMPLE,
            },
        ],
    },
    {
        "slug": "video",
        "order_index": 4,
        "name": "AI Video Tools",
        "introduction": "AI video tools help marketers draft short-form video scripts, storyboards, captions, and edit ideas.",
        "what_it_does": "Generates 15–60 second video scripts, shot-by-shot storyboards, hooks, and auto-captions.",
        "how_marketers_use_it": "Marketers use AI to structure hooks and captions quickly, then film authentic product clips.",
        "common_applications_json": [
            "Short-video concepts",
            "Video scripts",
            "Advertisement storyboards",
            "Video captions",
            "Educational video ideas",
        ],
        "capabilities_json": [
            "Hook & script structuring",
            "Shot-list / storyboard outlining",
            "Subtitle & caption drafting",
        ],
        "strengths_json": [
            "Speeds up pre-production planning",
            "Improves accessibility with fast captions",
        ],
        "limitations_json": [
            "Auto-captions often misspell brand or ingredient names",
            "Synthetic avatars may feel impersonal for authentic skincare brands",
        ],
        "appropriate_situations_json": [
            "Drafting a 30-second Reel script and shot list",
            "Generating initial subtitles for review",
        ],
        "human_review_situations_json": [
            "Proofreading captions for brand names and accurate claims",
            "Ensuring pacing and visuals feel natural and human",
        ],
        "guided_example_json": {
            "request_prompt": "Prepare a 30-second promotional video script for the product.",
            "purpose": "Demonstrates structuring a hook, product demo, and clear CTA in 30 seconds.",
            "sample_response": (
                "[DEMO SAMPLE OUTPUT — 30-Second Video Script]\n\n"
                "0–5s (Hook): 'Looking for daily hydration that never feels sticky?'\n"
                "5–18s (Demo): Apply GreenLeaf Naturals Aloe Vera Face Gel on clean skin; highlight fast absorption.\n"
                "18–25s (Benefit): 'Simple, lightweight moisture for your morning and evening skincare routine.'\n"
                "25–30s (CTA): 'Explore GreenLeaf Naturals Aloe Vera Face Gel today.'"
            ),
            "demonstrates": "Clear pacing (Hook -> Demo -> Benefit -> CTA) tailored to short-form video.",
            "weaknesses": [
                "Needs human filming and authentic lighting to build skincare trust.",
                "Timing should be tested aloud before shooting.",
            ],
            "reflection_prompt": "Why do auto-generated video captions still require manual proofreading?",
        },
        "tools": [
            {
                "name": "AI Script & Storyboard Assistant",
                "description": "Structures short-form promotional and educational video scripts with scene cues.",
                "main_purpose": "Pre-production scripting and hook ideation.",
                "capabilities_json": ["Timed scripts", "Scene-by-scene storyboards", "Hook variations"],
                "typical_applications_json": ["Instagram Reels", "YouTube Shorts", "Product explainers"],
                "strengths_json": ["Clear structure", "Easy to iterate hooks"],
                "limitations_json": ["Does not capture live studio constraints"],
                "example_use_case": "Writing a 30-second skincare routine script for GreenLeaf Naturals.",
                "privacy_considerations": "Avoid including unreleased campaign launch dates in public tools.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.DEMO,
            },
            {
                "name": "AI Caption & Clip Editor",
                "description": "Transcribes spoken audio into timed captions and suggests highlight cuts.",
                "main_purpose": "Adding accessible subtitles and repurposing long videos.",
                "capabilities_json": ["Speech-to-text captions", "Filler-word trimming"],
                "typical_applications_json": ["Social video subtitles", "Webinar highlights"],
                "strengths_json": ["Huge time savings on subtitling"],
                "limitations_json": ["Mishears brand/product terms without manual fixes"],
                "example_use_case": "Captioning a founder skincare Q&A clip.",
                "privacy_considerations": "Ensure speaker consent before uploading video files.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.EXAMPLE,
            },
        ],
    },
    {
        "slug": "analytics",
        "order_index": 5,
        "name": "AI Analytics Tools",
        "introduction": "AI analytics tools help marketers summarise performance reports, spot trends, and explain metrics clearly.",
        "what_it_does": "Interprets supplied campaign tables, highlights CTR/CPA/conversion shifts, and suggests hypotheses to test.",
        "how_marketers_use_it": "Marketers supply verified report figures so AI can draft plain-language summaries for stakeholders.",
        "common_applications_json": [
            "Marketing report summarisation",
            "Campaign performance interpretation",
            "Trend identification",
            "Data explanation",
            "Marketing recommendations based on supplied sample data",
        ],
        "capabilities_json": [
            "Plain-English KPI summaries",
            "Anomaly & trend highlighting",
            "Hypothesis generation for A/B tests",
        ],
        "strengths_json": [
            "Makes metrics easier to explain to non-technical stakeholders",
            "Surfaces patterns quickly",
        ],
        "limitations_json": [
            "LLMs can miscalculate arithmetic if not backed by deterministic code",
            "Cannot see offline factors (stockouts, seasonal holidays) unless told",
        ],
        "appropriate_situations_json": [
            "Summarising verified weekly campaign metrics",
            "Brainstorming diagnostic questions for a sudden CPA spike",
        ],
        "human_review_situations_json": [
            "Verifying all numbers, percentages, and ROAS math independently",
            "Approving any budget reallocation",
        ],
        "guided_example_json": {
            "request_prompt": "Analyse the supplied sample campaign report and identify the main performance trends.",
            "purpose": "Demonstrates turning sample campaign metrics into plain-language trends and next questions.",
            "sample_response": (
                "[DEMO SAMPLE OUTPUT — Sample Campaign Report Summary]\n\n"
                "Observed Trends for GreenLeaf Naturals:\n"
                "• Engagement: Social video posts had higher CTR than static banners, showing strong interest in texture demos.\n"
                "• Conversion Friction: Clicks rose 18%, while checkout completions stayed flat — suggesting landing-page review.\n"
                "Suggested Next Check: Audit product-page mobile speed and clarity of shipping details."
            ),
            "demonstrates": "Connecting metric movements to practical diagnostic questions.",
            "weaknesses": [
                "Cannot confirm causation without checking landing-page and checkout data.",
                "All calculations must be verified by deterministic analytics tools.",
            ],
            "reflection_prompt": "Why must marketers never rely on an LLM alone for budget or ROAS math?",
        },
        "tools": [
            {
                "name": "AI Report Narrator",
                "description": "Translates supplied campaign KPI tables into executive summaries.",
                "main_purpose": "Explaining performance trends in clear language.",
                "capabilities_json": ["Trend summaries", "Stakeholder-ready bullets"],
                "typical_applications_json": ["Weekly marketing updates", "Monthly campaign reviews"],
                "strengths_json": ["Clear communication", "Fast reporting drafts"],
                "limitations_json": ["May misinterpret correlation as causation"],
                "example_use_case": "Summarising GreenLeaf Naturals' monthly awareness campaign.",
                "privacy_considerations": "Aggregate metrics only; never include customer-level purchase records.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.DEMO,
            },
            {
                "name": "AI Anomaly & Diagnostic Helper",
                "description": "Flags unusual spikes or drops in CTR, CPC, or conversion rate for review.",
                "main_purpose": "Early warning on campaign metric shifts.",
                "capabilities_json": ["Spike detection", "Checklist of possible causes"],
                "typical_applications_json": ["Paid search monitoring", "Traffic drop triage"],
                "strengths_json": ["Speeds up root-cause triage"],
                "limitations_json": ["Requires human context to know if a promo caused the spike"],
                "example_use_case": "Investigating a weekend CTR dip on Aloe Vera Face Gel ads.",
                "privacy_considerations": "Use anonymised campaign IDs and aggregated stats.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.EXAMPLE,
            },
        ],
    },
    {
        "slug": "customer-communication",
        "order_index": 6,
        "name": "AI Customer Communication Tools",
        "introduction": "AI customer communication tools help teams draft FAQs, polite support replies, and review summaries.",
        "what_it_does": "Generates FAQ drafts, empathetic support reply templates, and summaries of customer feedback.",
        "how_marketers_use_it": "Support and marketing teams draft consistent replies while keeping humans in charge of sensitive issues.",
        "common_applications_json": [
            "Customer FAQ drafts",
            "Customer support response suggestions",
            "Review summarisation",
            "Communication tone adjustment",
            "Frequently asked question generation",
        ],
        "capabilities_json": [
            "Polite, on-brand reply drafting",
            "FAQ generation from common questions",
            "Review sentiment & theme summarisation",
        ],
        "strengths_json": [
            "Consistent, empathetic tone",
            "Faster response drafting for routine questions",
        ],
        "limitations_json": [
            "May promise refunds or policies the company does not offer",
            "Cannot handle medical/allergy complaints or angry escalations safely alone",
        ],
        "appropriate_situations_json": [
            "Drafting standard product-usage FAQs",
            "Adjusting tone of a support template to be warmer",
        ],
        "human_review_situations_json": [
            "Handling skin-irritation, allergy, refund, or legal complaints",
            "Confirming shipping dates and return policy accuracy",
        ],
        "guided_example_json": {
            "request_prompt": "Draft a polite response to a customer asking about the product.",
            "purpose": "Shows how AI drafts a helpful, polite reply while requiring policy and ingredient verification.",
            "sample_response": (
                "[DEMO SAMPLE OUTPUT — Customer Reply Draft]\n\n"
                "Hi there! Thank you for reaching out to GreenLeaf Naturals. Our Aloe Vera Face Gel is designed as a "
                "lightweight daily hydrator for adults looking for a soothing, non-greasy skincare step. We recommend "
                "applying a small amount to clean skin and doing a quick patch test if you have sensitive skin. "
                "Please let us know if you'd like us to share the full ingredient list!"
            ),
            "demonstrates": "Warm, helpful tone with a responsible patch-test reminder.",
            "weaknesses": [
                "Must be reviewed against actual brand support policies before sending.",
                "Sensitive skin/allergy questions must be escalated to a trained team member.",
            ],
            "reflection_prompt": "Which customer messages should never be answered without human review?",
        },
        "tools": [
            {
                "name": "AI Support Reply Assistant",
                "description": "Suggests polite, structured customer replies for email and chat teams.",
                "main_purpose": "Drafting consistent responses to routine product inquiries.",
                "capabilities_json": ["Reply drafting", "Tone adjustment", "Policy snippet insertion"],
                "typical_applications_json": ["Order/product FAQs", "Social DM replies"],
                "strengths_json": ["Reduces repetitive typing", "Maintains polite tone"],
                "limitations_json": ["Risk of inventing refund/shipping promises"],
                "example_use_case": "Drafting a reply to an inquiry about Aloe Vera Face Gel.",
                "privacy_considerations": "Do not expose customer order IDs, addresses, or phone numbers to external models.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.DEMO,
            },
            {
                "name": "AI FAQ & Review Summariser",
                "description": "Turns recurring customer questions and reviews into clean FAQ sections.",
                "main_purpose": "Identifying what customers ask most often.",
                "capabilities_json": ["FAQ drafting", "Review theme grouping"],
                "typical_applications_json": ["Product page FAQ blocks", "Support knowledge base"],
                "strengths_json": ["Directly addresses real buyer hesitations"],
                "limitations_json": ["Answers must be verified against official product specs"],
                "example_use_case": "Building an FAQ block for the GreenLeaf Naturals product page.",
                "privacy_considerations": "Strip reviewer names and personal details.",
                "integration_status": AIToolCatalogueEntry.IntegrationStatus.EXAMPLE,
            },
        ],
    },
]


class Module10ToolsSeedService:
    @staticmethod
    @transaction.atomic
    def ensure_seeded() -> list[AIToolCategory]:
        categories: list[AIToolCategory] = []
        for cat_data in CATEGORIES_DATA:
            tools = cat_data["tools"]
            cat, _ = AIToolCategory.objects.update_or_create(
                slug=cat_data["slug"],
                defaults={
                    "order_index": cat_data["order_index"],
                    "name": cat_data["name"],
                    "introduction": cat_data["introduction"],
                    "what_it_does": cat_data["what_it_does"],
                    "how_marketers_use_it": cat_data["how_marketers_use_it"],
                    "common_applications_json": cat_data["common_applications_json"],
                    "capabilities_json": cat_data["capabilities_json"],
                    "strengths_json": cat_data["strengths_json"],
                    "limitations_json": cat_data["limitations_json"],
                    "appropriate_situations_json": cat_data["appropriate_situations_json"],
                    "human_review_situations_json": cat_data["human_review_situations_json"],
                    "guided_example_json": cat_data["guided_example_json"],
                },
            )
            categories.append(cat)

            for tool_data in tools:
                AIToolCatalogueEntry.objects.update_or_create(
                    category=cat,
                    name=tool_data["name"],
                    defaults={
                        "description": tool_data["description"],
                        "main_purpose": tool_data["main_purpose"],
                        "capabilities_json": tool_data["capabilities_json"],
                        "typical_applications_json": tool_data["typical_applications_json"],
                        "strengths_json": tool_data["strengths_json"],
                        "limitations_json": tool_data["limitations_json"],
                        "example_use_case": tool_data["example_use_case"],
                        "privacy_considerations": tool_data["privacy_considerations"],
                        "integration_status": tool_data["integration_status"],
                        "is_active": True,
                    },
                )
        return categories
