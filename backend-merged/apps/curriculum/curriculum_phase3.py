"""Phase 3 curriculum data: AI Agent Development & Automation (Modules 12-14).

Standalone data module for the parent seed integration. It deliberately does
not touch the database or the existing seed command, so parallel phase files
can be merged by one integrator.

Structure mirrors apps.curriculum.models:
    Phase(number, title)
    Module(number, phase, title, boss_pass_score)
    Topic(module, order, title)
    Lesson(topic, title, body, is_draft)
    Activity(topic, title, instructions, xp)
    Question(module, text, choices, correct_index)
    Assignment(module, title, instructions)

All lesson/activity content is DRAFT and needs trainer verification before
student use. Practice is simulated: no live ad accounts, budgets, customer
data, API keys, or external sends.
"""

PHASE = (3, "AI Agent Development & Automation")


def _topic(order, title, tool, objective, steps, check):
    """Build one chapter/topic with a draft lesson and a practical activity."""
    return {
        "order": order,
        "title": title,
        "tool": tool,
        "lesson": {
            "title": f"{title} — practical lesson",
            "body": (
                f"DRAFT — trainer verification required. Objective: {objective} "
                f"Work in the simulated {tool} workspace on the practice brand; "
                "simulated data only, no live accounts, keys, budgets, or customer data. "
                f"Steps: {steps} "
                f"Check your work: {check}"
            ),
            "is_draft": True,
        },
        "activity": {
            "title": f"{title} — hands-on activity",
            "instructions": (
                f"In {tool}: {steps} Save the result to the practice-brand workspace "
                f"and note how you verified it: {check}"
            ),
            "xp": 10,
        },
    }


def _question(text, choices, correct_index):
    return {"text": text, "choices": choices, "correct_index": correct_index}


