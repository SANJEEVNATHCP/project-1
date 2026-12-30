"""MailLab student missions (10 sequential email/WhatsApp jobs, 870 XP).

Definitions are plain serialisable data for the assignments inbox / brief /
live checklist; grading stays on the backend — deterministic criteria
checked from the submitted workspace plus engine simulation. A correct
guided solution passes every task; blasting a bought, unauthenticated list
with no unsubscribe fails with critical failures. Course mapping: M08
student task steps -> T1/T2/T3/T6/T8/T10; T4 A/B, T5 deliverability,
T7 cart flow, T9 win-back/hygiene are the tool skills the PDF omits.
Simulated educational data only; fictional clothing brand.
"""
import copy

from .maillab import (LABEL, critical_failures, empty_workspace,
                      guided_workspace, simulate, simulate_campaign,
                      simulate_flow, simulate_whatsapp, subject_quality)

XP_SEQUENCE = [50, 60, 70, 70, 90, 90, 100, 90, 100, 150]  # total 870
PASS_SCORE = 70
CAPSTONE_PASS_SCORE = 85


def _c(key, label, target, section, hint, weight, critical=False):
    return {"key": key, "label": label, "target": target,
            "section": section, "hint": hint, "weight": weight,
            "critical": critical}


def _flow(fid, name, trigger, subjects, condition=False, exit_purchase=True,
          waits=(0, 2, 5)):
    steps = []
    for i, subject in enumerate(subjects):
        if i > 0:
            steps.append({"type": "wait", "days": waits[min(i, len(waits) - 1)]})
        if condition and i == len(subjects) - 1:
            steps.append({"type": "condition",
                          "condition": "has not purchased"})
        steps.append({"type": "email", "subject": subject,
                      "preheader": "From Kavya Clothing, Coimbatore"})
    return {"id": fid, "name": name, "trigger": trigger, "steps": steps,
            "exit_on_purchase": exit_purchase}


def _authenticated(ws):
    ws["deliverability"] = {"custom_domain": True, "spf": True,
                            "dkim": True, "dmarc": True,
                            "dmarc_policy": "quarantine"}
    return ws


def _starter(task_id):
    """Guided starter per task — later tasks assume earlier work done."""
    ws = guided_workspace()
    if task_id == 1:
        ws = empty_workspace("guided")
        ws["form"] = {"lead_magnet": "", "fields": ["email", "phone",
                      "address", "date_of_birth"], "double_opt_in": False,
                      "consent_text": "",
                      "consent_checkbox_preticked": True}
        return ws
    if task_id == 2:
        ws["segments"] = []
        ws["campaign"]["segment_id"] = "all"
        return ws
    if task_id == 3:
        ws["campaign"].update({"subject": "SALE!!! BUY NOW!!!",
                               "preheader": "", "blocks": [],
                               "unsubscribe_footer": False,
                               "test_sent": False})
        return ws
    if task_id == 4:
        ws["campaign"]["ab_test"] = {"enabled": False, "type": "subject",
                                     "split_pct": 20,
                                     "winner_rule": "open_rate"}
        ws["campaign"]["subject_b"] = ""
        return _authenticated(ws)
    if task_id == 5:
        return ws  # deliverability all off, segment 850 — must fix auth
    if task_id in (6, 7):
        return _authenticated(ws)
    if task_id == 8:
        ws = _authenticated(ws)
        ws["whatsapp"] = {"template_name": "", "category": "marketing",
                          "body": "", "segment_id": "all",
                          "opt_in_confirmed": False,
                          "approval_requested": False, "greeting": "",
                          "away_message": "", "quick_replies": []}
        return ws
    if task_id == 9:
        ws = _authenticated(ws)
        ws["audience"] = {"imported_bought_list": False,
                          "hygiene_cleaned": False, "sunset_inactive": False,
                          "suppression_respected": True}
        ws["campaign"]["segment_id"] = "inactive_90d"
        ws["campaign"]["frequency_per_week"] = 7
        return ws
    if task_id == 10:
        return empty_workspace("independent")
    return ws


