"""WhatsLab student missions (10 sequential WhatsApp jobs, 870 XP).

Definitions are plain serialisable data for the assignments inbox / brief /
live checklist; grading stays on the backend — deterministic criteria
checked from the submitted workspace plus engine simulation. A correct
reference solution passes every task; every starter fails. Course mapping:
Module 08 WhatsApp — WABA setup, opt-in list, template approval
(utility vs marketing), broadcast economics, 24h inbox, cart recovery,
click-to-WhatsApp leads, quality-rating rescue, capstone.
Simulated educational data only; fictional clothing brand.
"""
import copy

from .whatslab import (BUSINESS_CATEGORIES, GOOD_OPT_IN_SOURCES, LABEL,
                       PROMO_WORDS, _body_variables, _phone_valid,
                       critical_failures, empty_workspace, guided_workspace,
                       normalize_workspace, review_template, simulate,
                       template_quality,
                       yellow_rescue_workspace)

XP_SEQUENCE = [50, 60, 70, 80, 90, 90, 100, 90, 90, 150]  # total 870
PASS_SCORE = 70
CAPSTONE_PASS_SCORE = 85


def _c(key, label, target, section, hint, weight, critical=False):
    return {"key": key, "label": label, "target": target,
            "section": section, "hint": hint, "weight": weight,
            "critical": critical}


def _no_broadcast(ws):
    ws["broadcast"] = {"template_id": "", "segment_id": "",
                       "segment_size": 0, "segment_relevance": 0,
                       "audience_type": "warm", "send_hour": 10,
                       "frequency_per_week": 1}
    return ws


def _starter(task_id):
    """Guided starter per task — later tasks assume earlier work done."""
    ws = guided_workspace()
    if task_id == 1:
        ws = empty_workspace("guided")
        ws["waba"] = {"business_name": "", "phone_number": "98765",
                      "display_name": "", "category": "",
                      "verified": False, "website": "", "about": ""}
        return ws
    if task_id == 2:
        ws["contacts"] = {"total": 5000, "opt_in_count": 200,
                          "opt_in_source": "unknown",
                          "opt_in_age_days": 180, "bought_list": False,
                          "segments": [ws["contacts"]["segments"][0]]}
        return _no_broadcast(ws)
    if task_id == 3:
        ws["templates"] = [{
            "id": "tpl-order", "name": "order_update_v1",
            "category": "utility", "language": "en",
            "header_type": "none", "header_text": "",
            "body": "Hi {{1}}, your order {{2}} is packed. SALE is live "
                    "— shop now for a discount!",
            "variable_count": 2, "variable_samples": [],
            "buttons": [], "footer": "", "status": "draft"}]
        return _no_broadcast(ws)
    if task_id == 4:
        ws["templates"] = [{
            "id": "tpl-festive", "name": "Festive Drop!!",
            "category": "marketing", "language": "en",
            "header_type": "none", "header_text": "",
            "body": "BUY NOW!!! BIG SALE {{1}} GUARANTEED best price, "
                    "act now!!!",
            "variable_count": 1, "variable_samples": [],
            "buttons": [], "footer": "", "status": "draft"}]
        return _no_broadcast(ws)
    if task_id == 5:
        ws["broadcast"] = {"template_id": "tpl-festive",
                           "segment_id": "cold_old_list",
                           "segment_size": 2000, "segment_relevance": 0.25,
                           "audience_type": "cold", "send_hour": 23,
                           "frequency_per_week": 5}
        ws["contacts"]["segments"].append(
            {"id": "cold_old_list", "name": "Cold old list (180d)",
             "size": 2000, "relevance": 0.25})
        return ws  # template still draft — must submit + retarget
    if task_id == 6:
        ws["templates"][0]["status"] = "approved"
        ws["inbox"] = {"reply_within_24h": False,
                       "avg_response_minutes": 900,
                       "free_form_outside_24h": True,
                       "quick_replies": ["Hi"], "catalog_sent": False,
                       "greeting_message": "", "away_message": ""}
        return ws
    if task_id == 7:
        ws["templates"][0]["status"] = "approved"
        return ws  # all flows disabled
    if task_id == 8:
        ws["templates"][0]["status"] = "approved"
        ws["click_to_whatsapp"] = {"enabled": True, "ad_budget_inr": 1000,
                                   "opt_in_form": False, "headline": ""}
        return ws
    if task_id == 9:
        return yellow_rescue_workspace()
    if task_id == 10:
        return empty_workspace("independent")
    return ws


