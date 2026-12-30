from django.db import transaction

from apps.assessments.models import Assessment, AssessmentQuestion
from apps.curriculum.models import LearningActivity, LearningObjective, LearningUnit, Module, Topic

CONSISTENT_BRAND = "GreenLeaf Naturals (Botanical Skincare & Aloe Vera Face Gel)"


def _unit_blocks(
    *,
    intro: str,
    objectives: list[str],
    concepts: list[dict],
    scenario_title: str,
    scenario_body: str,
    ai_vs_human: str,
    terminology: list[dict],
    takeaways: list[str],
) -> list[dict]:
    return [
        {"type": "text", "body": intro},
        {"type": "bullets", "title": "Learning Objectives", "items": objectives},
        *concepts,
        {"type": "industry_example", "title": f"{CONSISTENT_BRAND} — {scenario_title}", "scenario": scenario_body},
        {"type": "info_card", "title": "Prompt Design vs Human Review", "body": ai_vs_human},
        {"type": "terminology", "items": terminology},
        {"type": "key_takeaways", "items": takeaways},
    ]


MODULE_11_UNITS = [
    {
        "order_index": 1,
        "title": "Unit 1: Introduction to Prompt Engineering",
        "unit_type": LearningUnit.UnitType.CONCEPT,
        "content_blocks": _unit_blocks(
            intro=(
                "A prompt is the instruction, question, or input you give to an AI tool. Prompt engineering is "
                "the skill of writing clear, structured, specific instructions so the AI produces accurate, on-brand, "
                "and useful marketing outputs without requiring any programming knowledge."
            ),
            objectives=[
                "Define what a prompt is and what prompt engineering means for marketers.",
                "Explain how prompt clarity and context directly shape AI responses.",
                "Contrast vague prompts with specific, constraint-guided prompts.",
                "Recognise common beginner prompting mistakes and why human review remains essential.",
            ],
            concepts=[
                {"type": "heading", "level": 3, "text": "Weak Prompt vs Improved Prompt"},
                {
                    "type": "comparison_table",
                    "headers": ["Dimension", "Weak Prompt", "Improved Prompt"],
                    "rows": [
                        [
                            "Prompt text",
                            '"Write about skincare."',
                            '"Write a friendly 100-word product introduction for GreenLeaf Naturals Aloe Vera Face Gel for adults interested in skincare. Use simple language and avoid unsupported product claims."',
                        ],
                        [
                            "Clarity & Context",
                            "No product, audience, or length specified.",
                            "Names the brand, product, target audience, word limit, and tone.",
                        ],
                        [
                            "Likely AI Output",
                            "Generic, unfocused essay that cannot be published.",
                            "Focused, brand-safe introduction ready for human review.",
                        ],
                    ],
                },
                {
                    "type": "bullets",
                    "title": "Everyday Marketing Prompt Examples",
                    "items": [
                        "Social media caption: Asking AI to draft a 40-word Instagram caption for GreenLeaf Naturals Aloe Vera Face Gel with one clear call to action.",
                        "Concept explanation: Asking AI to explain 'organic search intent' in plain English for a small-business owner.",
                        "Product description: Asking AI to turn supplied product facts into a scannable 3-bullet product summary.",
                    ],
                },
                {
                    "type": "callout",
                    "variant": "warning",
                    "title": "Common Beginner Mistakes to Avoid",
                    "body": (
                        "Avoid one-line vague requests, omitting the target audience, forgetting word-count or tone limits, "
                        "and copying AI responses without checking facts or brand claims."
                    ),
                },
            ],
            scenario_title="Fixing a Vague Product Request",
            scenario_body=(
                "When GreenLeaf Naturals first typed 'Write about skincare', the AI produced a 400-word generic article. "
                "Adding the product name (Aloe Vera Face Gel), audience (adults interested in skincare), 100-word limit, "
                "and 'avoid unsupported product claims' turned the output into a usable draft."
            ),
            ai_vs_human="The AI generates wording from your instructions; the marketer supplies accurate product facts and reviews the final copy before publishing.",
            terminology=[
                {"term": "Prompt", "definition": "The text instruction, question, or context provided to an AI system to guide its response."},
                {"term": "Prompt Engineering", "definition": "The practice of designing, testing, and refining prompts so AI produces reliable, relevant outputs."},
            ],
            takeaways=[
                "Clear, specific prompts dramatically reduce generic or unusable AI responses.",
                "Always supply relevant brand context and review every AI output before publishing.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "m11_u1_kc",
                    "type": "knowledge_check",
                    "question": "Why does 'Write about skincare' usually produce a weak marketing output?",
                    "options": [
                        "AI tools cannot write about skincare topics.",
                        "It lacks product context, target audience, tone, length, and claim boundaries.",
                        "Short prompts are always rejected by AI systems.",
                    ],
                    "correctIndex": 1,
                    "explanation": "Without product details, audience, tone, and constraints, the AI guesses and returns generic text.",
                }
            ]
        },
    },
    {
        "order_index": 2,
        "title": "Unit 2: The Five Components of an Effective Prompt",
        "unit_type": LearningUnit.UnitType.CONCEPT,
        "content_blocks": _unit_blocks(
            intro=(
                "Reliable marketing prompts follow a repeatable 5-part formula: Role, Task, Context, Constraints, "
                "and Output Format. Each component removes guesswork for the AI."
            ),
            objectives=[
                "Identify the five components of an effective prompt: Role, Task, Context, Constraints, and Output Format.",
                "Explain what goes wrong when any single component is missing.",
                "Construct a complete 5-component prompt for a digital marketing deliverable.",
            ],
            concepts=[
                {"type": "heading", "level": 3, "text": "The 5-Component Formula (GreenLeaf Naturals Example)"},
                {
                    "type": "comparison_table",
                    "headers": ["Component", "Example Instruction", "What Happens If Missing"],
                    "rows": [
                        ["1. Role", "You are a digital marketing content writer.", "Tone and perspective become generic instead of marketing-focused."],
                        ["2. Task", "Write a product description.", "AI may summarise, critique, or brainstorm instead of writing the asset."],
                        ["3. Context", "The product is GreenLeaf Naturals Aloe Vera Face Gel.", "AI invents generic product features or misses your brand."],
                        ["4. Constraints", "Simple language; max 100 words; avoid unsupported medical claims; friendly tone.", "Output may be too long, off-tone, or include risky claims."],
                        ["5. Output Format", "Product title followed by a short description.", "AI picks an unpredictable layout that requires manual reformatting."],
                    ],
                },
            ],
            scenario_title="Building a Complete Product Description Prompt",
            scenario_body=(
                "GreenLeaf Naturals combines all five parts: Role ('digital marketing content writer'), Task ('write a product "
                "description'), Context ('Aloe Vera Face Gel'), Constraints ('simple language, max 100 words, no unsupported "
                "medical claims, friendly tone'), and Output Format ('product title followed by a short description')."
            ),
            ai_vs_human="The 5-part structure gives AI clear guardrails; the human marketer still verifies that no medical or unverified claims slipped in.",
            terminology=[
                {"term": "Role", "definition": "The persona or expertise the AI should adopt (e.g., digital marketing content writer)."},
                {"term": "Constraints", "definition": "Boundaries such as word limits, banned claims, reading level, and brand tone."},
                {"term": "Output Format", "definition": "The exact structure requested, such as title + paragraph, table, or bullet list."},
            ],
            takeaways=[
                "Role + Task + Context + Constraints + Output Format is a reusable blueprint for every marketing channel.",
                "If an AI response feels off-target, check which of the five components was missing or vague.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "m11_u2_diagram",
                    "type": "explore_diagram",
                    "title": "Explore the 5 Prompt Components",
                    "nodes": [
                        {"id": "role", "label": "1. Role", "detail": "Sets perspective and vocabulary (e.g., 'You are a digital marketing content writer')."},
                        {"id": "task", "label": "2. Task", "detail": "States the exact action verb (e.g., 'Write a product description')."},
                        {"id": "context", "label": "3. Context", "detail": "Supplies brand, product, audience, and campaign facts."},
                        {"id": "constraints", "label": "4. Constraints", "detail": "Enforces word/char limits, tone, and prohibited claims."},
                        {"id": "format", "label": "5. Output Format", "detail": "Defines layout: heading + paragraph, table, or JSON."},
                    ],
                },
                {
                    "id": "m11_u2_match",
                    "type": "matching",
                    "title": "Match Each Instruction to Its Prompt Component",
                    "pairs": [
                        {"id": "p1", "left": "You are a digital marketing content writer.", "right": "Role"},
                        {"id": "p2", "left": "Maximum 100 words; avoid unsupported medical claims.", "right": "Constraints"},
                        {"id": "p3", "left": "Product title followed by a short description.", "right": "Output Format"},
                    ],
                },
            ]
        },
    },
    {
        "order_index": 3,
        "title": "Unit 3: Zero-Shot Prompting",
        "unit_type": LearningUnit.UnitType.CONCEPT,
        "content_blocks": _unit_blocks(
            intro=(
                "Zero-shot prompting means giving an AI tool a clear instruction without providing any example outputs "
                "inside the prompt. You rely entirely on well-written instructions and constraints."
            ),
            objectives=[
                "Define zero-shot prompting in plain language.",
                "Identify when zero-shot prompting works well and when it falls short.",
                "Improve a zero-shot prompt by tightening task, context, and constraints.",
            ],
            concepts=[
                {"type": "heading", "level": 3, "text": "When to Use Zero-Shot Prompting"},
                {
                    "type": "bullets",
                    "title": "Common Zero-Shot Marketing Tasks",
                    "items": [
                        "Generate a short product caption for a new launch.",
                        "Summarise supplied customer survey notes into 3 key themes.",
                        "Create 5 email subject lines under 45 characters.",
                        "Suggest beginner-friendly blog topics for an editorial calendar.",
                    ],
                },
                {
                    "type": "comparison_table",
                    "headers": ["Advantages of Zero-Shot", "Limitations of Zero-Shot"],
                    "rows": [
                        ["Fast to write for straightforward tasks", "Output style or brand voice may vary between runs"],
                        ["Great for brainstorming, summaries, and first drafts", "Harder to enforce a very specific house format without examples"],
                    ],
                },
            ],
            scenario_title="Zero-Shot Email Subject Lines",
            scenario_body=(
                "GreenLeaf Naturals asks the AI (with zero examples): 'You are an email marketer. Write 5 friendly email "
                "subject lines under 45 characters announcing our Aloe Vera Face Gel restock. Avoid hype or exclamation spam.'"
            ),
            ai_vs_human="Zero-shot prompting speeds up ideation; the marketer selects and A/B tests the strongest subject lines.",
            terminology=[
                {"term": "Zero-Shot Prompting", "definition": "Prompting an AI with instructions only, without including sample input-output examples."},
            ],
            takeaways=[
                "Zero-shot prompting is ideal for quick drafts, summaries, and brainstorming.",
                "Because no examples are shown, instruction clarity and constraints do all the heavy lifting.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "m11_u3_short",
                    "type": "short_response",
                    "prompt": "Write a zero-shot prompt (no examples) asking AI to suggest 5 blog topics for GreenLeaf Naturals Aloe Vera Face Gel, including audience and word-limit constraints.",
                    "placeholder": "Role: ... Task: ... Context: ... Constraints: ... Output Format: ...",
                }
            ]
        },
    },
    {
        "order_index": 4,
        "title": "Unit 4: Few-Shot Prompting",
        "unit_type": LearningUnit.UnitType.CONCEPT,
        "content_blocks": _unit_blocks(
            intro=(
                "Few-shot prompting means including one or more example inputs and desired outputs directly inside your "
                "prompt. Examples show the AI the exact tone, rhythm, and structure you want it to match."
            ),
            objectives=[
                "Define few-shot prompting and distinguish one-shot from multi-example prompts.",
                "Explain how examples guide style, length, and formatting more reliably than adjectives alone.",
                "Recognise limitations of few-shot prompting (longer prompts, risk of copying outdated details).",
            ],
            concepts=[
                {"type": "heading", "level": 3, "text": "Few-Shot Social Caption Pattern"},
                {
                    "type": "info_card",
                    "title": "Two-Example Few-Shot Prompt (GreenLeaf Naturals)",
                    "body": (
                        "Example 1 — Product: Neem Cleanser | Caption: 'Simple mornings start with gentle care. Meet Neem "
                        "Cleanser — crafted for fresh, balanced skin. Shop now.'\n"
                        "Example 2 — Product: Rosewater Mist | Caption: 'Midday refresh in one light spritz. Discover Rosewater "
                        "Mist for calm, hydrated skin. Try it today.'\n"
                        "Now write a third caption in the same 2-sentence + CTA pattern for: Aloe Vera Face Gel."
                    ),
                },
                {
                    "type": "callout",
                    "variant": "tip",
                    "title": "One-Shot vs Few-Shot",
                    "body": (
                        "One-shot provides 1 example for simple format cues. Few-shot provides 2–5 examples when brand voice "
                        "and structure must stay consistent across campaigns. Watch out: AI may mimic words from your examples, "
                        "so keep examples clean and accurate."
                    ),
                },
            ],
            scenario_title="Cloning Brand Voice Across Captions",
            scenario_body=(
                "Instead of writing 'be warm and concise', GreenLeaf Naturals supplies 2 approved Instagram captions. "
                "The AI mirrors the 2-sentence rhythm and soft call to action for Aloe Vera Face Gel."
            ),
            ai_vs_human="Examples anchor the AI's style; the marketer verifies that the new caption fits the specific product.",
            terminology=[
                {"term": "Few-Shot Prompting", "definition": "Including 2 or more sample examples inside a prompt so the AI learns the desired pattern and tone."},
                {"term": "One-Shot Prompting", "definition": "Providing a single example inside the prompt to demonstrate the target output format."},
            ],
            takeaways=[
                "Show, don't just tell: 2 clean examples outperform vague tone adjectives like 'engaging'.",
                "Always check that the AI did not copy product names or claims from your examples into the new output.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "m11_u4_reveal",
                    "type": "reveal_card",
                    "prompt": "Why did the 2-example few-shot prompt produce a better third caption than writing 'make it catchy'?",
                    "answer": "The two examples demonstrated exact sentence count, calm vocabulary, and CTA placement, removing ambiguity.",
                }
            ]
        },
    },
    {
        "order_index": 5,
        "title": "Unit 5: Structured Output Prompting",
        "unit_type": LearningUnit.UnitType.CONCEPT,
        "content_blocks": _unit_blocks(
            intro=(
                "Structured output prompting tells the AI to return information in a predictable layout—such as headings, "
                "bullet lists, tables, or JSON—so marketers can paste results straight into spreadsheets, docs, or automation workflows."
            ),
            objectives=[
                "Request predictable formats: headings/sections, bullet points, markdown tables, and JSON.",
                "Understand a beginner-friendly JSON example (keys and values) without writing code.",
                "Convert an unstructured marketing request into a structured output prompt.",
            ],
            concepts=[
                {"type": "heading", "level": 3, "text": "Marketing Formats & Beginner JSON"},
                {
                    "type": "bullets",
                    "title": "Where Structured Outputs Save Time",
                    "items": [
                        "SEO keyword research table (Columns: Keyword | Search Intent | Suggested Page).",
                        "Content calendar & social media planning table (Date | Channel | Topic | CTA).",
                        "Marketing report summary with fixed headings (Wins, Risks, Next Actions).",
                        "Customer FAQ structure (Question + 2-sentence plain-language answer).",
                    ],
                },
                {
                    "type": "info_card",
                    "title": "Beginner-Friendly JSON Example (No Coding Required)",
                    "body": (
                        'JSON organises data as "key": "value" pairs inside curly braces. Example:\n'
                        '{ "product": "Aloe Vera Face Gel", "headline": "Lightweight Daily Hydration", "cta": "Shop Now" }\n'
                        'Here, "product", "headline", and "cta" are keys (labels), and the text after each colon is the value. '
                        "Automation tools (Module 14) can read these keys automatically."
                    ),
                },
            ],
            scenario_title="Turning Notes into a Content Calendar Table",
            scenario_body=(
                "GreenLeaf Naturals replaces 'Give me social post ideas' with: 'Return a 4-row table with columns: Day, "
                "Platform, Post Angle, and Call to Action for Aloe Vera Face Gel. Keep each cell under 12 words.'"
            ),
            ai_vs_human="Structured prompts eliminate manual reformatting; the marketer reviews each row for accuracy and campaign fit.",
            terminology=[
                {"term": "Structured Output", "definition": "An AI response formatted into fixed sections, tables, lists, or JSON rather than free-form paragraphs."},
                {"term": "JSON (Key-Value Format)", "definition": "A lightweight text format that pairs field names (keys) with their data (values) for spreadsheets and automations."},
            ],
            takeaways=[
                "Specify exact column names, section headings, or JSON keys when outputs feed into sheets or workflows.",
                "Adding per-cell or per-section length limits keeps structured outputs clean and scannable.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "m11_u5_kc",
                    "type": "knowledge_check",
                    "question": 'In { "product": "Aloe Vera Face Gel", "cta": "Shop Now" }, what is "cta"?',
                    "options": [
                        "A programming loop",
                        "A key (label) paired with the value 'Shop Now'",
                        "An HTML stylesheet",
                    ],
                    "correctIndex": 1,
                    "explanation": "In JSON, each label before the colon is a key, and the text after the colon is its value.",
                }
            ]
        },
    },
    {
        "order_index": 6,
        "title": "Unit 6: Prompt Testing and Refinement",
        "unit_type": LearningUnit.UnitType.EXAMPLE,
        "content_blocks": _unit_blocks(
            intro=(
                "First-draft prompts rarely produce the best result. Prompt testing and refinement is the step-by-step "
                "process of diagnosing why an AI response missed the mark and fixing one issue at a time."
            ),
            objectives=[
                "Diagnose weak AI responses caused by missing context, ambiguous instructions, or conflicting constraints.",
                "Refine a prompt step by step instead of starting over from scratch.",
                "Compare original and improved responses against marketing goals and factual accuracy.",
            ],
            concepts=[
                {"type": "heading", "level": 3, "text": "Step-by-Step Prompt Iteration"},
                {
                    "type": "comparison_table",
                    "headers": ["Version", "Prompt", "Diagnosis / Fix"],
                    "rows": [
                        ["v1 (Weak)", '"Write an ad for our gel."', "Missing context, channel, audience, and character limits."],
                        ["v2 (Conflicting)", '"Write a detailed 500-word Google Search headline under 30 characters."', "Conflicting constraints: 500 words vs 30 characters."],
                        ["v3 (Refined)", '"Write 3 Google Search ad headlines (max 30 chars each) for GreenLeaf Naturals Aloe Vera Face Gel targeting adults seeking lightweight daily skincare."', "Clear channel, exact 30-char limit, brand context, and audience."],
                    ],
                },
                {
                    "type": "numbered",
                    "title": "4-Step Refinement Loop",
                    "items": [
                        "Check alignment: Did the AI answer the actual marketing goal?",
                        "Spot the root cause: Missing context, vague wording, or conflicting rules?",
                        "Edit the specific constraint or format instruction.",
                        "Re-run and compare v1 vs v2 side by side before approving.",
                    ],
                },
            ],
            scenario_title="Resolving Conflicting Google Ads Constraints",
            scenario_body=(
                "GreenLeaf Naturals initially asked for 'a detailed story in a 30-character headline.' By spotting the "
                "conflict and refining to '3 concise benefit headlines under 30 characters each', the output became valid for Search ads."
            ),
            ai_vs_human="Iterative testing sharpens the prompt; human judgement decides when the output is accurate and ready.",
            terminology=[
                {"term": "Conflicting Constraints", "definition": "Instructions inside the same prompt that contradict each other (e.g., 'detailed essay' and 'under 30 characters')."},
                {"term": "Prompt Iteration", "definition": "Systematically testing, diagnosing, and refining a prompt across versions to improve output quality."},
            ],
            takeaways=[
                "When an AI output fails, diagnose whether context, clarity, or conflicting constraints caused the issue.",
                "Compare before-and-after outputs to confirm your edit actually improved usefulness.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "m11_u6_sort",
                    "type": "sorting",
                    "title": "Order the Prompt Testing & Refinement Loop",
                    "items": [
                        "Edit the missing context or conflicting constraint",
                        "Run the initial prompt and inspect the AI output",
                        "Compare the new output against the original version",
                        "Diagnose why the output is vague or off-target",
                    ],
                    "correctOrder": [
                        "Run the initial prompt and inspect the AI output",
                        "Diagnose why the output is vague or off-target",
                        "Edit the missing context or conflicting constraint",
                        "Compare the new output against the original version",
                    ],
                }
            ]
        },
    },
    {
        "order_index": 7,
        "title": "Unit 7: Marketing Prompt Applications & Reusable Templates",
        "unit_type": LearningUnit.UnitType.AI_CONNECTION,
        "content_blocks": _unit_blocks(
            intro=(
                "Once you master the 5-component formula and refinement loop, you can turn winning prompts into reusable "
                "templates with [variables] across SEO, content, social media, paid ads, email, and analytics."
            ),
            objectives=[
                "Apply prompt engineering across SEO, content, social, ads, email, and analytics.",
                "Design reusable prompt templates using clear [variable] placeholders.",
                "Understand how reusable prompt templates become the instruction layer for AI agents.",
            ],
            concepts=[
                {"type": "heading", "level": 3, "text": "Channel Prompt Templates with [Variables]"},
                {
                    "type": "comparison_table",
                    "headers": ["Channel", "Reusable Template Pattern", "Key Constraint to Include"],
                    "rows": [
                        ["SEO", "Cluster [keywords] by search intent for [brand] in a 3-column table.", "Use only supplied keywords; no invented search volumes."],
                        ["Google / Meta Ads", "Write 5 headlines for [product] targeting [audience].", "Max 30 chars per Google Search headline; no unverified claims."],
                        ["Email", "Draft a welcome email for [brand] introducing [offer].", "Max 120 words; single clear CTA; plain language."],
                        ["Analytics", "Summarise [weekly_metrics] into Wins, Risks, and 2 Next Actions.", "Cite only numbers present in the supplied report."],
                    ],
                },
            ],
            scenario_title="GreenLeaf Naturals Reusable Prompt Library",
            scenario_body=(
                "By replacing 'Aloe Vera Face Gel' with [product_name] and 'adults seeking gentle skincare' with [target_audience], "
                "GreenLeaf Naturals can reuse one tested prompt template across future product launches and upcoming AI agent workflows."
            ),
            ai_vs_human="Templates standardise quality across a team; a human still fills in verified [variables] and approves final outputs.",
            terminology=[
                {"term": "Prompt Template", "definition": "A saved, tested prompt containing [variable] placeholders so it can be reused consistently."},
                {"term": "Variable Placeholder", "definition": "A bracketed slot like [product_name] or [audience] swapped out for each campaign."},
            ],
            takeaways=[
                "Turn every tested marketing prompt into a [variable] template for repeatability.",
                "Reusable structured prompts are the building blocks of AI Agents in Phase 3.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "m11_u7_kc",
                    "type": "knowledge_check",
                    "question": "Why do marketers use [variable] placeholders in prompt templates?",
                    "options": [
                        "To force the AI to write Python code",
                        "To reuse a tested prompt structure across different products, audiences, and campaigns",
                        "To bypass the need for human review",
                    ],
                    "correctIndex": 1,
                    "explanation": "Placeholders like [product_name] let teams reuse a proven 5-part prompt structure without rewriting it from scratch.",
                }
            ]
        },
    },
]