TASKS = [
    {"id": 1, "xp": 50, "title": "Build the list right",
     "client": "Kavya (brand owner)",
     "brief": "We need new leads without breaking the law. Create a lead-"
              "magnet signup form with double opt-in and honest consent. "
              "No pre-ticked boxes, no bought lists — DPDP rules.",
     "section": "forms", "starter": _starter(1),
     "criteria": [
         _c("lead_magnet", "Lead magnet offer written",
            "Non-empty offer", "forms",
            "Offer something useful: free style guide, first-order code.",
            20),
         _c("double_opt_in", "Double opt-in ON", "ON", "forms",
            "Confirmation email = proof of consent.", 25, True),
         _c("consent_text", "Clear consent text", "Written", "forms",
            "Say what they will receive and that they can unsubscribe.",
            20),
         _c("not_preticked", "Consent checkbox NOT pre-ticked",
            "Unticked", "forms", "DPDP: clear affirmative action.", 20,
            True),
         _c("few_fields", "Form asks only essentials (≤3 fields)",
            "≤3 fields", "forms", "Email + first name is enough.", 15)]},
    {"id": 2, "xp": 60, "title": "Segment the audience",
     "client": "Kavya (brand owner)",
     "brief": "Stop blasting everyone. Build at least 3 rule segments "
              "(city, purchase history, engagement…) and point the "
              "campaign at one relevant segment, not the entire list.",
     "section": "audience", "starter": _starter(2),
     "criteria": [
         _c("three_segments", "At least 3 segments built", "≥3",
            "audience", "Try Coimbatore local, festive buyers, engaged.",
            35),
         _c("rules", "Segments use real rules (conditions)",
            "≥1 condition each", "audience",
            "City / purchase / engagement / source conditions.", 25),
         _c("not_blast_all", "Campaign targets a segment, not blast-all",
            "Segment selected", "campaign",
            "Relevance beats list size.", 25, True),
         _c("segment_size", "Target segment is a sane size (100–3,000)",
            "100–3,000", "campaign", "Too small = no data, all = blast.",
            15)]},
    {"id": 3, "xp": 70, "title": "First campaign that earns clicks",
     "client": "Kavya (brand owner)",
     "brief": "Send the festive campaign properly: strong subject + "
              "preheader, one clear CTA, personalization, unsubscribe "
              "footer, test email first. Judge success by clicks.",
     "section": "campaign", "starter": _starter(3),
     "criteria": [
         _c("subject_quality", "Subject quality score ≥70", "≥70/100",
            "campaign", "30–50 chars, benefit, {{first_name}}, no spam "
            "words.", 25),
         _c("one_cta", "Exactly one CTA button", "1 button", "builder",
            "One email, one job, one button.", 20),
         _c("unsubscribe", "Unsubscribe footer present", "Present",
            "builder", "Legally required in every marketing email.", 20,
            True),
         _c("personalization", "Personalization merge tag used",
            "{{first_name}}", "builder", "Subject or body.", 15),
         _c("test_sent", "Test email sent before real send", "Sent",
            "campaign", "Check mobile rendering yourself first.", 10),
         _c("click_rate", "Simulated click rate ≥1.7%", "≥1.7%",
            "reports", "Benchmark campaigns click 1.7–2.6%.", 10)]},
    {"id": 4, "xp": 70, "title": "A/B test subject lines",
     "client": "Kavya (brand owner)",
     "brief": "Test two subject lines on a split of the segment, then "
              "send the winner to the rest. Winner rule must be click "
              "rate — open rate is Apple-MPP-inflated.",
     "section": "campaign", "starter": _starter(4),
     "criteria": [
         _c("ab_enabled", "A/B test enabled", "ON", "campaign",
            "Subject test, one variable only.", 20),
         _c("subject_b", "Variant B subject written + quality ≥60",
            "≥60/100", "campaign", "Make B genuinely different.", 25),
         _c("split_sane", "Test split 10–30% each", "10–30%",
            "campaign", "Enough data, most list gets the winner.", 15),
         _c("winner_clicks", "Winner judged by click rate",
            "click_rate", "campaign", "Never opens — Apple MPP.", 25,
            True),
         _c("winner_found", "Simulation finds a winner",
            "Winner A or B", "reports", "Run the simulation.", 15)]},
    {"id": 5, "xp": 90, "title": "Fix deliverability",
     "client": "Kavya (brand owner)",
     "brief": "Emails are landing in spam. Set up the custom sending "
              "domain with SPF, DKIM and DMARC, then prove inbox "
              "placement recovers above 88% with spam complaints "
              "under Gmail's 0.3% bulk limit.",
     "section": "deliverability", "starter": _starter(5),
     "criteria": [
         _c("spf", "SPF record verified", "Verified",
            "deliverability", "Who may send for your domain.", 20, True),
         _c("dkim", "DKIM signature verified", "Verified",
            "deliverability", "Cryptographic signature on every email.",
            25, True),
         _c("dmarc", "DMARC policy published", "Published",
            "deliverability", "Start p=none, move to quarantine/reject.",
            20),
         _c("custom_domain", "Custom sending domain used", "Set",
            "deliverability", "Not a free Gmail/Yahoo From address.", 15),
         _c("inbox", "Inbox placement ≥88%", "≥88%", "reports",
            "Authentication is the biggest deliverability lever.", 10),
         _c("spam_rate", "Spam complaint rate <0.3%", "<0.3%",
            "reports", "Gmail/Yahoo bulk sender rule.", 10)]},
    {"id": 6, "xp": 90, "title": "Welcome + 5-email drip flow",
     "client": "Kavya (brand owner)",
     "brief": "Course core (M08): build the nurture drip — signup "
              "trigger, at least 5 emails with waits between them, "
              "exit when they purchase. Flows earn 30–41% of email "
              "revenue from 2–5% of sends.",
     "section": "automations", "starter": _starter(6),
     "criteria": [
         _c("flow_exists", "Signup/lead-magnet flow exists",
            "Trigger set", "automations", "Welcome starts at signup.",
            20),
         _c("five_emails", "At least 5 email steps", "≥5 emails",
            "automations", "M08 drip: Day 0/2/5/8/12 pattern.", 30),
         _c("waits", "Wait steps between emails", "≥3 waits",
            "automations", "Never send the whole drip in one day.", 20),
         _c("exit_purchase", "Exit condition: stop after purchase",
            "Exit ON", "automations",
            "Don't pitch people who already bought.", 15),
         _c("flow_revenue", "Flow simulates revenue > ₹0", ">₹0",
            "reports", "Check the flow report.", 15)]},
    {"id": 7, "xp": 100, "title": "Abandoned cart recovery flow",
     "client": "Kavya (brand owner)",
     "brief": "420 shoppers left kurtis in carts. Build a cart flow "
              "with a condition split (only if still not purchased) "
              "and recover real revenue in simulation.",
     "section": "automations", "starter": _starter(7),
     "criteria": [
         _c("cart_trigger", "Abandoned-cart trigger flow", "Trigger set",
            "automations", "Highest-intent audience you own.", 20),
         _c("cart_emails", "At least 2 recovery emails", "≥2 emails",
            "automations", "Reminder, then help/objection handling.", 20),
         _c("condition", "Condition split: has not purchased",
            "Condition step", "automations",
            "Branch on behaviour, don't nag buyers.", 25, True),
         _c("exit_purchase", "Exit on purchase", "Exit ON",
            "automations", "Stop the moment they buy.", 15),
         _c("recovered", "Recovered revenue ≥ ₹10,000 simulated",
            "≥₹10,000", "reports", "Cart flows print money — prove it.",
            20)]},
    {"id": 8, "xp": 90, "title": "WhatsApp campaign, done legally",
     "client": "Kavya (brand owner)",
     "brief": "Pair email with WhatsApp for the festive drop: approved "
              "marketing template, confirmed opt-in, greeting + quick "
              "replies, and know the cost before you send (₹0.86/msg).",
     "section": "whatsapp", "starter": _starter(8),
     "criteria": [
         _c("template", "Template written + approval requested",
            "Submitted", "whatsapp", "Marketing templates need approval.",
            20),
         _c("opt_in", "WhatsApp opt-in confirmed", "Confirmed",
            "whatsapp", "Specific WhatsApp opt-in, not email consent.",
            25, True),
         _c("approved", "Template approved in simulation", "Approved",
            "whatsapp", "No deceptive claims, sane length.", 20),
         _c("not_blast_all", "Sent to a segment, not entire list",
            "Segment", "whatsapp", "Cost control: urgency to the engaged.",
            15),
         _c("greeting_replies", "Greeting + ≥2 quick replies set",
            "Set", "whatsapp", "M08 automated responses.", 20)]},
    {"id": 9, "xp": 100, "title": "Win-back + list hygiene",
     "client": "Kavya (brand owner)",
     "brief": "1,400 contacts are inactive 90+ days and someone set "
              "daily blasting. Clean the list, sunset the dead weight, "
              "slow the frequency, and run a win-back flow instead.",
     "section": "audience", "starter": _starter(9),
     "criteria": [
         _c("hygiene", "List hygiene cleaned (bounces removed)",
            "Cleaned", "audience", "Hard bounces hurt reputation.", 20),
         _c("sunset", "Inactive contacts sunset", "Sunset ON",
            "audience", "Stop mailing 90d+ inactive after win-back.", 20),
         _c("frequency", "Frequency back to ≤3/week", "≤3/week",
            "campaign", "Daily blasting = unsubscribe spike.", 20, True),
         _c("winback_flow", "Win-back flow (inactive 60d trigger)",
            "Flow exists", "automations", "One last offer, then sunset.",
            25),
         _c("bounce_rate", "Simulated bounce rate <2%", "<2%",
            "reports", "Benchmark: keep bounce under 2%.", 15)]},
    {"id": 10, "xp": 150, "title": "Festive campaign capstone",
     "client": "Kavya (brand owner)",
     "brief": "Independent, from scratch: segment + authenticated "
              "domain + A/B subject test + drip or cart flow + "
              "WhatsApp pairing + UTM tracking. Rubric ≥85, zero "
              "critical failures, real simulated revenue.",
     "section": "campaign", "starter": _starter(10),
     "criteria": [
         _c("rubric_85", "Rubric score ≥85/100", "≥85", "reports",
            "Every rubric area must be strong.", 30, True),
         _c("no_critical", "Zero critical failures", "0 critical",
            "reports", "Unsubscribe, consent, authentication, opt-in.",
            20, True),
         _c("ab_and_utm", "A/B test ON + UTM campaign tagged",
            "Both set", "campaign", "Measure it in GA4 Lab later.", 15),
         _c("flow_and_whatsapp", "Automation flow + WhatsApp pairing",
            "Both present", "automations", "Email depth + WhatsApp urgency.",
            15),
         _c("revenue", "Total simulated revenue ≥ ₹25,000",
            "≥₹25,000", "reports", "Campaign + flows + WhatsApp.", 20)]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}


def public_tasks(progress=None):
    progress = progress or {}
    tasks = []
    for task in TASKS:
        entry = progress.get(task["id"], {})
        passed = bool(entry.get("passed"))
        unlocked = task["id"] == 1 or bool(
            progress.get(task["id"] - 1, {}).get("passed"))
        status = "passed" if passed else ("available" if unlocked
                                           else "locked")
        tasks.append({**copy.deepcopy(task), "status": status,
                      "locked": status == "locked", "passed": passed,
                      "best_score": entry.get("best_score", 0),
                      "attempts": entry.get("attempts", 0),
                      "xp_earned": task["xp"] if passed else 0})
    return {"lab": "MailLab Simulator", "label": LABEL, "tasks": tasks,
            "total_xp": sum(t["xp"] for t in TASKS),
            "xp_earned": sum(t["xp_earned"] for t in tasks),
            "passed_count": sum(1 for t in tasks if t["passed"]),
            "progress": [progress[k] for k in sorted(progress)]}


def _checks(task_id, ws):
    """key -> (met, achieved, feedback). Deterministic."""
    ws = ws if isinstance(ws, dict) else {}
    form = ws.get("form") or {}
    camp = ws.get("campaign") or {}
    aud = ws.get("audience") or {}
    dlv = ws.get("deliverability") or {}
    wa = ws.get("whatsapp") or {}
    segments = ws.get("segments") or []
    flows = ws.get("flows") or []
    sim = simulate(ws)
    metrics = sim["campaign"]
    sq = subject_quality(camp.get("subject", ""), camp.get("preheader", ""))
    blocks = camp.get("blocks") or []
    ctas = [b for b in blocks if b.get("type") == "button"]

    def flow_with(trigger):
        return next((f for f in flows if f.get("trigger") == trigger), None)

    def email_steps(flow):
        return [s for s in (flow or {}).get("steps", [])
                if s.get("type") in ("email", "whatsapp")]

    drip = flow_with("signup") or flow_with("lead_magnet")
    cart = flow_with("abandoned_cart")
    winback = flow_with("inactive_60d")
    cart_sim = simulate_flow(cart, ws) if cart else {"revenue_inr": 0}
    drip_sim = simulate_flow(drip, ws) if drip else {"revenue_inr": 0}
    wa_sim = simulate_whatsapp(ws) or {}
    ab = camp.get("ab_test") or {}
    sq_b = subject_quality(camp.get("subject_b", ""),
                           camp.get("preheader", ""))

    return {
        # T1
        "lead_magnet": (bool((form.get("lead_magnet") or "").strip()),
                        form.get("lead_magnet") or "empty",
                        "Write the lead magnet offer."),
        "double_opt_in": (bool(form.get("double_opt_in")),
                          "ON" if form.get("double_opt_in") else "OFF",
                          "Turn double opt-in ON."),
        "consent_text": (len((form.get("consent_text") or "").strip()) >= 20,
                         (form.get("consent_text") or "empty")[:60],
                         "Write clear consent text (20+ chars)."),
        "not_preticked": (not form.get("consent_checkbox_preticked"),
                          "pre-ticked" if form.get(
                              "consent_checkbox_preticked") else "unticked",
                          "Untick the consent checkbox."),
        "few_fields": (len(form.get("fields") or []) <= 3,
                       f"{len(form.get('fields') or [])} fields",
                       "Ask only email + first name."),
        # T2
        "three_segments": (len(segments) >= 3, f"{len(segments)} segments",
                           "Build at least 3 segments."),
        "rules": (bool(segments) and all(s.get("conditions")
                                         for s in segments),
                  f"{sum(1 for s in segments if s.get('conditions'))}"
                  f"/{len(segments)} with rules",
                  "Every segment needs rule conditions."),
        "not_blast_all": (camp.get("segment_id") not in (None, "all"),
                          camp.get("segment_id") or "all",
                          "Point the campaign at a segment."),
        "segment_size": (100 <= metrics["segment"]["size"] <= 3000,
                         f"{metrics['segment']['size']:,} contacts",
                         "Pick a segment of 100–3,000 contacts."),
        # T3
        "subject_quality": (sq["score"] >= 70, f"{sq['score']}/100",
                            "Improve subject: " +
                            ("; ".join(sq["issues"]) or "length/benefit")),
        "one_cta": (len(ctas) == 1, f"{len(ctas)} buttons",
                    "Exactly one CTA button."),
        "unsubscribe": (bool(camp.get("unsubscribe_footer")),
                        "present" if camp.get("unsubscribe_footer")
                        else "missing", "Add unsubscribe footer."),
        "personalization": ("{{first_name}}" in
                            (camp.get("subject", "") +
                             " ".join(b.get("text", "") for b in blocks)),
                            "used" if "{{first_name}}" in
                            (camp.get("subject", "") +
                             " ".join(b.get("text", "") for b in blocks))
                            else "not used",
                            "Add {{first_name}} merge tag."),
        "test_sent": (bool(camp.get("test_sent")),
                      "sent" if camp.get("test_sent") else "not sent",
                      "Send a test email first."),
        "click_rate": (metrics["click_rate_pct"] >= 1.7,
                       f"{metrics['click_rate_pct']}%",
                       "Segment + subject + CTA lift click rate."),
        # T4
        "ab_enabled": (bool(ab.get("enabled")),
                       "ON" if ab.get("enabled") else "OFF",
                       "Enable the A/B test."),
        "subject_b": (sq_b["score"] >= 60 and bool(camp.get("subject_b")),
                      f"{sq_b['score']}/100",
                      "Write a strong variant B subject."),
        "split_sane": (10 <= (ab.get("split_pct") or 0) <= 30,
                       f"{ab.get('split_pct')}% each",
                       "Test split 10–30% each."),
        "winner_clicks": (ab.get("winner_rule") == "click_rate",
                          ab.get("winner_rule") or "unset",
                          "Judge winner by click rate, not opens."),
        "winner_found": (bool(sim["ab_test"] and sim["ab_test"]["winner"]),
                         (sim["ab_test"] or {}).get("winner") or "none",
                         "Enable A/B and simulate."),
        # T5
        "spf": (bool(dlv.get("spf")), "verified" if dlv.get("spf")
                else "missing", "Add + verify the SPF record."),
        "dkim": (bool(dlv.get("dkim")), "verified" if dlv.get("dkim")
                 else "missing", "Add + verify DKIM signing."),
        "dmarc": (bool(dlv.get("dmarc")), "published" if dlv.get("dmarc")
                  else "missing", "Publish a DMARC policy."),
        "custom_domain": (bool(dlv.get("custom_domain")),
                          "set" if dlv.get("custom_domain") else "not set",
                          "Use a custom sending domain."),
        "inbox": (metrics["inbox_placement_pct"] >= 88,
                  f"{metrics['inbox_placement_pct']}%",
                  "Finish authentication to recover inbox placement."),
        "spam_rate": (metrics["spam_rate_pct"] < 0.3,
                      f"{metrics['spam_rate_pct']}%",
                      "Authenticate + segment to cut complaints."),
        # T6
        "flow_exists": (drip is not None,
                        (drip or {}).get("trigger") or "no flow",
                        "Create a signup/lead-magnet flow."),
        "five_emails": (len(email_steps(drip)) >= 5,
                        f"{len(email_steps(drip))} emails",
                        "Drip needs at least 5 emails."),
        "waits": (len([s for s in (drip or {}).get("steps", [])
                       if s.get("type") == "wait"]) >= 3,
                  f"{len([s for s in (drip or {}).get('steps', []) if s.get('type') == 'wait'])} waits",
                  "Add wait steps between emails."),
        "exit_purchase": (bool((drip or cart or {}).get("exit_on_purchase")),
                          "ON" if (drip or cart or {}).get(
                              "exit_on_purchase") else "OFF",
                          "Turn exit-on-purchase ON."),
        "flow_revenue": (drip_sim["revenue_inr"] > 0,
                         f"₹{drip_sim['revenue_inr']:,}",
                         "Flow should simulate revenue."),
        # T7
        "cart_trigger": (cart is not None,
                         "abandoned_cart" if cart else "no flow",
                         "Create an abandoned-cart flow."),
        "cart_emails": (len(email_steps(cart)) >= 2,
                        f"{len(email_steps(cart))} emails",
                        "At least 2 recovery emails."),
        "condition": (any(s.get("type") == "condition"
                          for s in (cart or {}).get("steps", [])),
                      "present" if any(
                          s.get("type") == "condition"
                          for s in (cart or {}).get("steps", []))
                      else "missing",
                      "Add a 'has not purchased' condition split."),
        "recovered": (cart_sim["revenue_inr"] >= 10000,
                      f"₹{cart_sim['revenue_inr']:,}",
                      "More/better cart emails recover more revenue."),
        # T8
        "template": (bool((wa.get("body") or "").strip()) and
                     bool(wa.get("approval_requested")),
                     "submitted" if wa.get("approval_requested")
                     else "not submitted",
                     "Write template + request approval."),
        "opt_in": (bool(wa.get("opt_in_confirmed")),
                   "confirmed" if wa.get("opt_in_confirmed")
                   else "not confirmed",
                   "Confirm WhatsApp-specific opt-in."),
        "approved": (bool(wa_sim.get("approved")),
                     "approved" if wa_sim.get("approved") else
                     "; ".join(wa_sim.get("approval_issues") or
                               ["not approved"]),
                     "Fix template issues and resubmit."),
        "greeting_replies": (bool((wa.get("greeting") or "").strip()) and
                             len(wa.get("quick_replies") or []) >= 2,
                             f"greeting {'set' if wa.get('greeting') else 'missing'}, "
                             f"{len(wa.get('quick_replies') or [])} quick replies",
                             "Set greeting + at least 2 quick replies."),
        # T9
        "hygiene": (bool(aud.get("hygiene_cleaned")),
                    "cleaned" if aud.get("hygiene_cleaned") else "dirty",
                    "Clean hard bounces / invalid addresses."),
        "sunset": (bool(aud.get("sunset_inactive")),
                   "ON" if aud.get("sunset_inactive") else "OFF",
                   "Sunset inactive 90d+ contacts."),
        "frequency": ((camp.get("frequency_per_week") or 1) <= 3,
                      f"{camp.get('frequency_per_week')}/week",
                      "Slow to at most 3 emails/week."),
        "winback_flow": (winback is not None and
                         len(email_steps(winback)) >= 1,
                         "present" if winback else "no flow",
                         "Build an inactive-60d win-back flow."),
        "bounce_rate": (metrics["bounce_rate_pct"] < 2,
                        f"{metrics['bounce_rate_pct']}%",
                        "Clean the list to cut bounces."),
        # T10
        "rubric_85": (sim["score"] >= CAPSTONE_PASS_SCORE,
                      f"{sim['score']}/100",
                      "Lift every rubric area: " +
                      ", ".join(f"{k} {v}" for k, v in
                                sim["rubric"]["parts"].items())),
        "no_critical": (not sim["critical_failures"],
                        f"{len(sim['critical_failures'])} critical",
                        "; ".join(c["label"] for c in
                                  sim["critical_failures"]) or "clean"),
        "ab_and_utm": (bool(ab.get("enabled")) and
                       bool((camp.get("utm") or {}).get("campaign")),
                       f"A/B {'ON' if ab.get('enabled') else 'OFF'}, "
                       f"UTM {(camp.get('utm') or {}).get('campaign') or 'missing'}",
                       "Enable A/B + tag UTM campaign."),
        "flow_and_whatsapp": (bool(flows) and bool(wa_sim.get("approved")),
                              f"{len(flows)} flow(s), WhatsApp "
                              f"{'approved' if wa_sim.get('approved') else 'not approved'}",
                              "Add a flow + approved WhatsApp template."),
        "revenue": (sim["total_revenue_inr"] >= 25000,
                    f"₹{sim['total_revenue_inr']:,}",
                    "Segment relevance + flows + WhatsApp lift revenue."),
    }


def grade_task(task_id, ws):
    task = TASK_BY_ID[int(task_id)]
    checks = _checks(task["id"], ws or {})
    results, score = [], 0
    for crit in task["criteria"]:
        met, achieved, feedback = checks.get(
            crit["key"], (False, None, crit["hint"]))
        if met:
            score += crit["weight"]
        results.append({"key": crit["key"], "label": crit["label"],
                        "target": crit["target"], "achieved": achieved,
                        "met": bool(met), "passed": bool(met),
                        "weight": crit["weight"], "section": crit["section"],
                        "hint": crit["hint"],
                        "feedback": f"Correct — {achieved}" if met
                        else feedback})
    crit_failures = critical_failures(ws or {})
    threshold = CAPSTONE_PASS_SCORE if task["id"] == 10 else PASS_SCORE
    critical_ok = all(r["met"] for r, c in zip(results, task["criteria"])
                      if c["critical"])
    passed = score >= threshold and critical_ok and not crit_failures
    sim = simulate(ws or {})
    return {
        "task_id": task["id"], "title": task["title"], "score": score,
        "passed": passed, "pass_threshold": threshold,
        "criteria_results": results,
        "critical_failures": crit_failures,
        "rubric": sim["rubric"], "campaign": sim["campaign"],
        "total_revenue_inr": sim["total_revenue_inr"],
        "xp_earned": task["xp"] if passed else 0,
        "xp_awarded": task["xp"] if passed else 0,
        "feedback": (f"Task passed — +{task['xp']} XP. "
                     + ("Capstone meets the 85/100 standard."
                        if task["id"] == 10 else "Next task is unlocked.")
                     if passed else
                     f"Not yet ({score}/100, need {threshold}, every "
                     "critical criterion, zero critical failures). " +
                     " ".join(r["feedback"] for r in results
                              if not r["met"])),
        "next_task_id": task["id"] + 1 if passed and task["id"] < 10
        else None,
    }


def reference_workspace(task_id):
    """A correct solution per task (tests + guided hints sanity)."""
    ws = _authenticated(guided_workspace())
    ws["audience"] = {"imported_bought_list": False,
                      "hygiene_cleaned": True, "sunset_inactive": True,
                      "suppression_respected": True}
    ws["segments"] = [
        {"id": "seg-cbe", "name": "Coimbatore local",
         "conditions": [{"field": "city", "op": "is",
                         "value": "Coimbatore"}], "tags": ["local"]},
        {"id": "seg-festive", "name": "Festive buyers",
         "conditions": [{"field": "purchase_history", "op": "bought",
                         "value": "festive"}], "tags": ["festive"]},
        {"id": "seg-engaged", "name": "Engaged 30d",
         "conditions": [{"field": "engagement", "op": "opened",
                         "value": "30d"}], "tags": ["engaged"]},
    ]
    ws["campaign"]["segment_id"] = "festive_buyers"
    ws["campaign"]["subject_b"] = "New kurtis for {{first_name}} — ₹999 festive"
    ws["campaign"]["ab_test"] = {"enabled": True, "type": "subject",
                                 "split_pct": 20,
                                 "winner_rule": "click_rate"}
    ws["flows"] = [
        _flow("flow-drip", "Welcome + 5-email drip", "signup", [
            "{{first_name}}, your style guide is here",
            "3 kurti styles for festive evenings",
            "How Priya styled her cotton kurti",
            "Festive offer ends soon — kurtis ₹999",
            "Last call: your festive shortlist"]),
        _flow("flow-cart", "Abandoned cart recovery", "abandoned_cart", [
            "{{first_name}}, your kurti is waiting",
            "Still thinking? Free shipping today",
            "Your cart expires tonight"], condition=True),
        _flow("flow-winback", "Win-back inactive", "inactive_60d", [
            "We miss you, {{first_name}} — new collection",
            "A small welcome-back offer for you"]),
    ]
    ws["whatsapp"] = {
        "template_name": "festive_drop_v1", "category": "marketing",
        "body": "Hi {{1}}, festive kurtis from ₹999 are live at Kavya "
                "Clothing. Shop: {{2}} Reply STOP to opt out.",
        "segment_id": "engaged_30d", "opt_in_confirmed": True,
        "approval_requested": True,
        "greeting": "Vanakkam! Welcome to Kavya Clothing. How can we help?",
        "away_message": "We are away, reply by 10am tomorrow.",
        "quick_replies": ["Track my order", "Size help", "Store timing"],
    }
    if task_id == 1:
        base = empty_workspace("guided")
        base["form"] = copy.deepcopy(ws["form"])
        return base
    return ws
