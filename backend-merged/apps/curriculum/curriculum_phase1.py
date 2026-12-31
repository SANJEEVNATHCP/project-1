"""Phase 1 curriculum data (Modules 1-9).

Source: user-provided module/chapter list, reproduced exactly for module
titles and chapter (topic) titles. Lesson/activity/question/assignment text
is DRAFT placeholder teaching content - trainer verification required
before student use. All practice is simulated; no real ad accounts,
budgets, or customer data.
"""

PHASE1 = {"number": 1, "title": "Digital Marketing Execution"}

# (module number, exact module title, exact chapter titles in order)
_RAW = [
    (1, "Brand Setup & Market Research", [
        "Practice business registration.",
        "Competitor research.",
        "Customer research.",
        "Buyer persona creation.",
        "Marketing objectives and KPI configuration.",
    ]),
    (2, "Website & Landing Page Development", [
        "Website creation.",
        "Website page development.",
        "Landing page creation.",
        "CTA configuration.",
        "Lead form integration.",
        "Mobile responsiveness.",
        "Website speed testing.",
    ]),
    (3, "Search Engine Optimization (SEO)", [
        "Keyword research.",
        "Competitor keyword analysis.",
        "On-page SEO implementation.",
        "Technical SEO auditing.",
        "Google Search Console.",
        "AEO and GEO content optimisation.",
    ]),
    (4, "Content Creation & Marketing", [
        "AI content generation.",
        "Blog creation.",
        "Social media poster creation.",
        "Video script generation.",
        "Infographic creation.",
        "E-book and lead magnet creation.",
        "Content calendar management.",
    ]),
    (5, "Social Media Marketing", [
        "Business account setup simulation.",
        "Social media post creation.",
        "Reels and stories creation.",
        "Caption and hashtag generation.",
        "Content scheduling.",
        "Comment management.",
        "Engagement analytics.",
    ]),
    (6, "Google Ads & Paid Search", [
        "Google Ads campaign creation.",
        "Campaign and ad group configuration.",
        "Keyword selection.",
        "Negative keyword configuration.",
        "Responsive search ad creation.",
        "Budget configuration.",
        "Campaign performance simulation.",
    ]),
    (7, "Meta Ads & Social Media Advertising", [
        "Meta campaign creation.",
        "Audience targeting.",
        "Interest-based audience simulation.",
        "Lookalike audience simulation.",
        "Retargeting.",
        "Advertisement creative development.",
        "A/B testing.",
        "Campaign performance analysis.",
    ]),
    (8, "Email, WhatsApp & Lead Marketing", [
        "Lead form creation.",
        "Email template creation.",
        "Email campaign configuration.",
        "Customer segmentation.",
        "Automated email sequences.",
        "WhatsApp message configuration.",
        "Follow-up automation.",
    ]),
    (9, "Marketing Analytics & Reporting", [
        "GA4 data analysis.",
        "Traffic source analysis.",
        "Landing page analysis.",
        "UTM link creation.",
        "CTR, CPC and conversion calculations.",
        "ROAS and ROI calculations.",
        "Dashboard creation.",
        "Marketing report generation.",
    ]),
]

# Draft boss questions per module: (text, choices, correct_index)
_QUESTIONS = {
    1: [
        ("What should a buyer persona be based on?",
         ["Customer research evidence", "Guesses about everyone", "Competitor logos"], 0),
        ("A good marketing KPI is…",
         ["Measurable and tied to an objective", "Any number that looks big", "Only follower count"], 0),
    ],
    2: [
        ("The main job of a landing page CTA is to…",
         ["Guide the visitor to one clear action", "Show every link at once", "Hide the lead form"], 0),
        ("Why test mobile responsiveness and speed?",
         ["Most visitors arrive on phones and leave slow pages", "Only designers care", "It changes the logo"], 0),
    ],
    3: [
        ("Keyword research should start from…",
         ["What customers actually search for", "Random trending words", "Competitor brand names only"], 0),
        ("Google Search Console is mainly used to…",
         ["Monitor search performance and indexing issues", "Run paid ads", "Send email campaigns"], 0),
    ],
    4: [
        ("AI-generated content should be…",
         ["Reviewed and fact-checked before publishing", "Published without reading", "Copied from competitors"], 0),
        ("A lead magnet works when it…",
         ["Solves a specific audience problem in exchange for contact details", "Is as long as possible", "Has no CTA"], 0),
    ],
    5: [
        ("Engagement analytics helps you decide…",
         ["Which content to repeat, fix, or stop", "Only posting time by guess", "Nothing measurable"], 0),
        ("Good comment management means…",
         ["Replying helpfully and handling negative comments professionally", "Deleting every question", "Ignoring all comments"], 0),
    ],
    6: [
        ("Negative keywords are used to…",
         ["Stop ads showing for irrelevant searches", "Increase budget automatically", "Hide the ad copy"], 0),
        ("A responsive search ad needs…",
         ["Multiple headlines and descriptions Google can combine", "One headline only", "No final URL"], 0),
    ],
    7: [
        ("A lookalike audience is built from…",
         ["People similar to an existing customer/source audience", "Random users worldwide", "Only page followers' friends"], 0),
        ("In A/B testing you should change…",
         ["One main variable at a time", "Everything at once", "Nothing, just relaunch"], 0),
    ],
    8: [
        ("Customer segmentation improves campaigns because…",
         ["Messages match each group's needs", "Everyone gets the same blast", "Lists get bigger"], 0),
        ("WhatsApp/email follow-up automation must respect…",
         ["Opt-in consent and easy opt-out", "Sending at any hour daily", "Bought contact lists"], 0),
    ],
    9: [
        ("UTM parameters are used to…",
         ["Track where campaign traffic comes from in analytics", "Speed up the website", "Hide traffic sources"], 0),
        ("ROAS measures…",
         ["Revenue earned per rupee of ad spend", "Only clicks", "Page load time"], 0),
    ],
}


def _topic(order, chapter, module_title):
    name = chapter.rstrip(".")
    return {
        "order": order,
        "title": chapter,
        "lesson": {
            "title": f"{name} — lesson",
            "body": (
                f"DRAFT: Learn {name.lower()} for the practice business in "
                f"{module_title}. Study the concept, watch the workflow in the "
                "simulator, then complete the practice activity. Simulated "
                "data only; trainer verification required before student use."
            ),
            "is_draft": True,
        },
        "activity": {
            "title": f"{name} — practice activity",
            "instructions": (
                f"DRAFT: Complete the simulated task: {chapter} "
                "Save your work to the practice brand workspace and check "
                "the result against the task checklist."
            ),
            "xp": 10,
        },
    }


PHASE1_MODULES = [
    {
        "number": number,
        "phase": PHASE1["number"],
        "title": title,
        "boss_pass_score": 70,
        "topics": [_topic(i, chapter, title) for i, chapter in enumerate(chapters, 1)],
        "questions": [
            {"text": f"DRAFT: {text}", "choices": choices, "correct_index": correct}
            for text, choices, correct in _QUESTIONS[number]
        ],
        "assignment": {
            "title": f"{title} — module deliverable",
            "instructions": (
                f"DRAFT: Submit the completed {title} work for the practice "
                "business, covering every chapter in this module, with "
                "screenshots/exports from the simulator and a short note on "
                "what you would improve. Trainer verification required."
            ),
        },
    }
    for number, title, chapters in _RAW
]