MODULE_11_ACTIVITIES = [
    {
        "order_index": 1,
        "activity_type": LearningActivity.ActivityType.MULTIPLE_CHOICE,
        "title": "Diagnose Weak vs Specific Prompts",
        "instructions": "Select the prompt that applies clear context, audience, and constraints for GreenLeaf Naturals.",
        "learning_objective": "Distinguish vague prompts from specific, constraint-guided prompts.",
        "input_config": {
            "allow_multiple": False,
            "options": [
                "Write about skincare products.",
                "Write a friendly 100-word product introduction for GreenLeaf Naturals Aloe Vera Face Gel for adults interested in skincare, using simple language and avoiding unsupported claims.",
                "Make the best skincare ad ever with lots of buzzwords.",
            ],
        },
        "evaluation_config": {
            "correct_indices": [1],
            "explanation": "Option 2 names the brand, product, audience, word limit, tone, and claim constraint.",
            "why_it_matters": "Specific instructions prevent generic, off-brand AI copy.",
        },
        "hints": ["Look for brand context, word count, tone, and claim boundaries."],
    },
    {
        "order_index": 2,
        "activity_type": LearningActivity.ActivityType.SHORT_ANSWER,
        "title": "Identify the Five Prompt Components",
        "instructions": (
            "Explain in your own words what each of the 5 prompt components (Role, Task, Context, Constraints, "
            "Output Format) contributes to a marketing prompt."
        ),
        "learning_objective": "Explain the purpose of Role, Task, Context, Constraints, and Output Format.",
        "input_config": {"placeholder": "Describe Role, Task, Context, Constraints, and Output Format..."},
        "validation_rules": {"min_length": 30, "max_length": 1500},
        "evaluation_config": {
            "key_concepts": ["role", "task", "context", "constraints", "format"],
            "model_guidance": (
                "A complete answer covers all five: Role (persona), Task (action), Context (brand/product/audience), "
                "Constraints (limits/tone/claims), and Output Format (layout/structure)."
            ),
            "why_it_matters": "Missing even one component leads to unpredictable or off-brand outputs.",
        },
        "hints": ["Make sure you mention all five components: Role, Task, Context, Constraints, and Output Format."],
    },
    {
        "order_index": 3,
        "activity_type": LearningActivity.ActivityType.CONTENT_CREATION,
        "title": "Write a Zero-Shot Marketing Prompt",
        "instructions": (
            "Write a zero-shot prompt (without examples) asking an AI to create an email subject line and short preview "
            "for GreenLeaf Naturals Aloe Vera Face Gel. Include Role, Task, Context, Constraints, and Output Format."
        ),
        "learning_objective": "Construct a structured zero-shot prompt for an email marketing task.",
        "input_config": {"placeholder": "Role: You are...\nTask: ...\nContext: ...\nConstraints: ...\nOutput Format: ..."},
        "validation_rules": {"min_length": 40, "max_length": 1500},
        "evaluation_config": {
            "rubric_keywords": ["role", "subject", "aloe", "greenleaf", "character", "tone", "format"],
            "model_guidance": (
                "Include a marketer role, clear email subject line task, GreenLeaf Naturals context, length/tone constraints, "
                "and an explicit output format."
            ),
            "why_it_matters": "Zero-shot prompts rely completely on clear instructions and constraints.",
        },
        "hints": ["Specify a character or word limit and request a clear output format."],
    },
    {
        "order_index": 4,
        "activity_type": LearningActivity.ActivityType.MULTIPLE_CHOICE,
        "title": "Few-Shot Prompting Analysis",
        "instructions": "Why do marketers include 2 example captions inside a few-shot prompt?",
        "learning_objective": "Understand how few-shot examples guide AI tone and structure.",
        "input_config": {
            "allow_multiple": False,
            "options": [
                "To teach the AI the exact sentence rhythm, tone, and CTA structure to mirror.",
                "Because AI tools cannot run without at least two examples.",
                "To hide the product name from the AI.",
            ],
        },
        "evaluation_config": {
            "correct_indices": [0],
            "explanation": "Few-shot examples demonstrate the exact pattern, tone, and structure for the AI to follow.",
            "why_it_matters": "Examples reduce style drift across multi-post social campaigns.",
        },
        "hints": ["Think about how examples show rather than just describe style."],
    },
    {
        "order_index": 5,
        "activity_type": LearningActivity.ActivityType.CONTENT_CREATION,
        "title": "Convert to a Structured Output Prompt",
        "instructions": (
            "Convert the unstructured request 'Give me SEO keywords and blog ideas for Aloe Vera Face Gel' into a "
            "structured output prompt requesting a table or JSON with specific columns/keys."
        ),
        "learning_objective": "Transform a free-form request into a predictable structured output prompt.",
        "input_config": {"placeholder": "Write your structured output prompt specifying table columns or JSON keys..."},
        "validation_rules": {"min_length": 35, "max_length": 1500},
        "evaluation_config": {
            "rubric_keywords": ["table", "json", "column", "key", "keyword", "intent", "aloe"],
            "model_guidance": (
                "Request a markdown table or JSON with explicit column names or keys (e.g., Keyword, Search Intent, Blog Title) "
                "and a row/word limit."
            ),
            "why_it_matters": "Predictable formats save time and prepare outputs for spreadsheets and automations.",
        },
        "hints": ["Name the exact table columns or JSON keys you want returned."],
    },
    {
        "order_index": 6,
        "activity_type": LearningActivity.ActivityType.SHORT_ANSWER,
        "title": "Refine a Conflicting Prompt",
        "instructions": (
            "Identify what is wrong with this prompt and write an improved version: "
            "'Write a detailed 400-word Google Search ad headline under 30 characters about skincare.'"
        ),
        "learning_objective": "Diagnose conflicting constraints and rewrite a clear, valid prompt.",
        "input_config": {"placeholder": "Explain the conflict and write your refined prompt..."},
        "validation_rules": {"min_length": 30, "max_length": 1500},
        "evaluation_config": {
            "key_concepts": ["conflict", "30", "character", "headline", "context"],
            "model_guidance": (
                "Identify the conflicting length constraint (400 words vs 30 characters) and missing brand context, then "
                "rewrite with a valid 30-character Google Search headline limit and GreenLeaf Naturals context."
            ),
            "why_it_matters": "Spotting conflicting constraints prevents unusable ad copy.",
        },
        "hints": ["Notice how 400 words contradicts 'under 30 characters'."],
    },
]