MODULES = [
    {
        "number": 12,
        "phase": 3,
        "title": "AI Agent Development",
        "boss_pass_score": 70,
        "topics": [
            _topic(1, "AI agent creation", "Agent Builder",
                   "create a marketing agent with one clear job, inputs, and output.",
                   "name the agent, pick its single job (for example lead qualification), "
                   "define the input it receives and the output it must return, then save the draft.",
                   "the agent has one job, a defined input, and a defined output — not 'do everything'."),
            _topic(2, "Agent instruction configuration", "Agent Builder",
                   "write instructions with role, goal, constraints, and output format.",
                   "set role, goal, tone, must-do and must-not-do rules, and the exact output format; "
                   "add one good example and one bad example.",
                   "a second student could predict the output format from the instructions alone."),
            _topic(3, "LLM integration", "Model Configuration",
                   "choose model settings for cost, speed, and reliability.",
                   "pick a simulated model, set temperature low for factual tasks, cap max tokens, "
                   "and set a fallback model and retry limit.",
                   "settings show a cost cap and a fallback; temperature matches the task type."),
            _topic(4, "Knowledge integration", "Agent Builder",
                   "ground the agent in approved practice-brand knowledge only.",
                   "attach the practice-brand FAQ, price list, and policy notes as knowledge sources; "
                   "mark which source wins when sources disagree.",
                   "answers cite the attached knowledge; unknown questions are escalated, not invented."),
            _topic(5, "Tool and API connections", "API Tester",
                   "connect tools with least-privilege permissions.",
                   "connect one read tool and one write tool in the simulator, set scopes per tool, "
                   "and test each call with a sample payload.",
                   "each tool has only the scope it needs and a tested sample request/response."),
            _topic(6, "Trigger configuration", "Workflow Builder",
                   "start the agent from a clear, testable trigger.",
                   "choose a trigger (new lead, schedule, or manual), map the trigger fields into the "
                   "agent input, and add a duplicate-trigger guard.",
                   "the same trigger fired twice does not create two agent runs."),
            _topic(7, "Conditional decision-making", "Workflow Builder",
                   "route work with explicit if/else rules before using the model.",
                   "add conditions for score bands and missing data, route each branch to an action, "
                   "and set a safe default branch.",
                   "every input lands in exactly one branch, including missing or invalid data."),
            _topic(8, "Human approval", "Agent Security",
                   "require human approval before any external or costly action.",
                   "mark send/spend/delete actions as approval-required, set who approves, "
                   "and write the approval summary the human will see.",
                   "no external action runs without an approved, readable summary."),
            _topic(9, "Agent testing", "Agent Monitor",
                   "test the agent against fixed cases before calling it done.",
                   "run at least five cases — normal, missing data, angry customer, out-of-scope, "
                   "and duplicate — and record pass/fail with the trace.",
                   "all five cases have a recorded result and failures have a fix or an escalation path."),
        ],
        "questions": [
            _question("What makes an agent instruction reliable?",
                      ["Role, goal, constraints, and output format",
                       "A long paragraph with no format",
                       "Asking the model to decide everything"], 0),
            _question("A factual FAQ agent should usually use…",
                      ["High temperature for creativity",
                       "Low temperature with approved knowledge",
                       "No knowledge source"], 1),
            _question("Before an agent sends a message to a customer, it should…",
                      ["Send immediately to save time",
                       "Hide the message from the team",
                       "Wait for human approval of a clear summary"], 2),
            _question("Least-privilege tool access means…",
                      ["Every tool can read and write everything",
                       "Each tool gets only the scope its job needs",
                       "Tools share one admin key"], 1),
            _question("A good agent test set includes…",
                      ["Only one perfect example",
                       "Normal, missing-data, out-of-scope, and duplicate cases",
                       "No recorded results"], 1),
            _question("When attached knowledge does not answer a question, the agent should…",
                      ["Invent a confident answer",
                       "Escalate instead of inventing",
                       "Copy a competitor's answer"], 1),
        ],
        "assignment": {
            "title": "Build and test one marketing agent",
            "instructions": (
                "DRAFT assignment. Build one simulated marketing agent for the practice brand: "
                "instructions, model settings, knowledge source, one tool connection, a trigger, "
                "one conditional branch, human approval for external actions, and five recorded "
                "test cases. Submit the agent summary and test results; no live keys or customer data."
            ),
        },
    },
    {
        "number": 13,
        "phase": 3,
        "title": "Marketing Workflow Automation",
        "boss_pass_score": 70,
        "topics": [
            _topic(1, "Lead collection automation", "Workflow Builder",
                   "capture every practice lead into one tracked flow.",
                   "connect the simulated lead form to the workflow, map name/phone/email/course fields, "
                   "and stamp source and time on each lead.",
                   "a test lead appears once, with source and timestamp, in the workflow log."),
            _topic(2, "Google Forms integration", "Workflow Builder",
                   "use a form as a clean, validated trigger.",
                   "build the simulated form with required fields and validation, connect its submit "
                   "event as the trigger, and test an invalid submission.",
                   "invalid submissions are rejected with a clear field error, not silently dropped."),
            _topic(3, "Google Sheets integration", "Workflow Builder",
                   "store leads in a structured sheet the team can audit.",
                   "append each lead as one row with fixed columns, add a status column, "
                   "and protect the header row in the simulation.",
                   "columns never shift between rows and every lead has a status."),
            _topic(4, "AI-based lead classification", "CRM Agent",
                   "classify leads hot/warm/cold with explainable reasons.",
                   "score on course interest, budget signal, and recency; store the score band "
                   "and the top two reasons with each lead.",
                   "every classification shows its reasons; no score is a black box."),
            _topic(5, "Personalised email generation", "Workflow Builder",
                   "draft a personalised email a human can approve.",
                   "generate a draft using name, course, and one stated need; keep claims to the "
                   "approved fact sheet and add an unsubscribe line.",
                   "the draft is personal, factual, and approval-ready — never auto-sent."),
            _topic(6, "Conditional workflow configuration", "Workflow Builder",
                   "route hot, warm, and cold leads to different next steps.",
                   "hot leads go to immediate follow-up, warm to a nurture sequence, cold to a "
                   "monthly digest; add a missing-data branch.",
                   "each band has a different, named next step and owner."),
            _topic(7, "Email notifications", "Workflow Builder",
                   "notify the right person without spamming the team.",
                   "send the simulated owner notification only for hot leads, batch warm-lead "
                   "summaries daily, and include the lead link and score reasons.",
                   "notifications are few, actionable, and contain score reasons."),
            _topic(8, "Error handling", "Agent Monitor",
                   "fail safely and visibly when a step breaks.",
                   "add retry with backoff for temporary errors, a dead-letter list for permanent "
                   "errors, and an alert when retries are exhausted.",
                   "a forced failure is retried, then parked with an alert — never lost silently."),
            _topic(9, "Workflow testing", "Workflow Builder",
                   "prove the workflow end to end before calling it live.",
                   "run test leads for hot, warm, cold, duplicate, and invalid cases; check sheet "
                   "rows, classifications, drafts, and notifications for each.",
                   "all five cases produce the expected row, band, draft, and notification."),
        ],
        "questions": [
            _question("A lead workflow should stamp each lead with…",
                      ["Only the lead's name",
                       "Source and timestamp",
                       "The agent's API key"], 1),
            _question("AI lead classification is trustworthy when it shows…",
                      ["Just a number",
                       "The score band and its top reasons",
                       "A competitor's data"], 1),
            _question("A personalised email draft should be…",
                      ["Auto-sent immediately",
                       "Factual, approval-ready, with an unsubscribe line",
                       "Filled with unverified claims"], 1),
            _question("When a workflow step keeps failing, the safe behaviour is…",
                      ["Delete the lead",
                       "Retry forever in silence",
                       "Retry with backoff, then park it and alert a human"], 2),
            _question("Hot, warm, and cold leads should…",
                      ["All get the same message",
                       "Follow different next steps with named owners",
                       "Be ignored until month-end"], 1),
            _question("End-to-end workflow testing must include…",
                      ["Only a perfect hot lead",
                       "Hot, warm, cold, duplicate, and invalid cases",
                       "Real customer data"], 1),
        ],
        "assignment": {
            "title": "Automate lead collection to follow-up",
            "instructions": (
                "DRAFT assignment. Build the simulated flow: form → sheet → AI classification with "
                "reasons → conditional routing → personalised email draft for approval → owner "
                "notification, with error handling. Submit the workflow diagram, five test-case "
                "results, and one approved email draft."
            ),
        },
    },
    {
        "number": 14,
        "phase": 3,
        "title": "AI Analytics, CRM & Responsible Automation",
        "boss_pass_score": 70,
        "topics": [
            # Part A — AI Analytics Agent
            _topic(1, "Part A: AI Analytics Agent — Marketing data integration", "AI Analytics",
                   "bring channel data into one comparable view.",
                   "connect simulated Ads, GA4, email, and WhatsApp data with common date and "
                   "campaign naming, then check totals against each source.",
                   "channel totals reconcile; mismatches are listed, not hidden."),
            _topic(2, "Part A: AI Analytics Agent — KPI monitoring", "AI Analytics",
                   "watch the few KPIs that decide spend.",
                   "set targets for CTR, CPC, conversion rate, CPA, and ROAS; show each KPI "
                   "against target with the period labelled.",
                   "every KPI shows value, target, and period — no naked numbers."),
            _topic(3, "Part A: AI Analytics Agent — Weekly report generation", "AI Analytics",
                   "generate a report a manager can act on in two minutes.",
                   "produce the simulated weekly report: headline result, three wins, three "
                   "problems, and next week's actions with owners.",
                   "the report leads with the decision, not a data dump."),
            _topic(4, "Part A: AI Analytics Agent — Performance anomaly detection", "AI Analytics",
                   "spot real anomalies without crying wolf.",
                   "flag CPA or CTR moves beyond a set threshold, compare with the same weekday "
                   "last week, and label likely cause versus coincidence.",
                   "each alert shows size, comparison period, and a checked likely cause."),
            _topic(5, "Part A: AI Analytics Agent — AI recommendations", "AI Analytics",
                   "turn analysis into ranked, testable recommendations.",
                   "rank recommendations by expected impact and effort, attach the evidence, "
                   "and convert the top one into an A/B test plan.",
                   "every recommendation has evidence and a way to prove it worked."),
            # Part B — AI CRM Agent
            _topic(6, "Part B: AI CRM Agent — CRM environment setup", "CRM Agent",
                   "set up pipeline stages that match the real sales process.",
                   "create stages New → Contacted → Qualified → Demo → Won/Lost, set required "
                   "fields per stage, and assign stage owners.",
                   "a lead cannot skip a stage without its required fields."),
            _topic(7, "Part B: AI CRM Agent — Lead import", "CRM Agent",
                   "import leads cleanly without duplicates.",
                   "import the simulated lead file, map columns, normalise phone numbers, "
                   "and merge duplicate records keeping the newest activity.",
                   "import report shows added, merged, and rejected counts with reasons."),
            _topic(8, "Part B: AI CRM Agent — Lead scoring", "CRM Agent",
                   "score leads on fit and intent, separately.",
                   "build fit points (course, city, budget) and intent points (page visits, "
                   "replies, demo booked), then review the top ten by hand.",
                   "fit and intent are visible separately; top leads make sense on inspection."),
            _topic(9, "Part B: AI CRM Agent — AI-based lead qualification", "CRM Agent",
                   "qualify with questions, not guesses.",
                   "have the agent ask budget, timeline, and goal questions, record answers on "
                   "the lead, and route qualified leads to a human.",
                   "qualification status is backed by recorded answers."),
            _topic(10, "Part B: AI CRM Agent — Personalised follow-ups", "CRM Agent",
                   "follow up on time, personally, with approval.",
                   "draft follow-ups from the lead's last activity, schedule by score band, "
                   "and queue every message for human approval.",
                   "no follow-up sends without approval; timing matches the score band."),
            _topic(11, "Part B: AI CRM Agent — Customer journey tracking", "CRM Agent",
                   "see the full journey from first click to enrolment.",
                   "join simulated ad click, landing visit, lead, demo, and enrolment events "
                   "on one timeline per customer.",
                   "one timeline explains how the customer arrived and what happened next."),
            # Part C — Security & Responsible Automation
            _topic(12, "Part C: Security & Responsible Automation — API key security", "Agent Security",
                   "keep keys out of code, chat, and screenshots.",
                   "store simulated keys in the secret store, scope each key to one service, "
                   "set a rotation date, and practise revoking a leaked key.",
                   "no key appears in code or logs; revocation is tested, not assumed."),
            _topic(13, "Part C: Security & Responsible Automation — Tool permissions", "Agent Security",
                   "grant the minimum permission for each tool and agent.",
                   "review every tool grant, remove unused write access, and separate read-only "
                   "reporting agents from action-taking agents.",
                   "a permission list exists and every write grant has a named reason."),
            _topic(14, "Part C: Security & Responsible Automation — Human approval", "Agent Security",
                   "keep humans in control of external and costly actions.",
                   "set approval thresholds for sends and spend, name approvers and backups, "
                   "and log every approval decision.",
                   "approvals are logged with who, what, and when; no silent auto-approval."),
            _topic(15, "Part C: Security & Responsible Automation — AI output validation", "Agent Security",
                   "validate AI output before it reaches a customer or a report.",
                   "check drafts against the approved fact sheet, block invented fees or results, "
                   "and require a source for every number.",
                   "unverified numbers are blocked, not published."),
            _topic(16, "Part C: Security & Responsible Automation — Workflow monitoring", "Agent Monitor",
                   "know a workflow is healthy before a customer complains.",
                   "dashboard run success rate, duration, and queue depth; alert on failure "
                   "rate or a stalled queue.",
                   "health is visible at a glance and alerts fire on the simulated failure."),
            _topic(17, "Part C: Security & Responsible Automation — Error alerts", "Agent Monitor",
                   "alert the right person with enough context to act.",
                   "route alerts by severity, include workflow, step, error, and affected leads, "
                   "and deduplicate repeated alerts.",
                   "one clear alert per incident, with the affected records named."),
            _topic(18, "Part C: Security & Responsible Automation — Emergency stop configuration", "Agent Security",
                   "stop automation fast when something goes wrong.",
                   "configure a kill switch per workflow and one global stop, test both in the "
                   "simulator, and write the restart checklist.",
                   "the stop works in the test and restart needs a named human check."),
        ],
        "questions": [
            _question("Part A: A KPI is only useful when shown with…",
                      ["A bright colour",
                       "Its target and period",
                       "Last year's logo"], 1),
            _question("Part A: An anomaly alert should include…",
                      ["Size, comparison period, and checked likely cause",
                       "Only the word 'alert'",
                       "A guess presented as fact"], 0),
            _question("Part B: Lead scoring should keep…",
                      ["Fit and intent mixed into one hidden number",
                       "Fit and intent visible separately",
                       "Only the lead's name"], 1),
            _question("Part B: Duplicate leads on import should be…",
                      ["Kept as separate records",
                       "Merged, keeping the newest activity",
                       "Deleted without a report"], 1),
            _question("Part C: API keys belong…",
                      ["In code and screenshots",
                       "In chat messages",
                       "In a secret store, scoped and rotatable"], 2),
            _question("Part C: An emergency stop must be…",
                      ["Configured and tested, with a restart checklist",
                       "Kept secret from the team",
                       "Removed to save time"], 0),
        ],
        "assignment": {
            "title": "Analytics + CRM agent with responsible-automation controls",
            "instructions": (
                "DRAFT assignment. Part A: weekly analytics report with KPI targets, one anomaly "
                "explained, and one ranked recommendation. Part B: CRM pipeline with imported, "
                "deduplicated, scored leads and approval-queued follow-ups. Part C: permission list, "
                "approval log, output-validation check, monitoring/alert setup, and a tested "
                "emergency stop. Simulated data only."
            ),
        },
    },
]


def phase3_summary():
    """Counts for integrator/status reporting (seeded vs playable stays separate)."""
    return {
        "phase": PHASE,
        "modules": [
            {
                "number": m["number"],
                "title": m["title"],
                "topics": len(m["topics"]),
                "questions": len(m["questions"]),
            }
            for m in MODULES
        ],
        "total_topics": sum(len(m["topics"]) for m in MODULES),
    }