TASKS = [
    {"id": 1, "xp": 50, "title": "Set up the WABA + number",
     "client": "Kavya (brand owner)",
     "brief": "Create the WhatsApp Business Account properly: business "
              "name, a dedicated phone number in +91 format, matching "
              "display name, correct category, and get verified. This "
              "identity is what customers see before they trust you.",
     "section": "setup", "starter": _starter(1),
     "criteria": [
         _c("business_name", "Business name set", "Written", "setup",
            "Use the real brand name.", 15),
         _c("phone_valid", "Phone number in international format",
            "+91… (10–15 digits)", "setup",
            "Dedicated number, e.g. +919000000000.", 25, True),
         _c("display_name", "Display name set (matches business)",
            "Written", "setup", "Customers see this name in chat.", 20),
         _c("category_valid", "Business category chosen", "Valid category",
            "setup", "Clothing store / Shopping & Retail.", 15),
         _c("verified", "Business verified", "Verified", "setup",
            "Verification unlocks higher messaging tiers.", 15),
         _c("website_about", "Website or about text added", "Present",
            "setup", "Trust signals on the profile.", 10)]},
    {"id": 2, "xp": 60, "title": "Build the opt-in list",
     "client": "Kavya (brand owner)",
     "brief": "WhatsApp marketing needs explicit WhatsApp opt-in — email "
              "consent is not enough and bought lists get numbers "
              "banned. Build 1,000+ fresh opt-ins from a real source "
              "and segment them.",
     "section": "audience", "starter": _starter(2),
     "criteria": [
         _c("opt_in_count", "At least 1,000 opted-in contacts", "≥1,000",
            "audience", "Checkout, store QR, click-to-WhatsApp ads.", 25),
         _c("opt_in_source_good", "Opt-ins from a real source",
            "checkout/QR/ads…", "audience",
            "Never bought or scraped numbers.", 20, True),
         _c("not_bought", "No bought/scraped list", "Clean list",
            "audience", "Bought lists = blocks, reports, ban risk.", 20,
            True),
         _c("segments_built", "At least 2 audience segments", "≥2 segments",
            "audience", "Festive buyers, cart abandoners, local…", 20),
         _c("opt_in_fresh", "Opt-ins are fresh (≤90 days, ≥40% of list)",
            "≤90d + ≥40%", "audience",
            "Old opt-ins forget you and hit block.", 15)]},
    {"id": 3, "xp": 70, "title": "Utility template approved",
     "client": "Kavya (brand owner)",
     "brief": "Order updates are utility templates (₹0.15) — but the "
              "moment you add a sale pitch it becomes marketing. Write "
              "a clean order-update template with variable samples and "
              "get it approved.",
     "section": "templates", "starter": _starter(3),
     "criteria": [
         _c("utility_exists", "Utility template created", "Exists",
            "templates", "Category: utility, for order updates.", 15),
         _c("utility_no_promo", "No promotional wording in utility",
            "No sale/offer/discount", "templates",
            "Promo in utility = rejection + critical failure.", 25, True),
         _c("utility_samples", "Sample value for every variable",
            "All samples filled", "templates",
            "Reviewers check {{1}} {{2}} examples.", 20),
         _c("utility_button", "Helpful button (e.g. Track Order)",
            "≥1 button", "templates", "One clear next step.", 15),
         _c("utility_approved", "Template approved + submitted",
            "Approved", "templates",
            "Fix every rejection reason, then submit.", 25)]},
    {"id": 4, "xp": 80, "title": "Marketing template approved",
     "client": "Kavya (brand owner)",
     "brief": "Now the festive drop: a marketing template (₹0.86) that "
              "passes approval — personalised, one clear CTA, opt-out "
              "footer, no ALL-CAPS spam. Name it in lowercase_snake_case.",
     "section": "templates", "starter": _starter(4),
     "criteria": [
         _c("marketing_exists", "Marketing template created", "Exists",
            "templates", "Category: marketing.", 10),
         _c("marketing_personalized", "Personalization variable used",
            "{{1}} in body", "templates", "Hi {{1}} beats Hi customer.",
            15),
         _c("marketing_cta", "CTA button present", "≥1 button",
            "templates", "Shop the Collection.", 15),
         _c("marketing_optout_footer", "Opt-out footer present",
            "Reply STOP…", "templates",
            "Marketing must offer an easy exit.", 20, True),
         _c("marketing_quality", "Template quality score ≥70", "≥70/100",
            "templates", "Length, header, CTA, no spam words.", 15),
         _c("marketing_approved", "Template approved + submitted",
            "Approved", "templates",
            "Fix every rejection reason, then submit.", 25)]},
    {"id": 5, "xp": 90, "title": "First broadcast that pays",
     "client": "Kavya (brand owner)",
     "brief": "Send the festive broadcast to a relevant opted-in "
              "segment at a sane hour and frequency. Targets: read "
              "rate ≥60%, reply rate ≥8% of delivered, total template "
              "cost within ₹1,000 — WhatsApp charges per message, so "
              "relevance is money.",
     "section": "broadcast", "starter": _starter(5),
     "criteria": [
         _c("broadcast_template_usable", "Approved template selected",
            "Approved + submitted", "broadcast",
            "Draft/rejected templates cannot send.", 20, True),
         _c("relevance_high", "Relevant segment (relevance ≥0.70)",
            "≥0.70", "broadcast", "Festive buyers, not the cold list.",
            15),
         _c("read_rate", "Simulated read rate ≥60%", "≥60%", "reports",
            "Relevance + fresh opt-ins + send time.", 20),
         _c("reply_rate", "Simulated reply rate ≥8% of delivered", "≥8%",
            "reports", "Question + buttons + catalog invite replies.",
            20),
         _c("cost_within", "Template cost within ₹1,000", "≤₹1,000",
            "reports", "₹0.86 × delivered — segment size is budget.", 15),
         _c("freq_sane", "Frequency ≤3 marketing/week", "≤3/week",
            "broadcast", "Fatigue = blocks = quality drop.", 10)]},
    {"id": 6, "xp": 90, "title": "Inbox: own the 24h window",
     "client": "Kavya (brand owner)",
     "brief": "Replies are free-form only inside the 24h customer-"
              "service window. Answer fast, set greeting/away messages "
              "and quick replies, send the catalog — and never "
              "free-form message outside the window.",
     "section": "inbox", "starter": _starter(6),
     "criteria": [
         _c("reply_within_24h", "Replies answered inside 24h window",
            "ON", "inbox", "Free-form chat lives in this window.", 20),
         _c("avg_response_fast", "Average response ≤60 minutes", "≤60 min",
            "inbox", "Speed turns replies into orders.", 15),
         _c("quick_replies", "At least 3 quick replies set", "≥3",
            "inbox", "Track order / Size help / Store timing.", 20),
         _c("catalog_sent", "Product catalog sent in chat", "Sent",
            "inbox", "Shop without leaving WhatsApp.", 15),
         _c("greeting_away", "Greeting + away messages set", "Both set",
            "inbox", "M08 automated responses.", 15),
         _c("no_free_form_outside", "No free-form outside 24h window",
            "Templates only", "inbox",
            "Outside the window = approved template or nothing.", 15,
            True)]},
    {"id": 7, "xp": 100, "title": "Cart recovery flow",
     "client": "Kavya (brand owner)",
     "brief": "420 shoppers left kurtis in carts. Build an automated "
              "cart-recovery flow with at least 3 steps that stops the "
              "moment they buy, plus one supporting flow (welcome or "
              "order updates). Recover real simulated revenue.",
     "section": "flows", "starter": _starter(7),
     "criteria": [
         _c("cart_enabled", "Cart recovery flow enabled", "ON", "flows",
            "Highest-intent audience you own.", 20),
         _c("cart_steps", "At least 3 flow steps", "≥3 steps", "flows",
            "Reminder → help → last call, with delays.", 25),
         _c("cart_exit", "Exit on purchase ON", "Exit ON", "flows",
            "Stop nagging people who already bought.", 15),
         _c("supporting_flow", "Welcome or order-updates flow also on",
            "≥1 more flow", "flows", "Automation is a system.", 15),
         _c("cart_revenue", "Cart flow recovers ≥₹15,000 simulated",
            "≥₹15,000", "reports", "Check the flow report.", 25)]},
    {"id": 8, "xp": 90, "title": "Click-to-WhatsApp leads",
     "client": "Kavya (brand owner)",
     "brief": "Run a click-to-WhatsApp ad: enough budget, a headline "
              "that earns the tap, and an opt-in form so chats become "
              "opted-in leads you may message again. Target 50+ leads "
              "at ≤₹120 per lead.",
     "section": "ads", "starter": _starter(8),
     "criteria": [
         _c("ctwa_enabled", "Click-to-WhatsApp ad enabled", "ON", "ads",
            "Ad opens a WhatsApp chat.", 15),
         _c("ctwa_budget", "Ad budget at least ₹3,000", "≥₹3,000", "ads",
            "Too small = no learning, no leads.", 20),
         _c("ctwa_optin_form", "Opt-in form in the chat flow", "ON",
            "ads", "Chat ≠ marketing opt-in. Capture it.", 25, True),
         _c("ctwa_leads", "At least 50 simulated leads", "≥50 leads",
            "reports", "Budget + headline + opt-in form.", 25),
         _c("ctwa_cpl", "Cost per lead ≤₹120", "≤₹120", "reports",
            "Simulated CPL ~₹85 with a good setup.", 15)]},
    {"id": 9, "xp": 90, "title": "Quality rating rescue",
     "client": "Kavya (brand owner)",
     "brief": "Someone blasted the cold list 5× a week at 11pm and "
              "ignored STOP replies — quality rating is yellow and the "
              "messaging tier is at risk. Rescue it back to green: "
              "warm relevant segment, sane frequency/hour, opt-outs "
              "honored, fresh opt-ins.",
     "section": "compliance", "starter": _starter(9),
     "criteria": [
         _c("quality_green", "Quality rating back to green", "Green",
            "reports", "Block+report rate decides the colour.", 30,
            True),
         _c("block_report_low", "Block+report rate <0.4%", "<0.4%",
            "reports", "Relevance and frequency drive blocks.", 20),
         _c("freq_sane", "Frequency ≤3 marketing/week", "≤3/week",
            "broadcast", "Stop the fatigue.", 15),
         _c("opt_out_honored", "Opt-outs honored + suppressed",
            "Honored", "compliance", "STOP means stop, immediately.",
            20, True),
         _c("relevance_high", "Warm relevant segment (≥0.70)", "≥0.70",
            "broadcast", "Leave the cold list alone.", 15)]},
    {"id": 10, "xp": 150, "title": "Festive WhatsApp capstone",
     "client": "Kavya (brand owner)",
     "brief": "Independent, from scratch: verified WABA, opted-in "
              "segmented list, approved utility + marketing templates, "
              "profitable broadcast, 24h inbox, automation flows and "
              "click-to-WhatsApp leads. Rubric ≥85, quality green, "
              "zero critical failures.",
     "section": "broadcast", "starter": _starter(10),
     "criteria": [
         _c("rubric_85", "Rubric score ≥85/100", "≥85", "reports",
            "Every rubric area must be strong.", 30, True),
         _c("no_critical", "Zero critical failures", "0 critical",
            "reports", "Opt-in, category honesty, opt-out, 24h rule.",
            20, True),
         _c("quality_green", "Quality rating green", "Green", "reports",
            "Protect the number while you sell.", 15),
         _c("template_pair", "Approved marketing + utility templates",
            "Both usable", "templates", "Promote and update, correctly "
            "categorised.", 15),
         _c("flows_and_ctwa", "≥3 flows on + ≥50 CTWA leads",
            "Both present", "flows", "Automation + lead engine.", 10),
         _c("revenue", "Total simulated revenue ≥₹40,000", "≥₹40,000",
            "reports", "Broadcast + flows.", 10)]},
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
    return {"lab": "WhatsLab Simulator", "label": LABEL, "tasks": tasks,
            "total_xp": sum(t["xp"] for t in TASKS),
            "xp_earned": sum(t["xp_earned"] for t in tasks),
            "passed_count": sum(1 for t in tasks if t["passed"]),
            "progress": [progress[k] for k in sorted(progress)]}


def _checks(ws):
    """key -> (met, achieved, feedback). Deterministic."""
    ws = normalize_workspace(ws)
    waba = ws.get("waba") or {}
    contacts = ws.get("contacts") or {}
    inbox = ws.get("inbox") or {}
    compliance = ws.get("compliance") or {}
    templates = ws.get("templates") or []
    sim = simulate(ws)
    bc = sim["broadcast"]
    rates = sim["rates"]

    def first(category):
        # Best template in the category: a student who adds a good
        # template beside a broken starter one is graded on the good
        # one (a promo-in-utility leftover still critical-fails).
        candidates = [t for t in templates
                      if (t.get("category") or "").lower() == category]
        if not candidates:
            return None
        return max(candidates, key=lambda t: (
            review_template(t)["usable_for_broadcast"],
            template_quality(t)))

    utility, marketing = first("utility"), first("marketing")
    u_review = review_template(utility) if utility else {}
    m_review = review_template(marketing) if marketing else {}
    total = contacts.get("total") or 0
    opt_in = contacts.get("opt_in_count") or 0
    age = contacts.get("opt_in_age_days") or 0
    flows = sim["flows"]["flows"]
    ctwa = sim["click_to_whatsapp"]
    usable_categories = {r["category"] for r in sim["template_reviews"]
                         if r["usable_for_broadcast"]}

    return {
        # T1
        "business_name": (bool((waba.get("business_name") or "").strip()),
                          waba.get("business_name") or "empty",
                          "Write the business name."),
        "phone_valid": (_phone_valid(waba.get("phone_number")),
                        waba.get("phone_number") or "empty",
                        "Use international format, e.g. +919000000000."),
        "display_name": (bool((waba.get("display_name") or "").strip()),
                         waba.get("display_name") or "empty",
                         "Set the display name customers see."),
        "category_valid": (waba.get("category") in BUSINESS_CATEGORIES,
                           waba.get("category") or "unset",
                           "Pick a valid business category."),
        "verified": (bool(waba.get("verified")),
                     "verified" if waba.get("verified") else "not verified",
                     "Complete business verification."),
        "website_about": (bool(waba.get("website") or waba.get("about")),
                          waba.get("website") or waba.get("about")
                          or "empty", "Add website or about text."),
        # T2
        "opt_in_count": (opt_in >= 1000, f"{opt_in:,} opted in",
                         "Grow to 1,000+ opted-in contacts."),
        "opt_in_source_good": (
            contacts.get("opt_in_source") in GOOD_OPT_IN_SOURCES,
            contacts.get("opt_in_source") or "unset",
            "Opt-ins must come from checkout/QR/ads, not a bought list."),
        "not_bought": (not contacts.get("bought_list"),
                       "bought list" if contacts.get("bought_list")
                       else "clean", "Remove the bought list."),
        "segments_built": (len(contacts.get("segments") or []) >= 2,
                           f"{len(contacts.get('segments') or [])} segments",
                           "Build at least 2 segments."),
        "opt_in_fresh": (0 < age <= 90 and total and opt_in / total >= 0.4,
                         f"{age}d old, "
                         f"{round(opt_in / total * 100) if total else 0}% "
                         "of list",
                         "Refresh opt-ins (≤90d) to ≥40% of the list."),
        # T3
        "utility_exists": (utility is not None,
                           (utility or {}).get("name") or "none",
                           "Create a utility template."),
        "utility_no_promo": (
            utility is not None and not [
                w for w in PROMO_WORDS
                if w in (utility.get("body") or "").lower()],
            ", ".join(w for w in PROMO_WORDS
                      if utility and w in (utility.get("body")
                                           or "").lower()) or "clean",
            "Remove promotional wording from the utility template."),
        "utility_samples": (
            utility is not None and len([
                s for s in utility.get("variable_samples") or []
                if str(s).strip()]) >= len(_body_variables(
                    utility.get("body"))),
            f"{len((utility or {}).get('variable_samples') or [])} samples",
            "Add a sample value for every variable."),
        "utility_button": (bool((utility or {}).get("buttons")),
                           f"{len((utility or {}).get('buttons') or [])} "
                           "buttons", "Add a Track Order button."),
        "utility_approved": (bool(u_review.get("usable_for_broadcast")),
                             u_review.get("status") or "none",
                             "Fix rejection reasons and submit: " +
                             " ".join(u_review.get("reasons") or [])),
        # T4
        "marketing_exists": (marketing is not None,
                             (marketing or {}).get("name") or "none",
                             "Create a marketing template."),
        "marketing_personalized": (
            bool(marketing and _body_variables(marketing.get("body"))),
            "variable used" if marketing and _body_variables(
                marketing.get("body")) else "no variable",
            "Personalise with {{1}}."),
        "marketing_cta": (bool((marketing or {}).get("buttons")),
                          f"{len((marketing or {}).get('buttons') or [])} "
                          "buttons", "Add one CTA button."),
        "marketing_optout_footer": (
            bool(marketing) and any(
                w in ((marketing.get("footer") or "") + " " +
                      (marketing.get("body") or "")).lower()
                for w in ("stop", "opt out", "opt-out", "unsubscribe")),
            (marketing or {}).get("footer") or "no footer",
            "Add 'Reply STOP to opt out' footer."),
        "marketing_quality": (
            marketing is not None and template_quality(marketing) >= 70,
            f"{template_quality(marketing) if marketing else 0}/100",
            "Improve copy: header, CTA, length, no spam words."),
        "marketing_approved": (bool(m_review.get("usable_for_broadcast")),
                               m_review.get("status") or "none",
                               "Fix rejection reasons and submit: " +
                               " ".join(m_review.get("reasons") or [])),
        # T5 / T9 shared
        "broadcast_template_usable": (
            bool((bc["template_review"] or {}).get(
                "usable_for_broadcast")),
            (bc["template_review"] or {}).get("status") or "no template",
            "Select an approved, submitted template."),
        "relevance_high": (bc["segment_relevance"] >= 0.7,
                           f"{bc['segment_relevance']}",
                           "Target a relevant warm segment."),
        "read_rate": (rates["read_rate_pct"] >= 60,
                      f"{rates['read_rate_pct']}%",
                      "Relevance, fresh opt-ins, send time, quality."),
        "reply_rate": (rates["reply_rate_pct"] >= 8,
                       f"{rates['reply_rate_pct']}% of delivered",
                       "Question, buttons and catalog invite replies."),
        "cost_within": (0 < bc["cost"]["template_cost_inr"] <= 1000,
                        f"₹{bc['cost']['template_cost_inr']:,}",
                        "Shrink the segment — cost is per delivered "
                        "message."),
        "freq_sane": (bc["frequency_per_week"] <= 3,
                      f"{bc['frequency_per_week']:g}/week",
                      "Cap marketing at 3/week."),
        # T6
        "reply_within_24h": (bool(inbox.get("reply_within_24h")),
                             "ON" if inbox.get("reply_within_24h")
                             else "OFF",
                             "Answer inside the 24h window."),
        "avg_response_fast": (0 < (inbox.get("avg_response_minutes")
                                   or 0) <= 60,
                              f"{inbox.get('avg_response_minutes')} min",
                              "Respond within 60 minutes on average."),
        "quick_replies": (len(inbox.get("quick_replies") or []) >= 3,
                          f"{len(inbox.get('quick_replies') or [])} set",
                          "Set at least 3 quick replies."),
        "catalog_sent": (bool(inbox.get("catalog_sent")),
                         "sent" if inbox.get("catalog_sent") else "not sent",
                         "Send the product catalog in chat."),
        "greeting_away": (bool(inbox.get("greeting_message")) and
                          bool(inbox.get("away_message")),
                          "both set" if inbox.get("greeting_message")
                          and inbox.get("away_message") else "missing",
                          "Set greeting and away messages."),
        "no_free_form_outside": (
            not inbox.get("free_form_outside_24h"),
            "free-form outside 24h" if inbox.get(
                "free_form_outside_24h") else "templates only",
            "Outside 24h, use approved templates only."),
        # T7
        "cart_enabled": (flows["cart_recovery"]["enabled"],
                         "ON" if flows["cart_recovery"]["enabled"]
                         else "OFF", "Enable the cart recovery flow."),
        "cart_steps": (flows["cart_recovery"]["steps"] >= 3,
                       f"{flows['cart_recovery']['steps']} steps",
                       "At least 3 steps with delays."),
        "cart_exit": (flows["cart_recovery"]["exit_on_purchase"],
                      "ON" if flows["cart_recovery"]["exit_on_purchase"]
                      else "OFF", "Turn exit-on-purchase ON."),
        "supporting_flow": (flows["welcome"]["enabled"] or
                            flows["order_updates"]["enabled"],
                            "welcome/order on" if (
                                flows["welcome"]["enabled"] or
                                flows["order_updates"]["enabled"])
                            else "none",
                            "Enable welcome or order-updates flow too."),
        "cart_revenue": (flows["cart_recovery"]["revenue_inr"] >= 15000,
                         f"₹{flows['cart_recovery']['revenue_inr']:,}",
                         "More steps + exit logic recover more."),
        # T8
        "ctwa_enabled": (ctwa["enabled"],
                         "ON" if ctwa["enabled"] else "OFF",
                         "Enable the click-to-WhatsApp ad."),
        "ctwa_budget": (ctwa["ad_budget_inr"] >= 3000,
                        f"₹{ctwa['ad_budget_inr']:,.0f}",
                        "Budget at least ₹3,000."),
        "ctwa_optin_form": (ctwa["opt_in_form"],
                            "ON" if ctwa["opt_in_form"] else "OFF",
                            "Capture opt-in inside the chat."),
        "ctwa_leads": (ctwa["leads"] >= 50, f"{ctwa['leads']} leads",
                       "Budget + headline + opt-in form lift leads."),
        "ctwa_cpl": (ctwa["cost_per_lead_inr"] is not None and
                     ctwa["cost_per_lead_inr"] <= 120,
                     f"₹{ctwa['cost_per_lead_inr']}"
                     if ctwa["cost_per_lead_inr"] else "no leads",
                     "Opt-in form and headline cut cost per lead."),
        # T9
        "quality_green": (sim["quality_rating"] == "green",
                          sim["quality_rating"],
                          "Cut blocks: warm segment, ≤3/week, honor "
                          "opt-outs, fresh opt-ins."),
        "block_report_low": (rates["block_report_pct"] < 0.4,
                             f"{rates['block_report_pct']}%",
                             "Relevance and frequency drive blocks."),
        "opt_out_honored": (bool(compliance.get("opt_out_honored")),
                            "honored" if compliance.get("opt_out_honored")
                            else "ignored",
                            "Honor STOP and suppress those numbers."),
        # T10
        "rubric_85": (sim["score"] >= CAPSTONE_PASS_SCORE,
                      f"{sim['score']}/100",
                      "Lift every rubric area: " + ", ".join(
                          f"{k} {v}" for k, v in
                          sim["rubric"]["parts"].items())),
        "no_critical": (not sim["critical_failures"],
                        f"{len(sim['critical_failures'])} critical",
                        "; ".join(c["label"]
                                  for c in sim["critical_failures"])
                        or "clean"),
        "template_pair": ("marketing" in usable_categories and
                          "utility" in usable_categories,
                          ", ".join(sorted(usable_categories)) or "none",
                          "Approve both a marketing and a utility "
                          "template."),
        "flows_and_ctwa": (sim["flows"]["enabled_count"] >= 3 and
                           ctwa["leads"] >= 50,
                           f"{sim['flows']['enabled_count']} flows, "
                           f"{ctwa['leads']} leads",
                           "Enable ≥3 flows and 50+ CTWA leads."),
        "revenue": (sim["total_revenue_inr"] >= 40000,
                    f"₹{sim['total_revenue_inr']:,}",
                    "Relevant broadcast + flows lift revenue."),
    }


def grade_task(task_id, ws):
    task = TASK_BY_ID[int(task_id)]
    ws = normalize_workspace(ws)
    checks = _checks(ws)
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
    crit_failures = critical_failures(ws)
    threshold = CAPSTONE_PASS_SCORE if task["id"] == 10 else PASS_SCORE
    critical_ok = all(r["met"] for r, c in zip(results, task["criteria"])
                      if c["critical"])
    passed = score >= threshold and critical_ok and not crit_failures
    sim = simulate(ws)
    return {
        "task_id": task["id"], "title": task["title"], "score": score,
        "passed": passed, "pass_threshold": threshold,
        "criteria_results": results,
        "critical_failures": crit_failures,
        "rubric": sim["rubric"], "broadcast": sim["broadcast"],
        "funnel": sim["funnel"], "quality_rating": sim["quality_rating"],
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


def _flow(steps, exit_on_purchase=True):
    return {"enabled": True,
            "steps": [{"type": "template", "delay_hours": delay,
                       "message": message} for delay, message in steps],
            "exit_on_purchase": exit_on_purchase}


def reference_workspace(task_id=None):
    """A correct solution passing every task (tests + hint sanity)."""
    ws = guided_workspace()
    ws["waba"]["verified"] = True
    ws["templates"] = [
        {"id": "tpl-festive", "name": "festive_drop_v1",
         "category": "marketing", "language": "en",
         "header_type": "image", "header_text": "",
         "body": "Hi {{1}}, festive kurtis from ₹999 are live at Kavya "
                 "Clothing. Your size is in stock — shall we keep one "
                 "aside for you?",
         "variable_count": 1, "variable_samples": ["Priya"],
         "buttons": [{"type": "url", "text": "Shop the Collection"},
                     {"type": "quick_reply", "text": "Size help"}],
         "footer": "Reply STOP to opt out", "status": "approved"},
        {"id": "tpl-order", "name": "order_update_v1",
         "category": "utility", "language": "en",
         "header_type": "none", "header_text": "",
         "body": "Hi {{1}}, your Kavya Clothing order {{2}} is packed "
                 "and will arrive by {{3}}. Tap below to track it.",
         "variable_count": 3,
         "variable_samples": ["Priya", "KV1042", "Friday"],
         "buttons": [{"type": "url", "text": "Track Order"}],
         "footer": "Kavya Clothing, Coimbatore", "status": "approved"},
        {"id": "tpl-otp", "name": "login_code_v1",
         "category": "authentication", "language": "en",
         "header_type": "none", "header_text": "",
         "body": "Your Kavya Clothing login code is {{1}}. It expires "
                 "in 10 minutes. Do not share it with anyone.",
         "variable_count": 1, "variable_samples": ["482913"],
         "buttons": [], "footer": "", "status": "approved"},
    ]
    ws["inbox"] = {"reply_within_24h": True, "avg_response_minutes": 25,
                   "free_form_outside_24h": False,
                   "quick_replies": ["Track my order", "Size help",
                                     "Store timing"],
                   "catalog_sent": True,
                   "greeting_message": "Vanakkam! Welcome to Kavya "
                                       "Clothing. How can we help?",
                   "away_message": "We are away right now and will "
                                   "reply by 10am tomorrow."}
    ws["flows"] = {
        "welcome": _flow([(0, "Welcome + style guide"),
                          (48, "Bestsellers for you"),
                          (120, "First-order help")]),
        "cart_recovery": _flow([(1, "Your kurti is waiting"),
                                (24, "Size help? Reply here"),
                                (48, "Free shipping today"),
                                (72, "Last call for your cart")]),
        "order_updates": _flow([(0, "Order confirmed"),
                                (24, "Order shipped")]),
        "cod_confirmation": _flow([(0, "Confirm your COD order"),
                                   (6, "Still confirming?")]),
        "reengagement": _flow([(0, "We miss you — new collection"),
                               (168, "A small welcome-back note")]),
    }
    ws["click_to_whatsapp"] = {
        "enabled": True, "ad_budget_inr": 5000, "opt_in_form": True,
        "headline": "Festive kurtis from ₹999 — chat to shop"}
    return ws