class Module11SeedService:
    @staticmethod
    @transaction.atomic
    def ensure_module11_seeded() -> Module:
        m11 = Module.objects.filter(number=11).first()
        if m11 is None:
            from apps.curriculum.services import CurriculumStructureService

            CurriculumStructureService.ensure_default_course()
            m11 = Module.objects.get(number=11)

        for u_data in MODULE_11_UNITS:
            LearningUnit.objects.update_or_create(
                module=m11,
                order_index=u_data["order_index"],
                defaults={
                    "title": u_data["title"],
                    "unit_type": u_data["unit_type"],
                    "content_blocks": u_data["content_blocks"],
                    "interactive_config": u_data["interactive_config"],
                },
            )
            Topic.objects.update_or_create(
                module=m11,
                order_index=u_data["order_index"],
                defaults={"title": u_data["title"]},
            )
            LearningObjective.objects.update_or_create(
                module=m11,
                order_index=u_data["order_index"],
                defaults={"description": f"Master {u_data['title']} for digital marketing workflows."},
            )

        for act in MODULE_11_ACTIVITIES:
            LearningActivity.objects.update_or_create(
                module=m11,
                order_index=act["order_index"],
                defaults={
                    "activity_type": act["activity_type"],
                    "title": act["title"],
                    "instructions": act["instructions"],
                    "learning_objective": act["learning_objective"],
                    "input_config": act["input_config"],
                    "validation_rules": act.get("validation_rules", {}),
                    "evaluation_config": act["evaluation_config"],
                    "hints": act.get("hints", []),
                },
            )

        assessment, _ = Assessment.objects.get_or_create(
            module=m11,
            defaults={
                "title": "Module 11 Mastery Assessment: Prompt Engineering for Marketing",
                "assessment_type": Assessment.AssessmentType.MODULE_ASSESSMENT,
                "passing_score": 70,
                "max_score": 100,
            },
        )
        if assessment.questions.count() != 7:
            assessment.questions.all().delete()
            questions = [
                (
                    "Scenario: GreenLeaf Naturals typed 'Write about skincare' and got a 400-word generic essay. Why did adding product, audience, and length fix the output?",
                    [
                        "It forces the AI to run slower",
                        "Specific context and constraints remove guesswork so outputs match the product, audience, and tone",
                        "It eliminates the need for human review",
                    ],
                    [1],
                    14,
                ),
                (
                    "Which list contains all five components of an effective marketing prompt?",
                    [
                        "Theme, Font, Colour, Budget, Clicks",
                        "Role, Task, Context, Constraints, Output Format",
                        "Trigger, Webhook, Sheet, Email, CRM",
                    ],
                    [1],
                    14,
                ),
                (
                    "When is zero-shot prompting most appropriate in digital marketing?",
                    [
                        "Only when writing Python code",
                        "For fast first drafts, summaries, and ideation using clear instructions without examples",
                        "Never, because AI ignores prompts without examples",
                    ],
                    [1],
                    14,
                ),
                (
                    "Scenario: You paste two approved GreenLeaf Naturals Instagram captions so the AI writes a third in the same rhythm. Which method is this and why does it work?",
                    [
                        "Zero-shot prompting, because no examples are used",
                        "Few-shot prompting, because examples demonstrate exact tone, sentence count, and CTA structure",
                        "Structured JSON prompting, because captions use curly braces",
                    ],
                    [1],
                    14,
                ),
                (
                    "Why do marketers request structured outputs such as markdown tables or JSON key-value pairs?",
                    [
                        "To make outputs unpredictable and creative",
                        "To get consistent, organised layouts ready for spreadsheets and workflows",
                        "To avoid specifying any constraints",
                    ],
                    [1],
                    14,
                ),
                (
                    "Scenario: A prompt asks for 'a detailed 500-word Google Search headline under 30 characters.' What is the root cause of the weak output?",
                    [
                        "It uses too many few-shot examples",
                        "It contains conflicting length constraints (500 words vs 30 characters) that must be refined",
                        "It includes a Role component",
                    ],
                    [1],
                    15,
                ),
                (
                    "Why do marketers build reusable [variable] prompt templates and still perform Responsible AI review?",
                    [
                        "To replace human accountability completely",
                        "Templates standardise quality across campaigns while humans verify facts, claims, and privacy before publishing",
                        "Because templates automatically connect to live ad accounts",
                    ],
                    [1],
                    15,
                ),
            ]
            for idx, (q_text, opts, correct, marks) in enumerate(questions, start=1):
                AssessmentQuestion.objects.create(
                    assessment=assessment,
                    order_index=idx,
                    question_type=AssessmentQuestion.QuestionType.SINGLE_CHOICE,
                    question_text=q_text,
                    options_json=opts,
                    correct_indices_json=correct,
                    marks=marks,
                )

        return m11
