"""TagLab student missions (10 sequential tag-manager jobs, 870 XP).

Definitions are plain serialisable data so the frontend can render the
assignments inbox / brief / live checklist, while grading stays on the
backend: deterministic criteria checked from the submitted container
config plus engine evaluation over the canonical simulated-store event
stream for that task (positive and negative probe events). A correct
guided solution passes every task; the seeded broken container fails
task 8. Simulated educational data only; fictional clothing brand.
"""
import copy

from .taglab_engine import (
    ADS_CONVERSION_ID, CONTAINER_ID, CONVERSION_LABEL, GA4_ID, LABEL,
    canonical_events, preview_container, score_container,
)

XP_SEQUENCE = [50, 60, 60, 80, 70, 100, 100, 120, 80, 150]  # total 870


def _c(key, label, target, section, hint):
    return {"key": key, "label": label, "target": target,
            "section": section, "hint": hint}


def _empty_container(mode="guided"):
    return {"name": "Kavya Clothing — Web", "container_id": CONTAINER_ID,
            "mode": mode, "previewed": False, "published_version": None,
            "consent": {"defaults": {"ad_storage": None,
                                     "analytics_storage": None},
                        "mode": None},
            "builtin_variables": ["Page URL", "Page Hostname", "Page Path",
                                  "Referrer", "Event", "Container ID"],
            "tags": [], "triggers": [], "variables": []}


def _base_container():
    """Starter for later tasks: Task 1 already done (Google tag + linker)."""
    c = _empty_container()
    c["builtin_variables"] += ["Click Text", "Click URL", "Click Classes",
                               "Click ID", "Form ID",
                               "Scroll Depth Threshold"]
    c["variables"] = [{"id": "var-ga4-id", "name": "CONST - GA4 ID",
                       "type": "constant", "value": GA4_ID}]
    c["triggers"] = [
        {"id": "trg-init", "name": "Init - All Pages", "type": "init",
         "conditions": []},
        {"id": "trg-page-view", "name": "PV - All Pages", "type": "page_view",
         "conditions": []},
    ]
    c["tags"] = [
        {"id": "tag-google", "name": "Google - GA4 Config",
         "type": "google_tag", "paused": False,
         "fields": {"destination_id": "{{CONST - GA4 ID}}", "parameters": {}},
         "firing_triggers": ["trg-init"], "exception_triggers": [],
         "consent_required": True},
        {"id": "tag-linker", "name": "Linker - Conversion Linker",
         "type": "conversion_linker", "paused": False,
         "fields": {"parameters": {}},
         "firing_triggers": ["trg-page-view"], "exception_triggers": [],
         "consent_required": True},
    ]
    return c


def broken_container():
    """Seeded mess for Task 8: conversion on All Pages, duplicate Google
    tag, 'Purchase' case mismatch, undefined/wrong DLV key, Custom HTML
    pixel with a script pattern and raw PII, no Conversion Linker."""
    c = _empty_container()
    c["published_version"] = {"name": "v1", "description": ""}
    c["variables"] = [
        {"id": "var-txn", "name": "DLV - ecommerce.transaction_id",
         "type": "data_layer", "key": "ecommerce.transactionId"},
    ]
    c["triggers"] = [
        {"id": "trg-init", "name": "Init - All Pages", "type": "init",
         "conditions": []},
        {"id": "trg-page-view", "name": "PV - All Pages", "type": "page_view",
         "conditions": []},
        {"id": "trg-purchase", "name": "CE - Purchase", "type": "custom_event",
         "event_name": "Purchase", "conditions": []},
    ]
    c["tags"] = [
        {"id": "tag-google-1", "name": "Google - GA4 Config",
         "type": "google_tag", "paused": False,
         "fields": {"destination_id": GA4_ID, "parameters": {}},
         "firing_triggers": ["trg-init"], "exception_triggers": [],
         "consent_required": False},
        {"id": "tag-google-2", "name": "GA4 - Base (copy)",
         "type": "google_tag", "paused": False,
         "fields": {"destination_id": GA4_ID, "parameters": {}},
         "firing_triggers": ["trg-init"], "exception_triggers": [],
         "consent_required": False},
        {"id": "tag-ads", "name": "Ads - Purchase Conversion",
         "type": "ads_conversion", "paused": False,
         "fields": {"conversion_id": ADS_CONVERSION_ID,
                    "conversion_label": CONVERSION_LABEL,
                    "value": 1499, "currency": "INR",
                    "transaction_id": "{{DLV - ecommerce.transaction_id}}",
                    "parameters": {}},
         "firing_triggers": ["trg-page-view"], "exception_triggers": [],
         "consent_required": False},
        {"id": "tag-ga4-purchase", "name": "GA4 - Purchase",
         "type": "ga4_event", "paused": False,
         "fields": {"event_name": "purchase",
                    "parameters": {
                        "transaction_id": "{{DLV - ecommerce.transaction_id}}",
                        "value": 1499, "currency": "INR"}},
         "firing_triggers": ["trg-purchase"], "exception_triggers": [],
         "consent_required": False},
        {"id": "tag-custom", "name": "Custom HTML - Pixel",
         "type": "custom_html", "paused": False,
         "fields": {"html": "<script>pixel('init')</script>",
                    "parameters": {"email": "customer@example.com"}},
         "firing_triggers": ["trg-page-view"], "exception_triggers": [],
         "consent_required": False},
    ]
    return c


def solution_container(mode="guided"):
    """Reference correct container (calibration fixture; not exposed via
    the API). Passes every task; task 10 uses mode='independent'."""
    c = _base_container()
    c["mode"] = mode
    c["previewed"] = True
    c["published_version"] = {
        "name": "v2 - Full tracking plan",
        "description": "GA4 + Ads conversion + lead + purchase + remarketing, "
                       "preview-proven."}
    c["consent"] = {"defaults": {"ad_storage": "denied",
                                 "analytics_storage": "denied"},
                    "mode": "advanced"}
    c["variables"] += [
        {"id": "var-dlv-txn", "name": "DLV - ecommerce.transaction_id",
         "type": "data_layer", "key": "ecommerce.transaction_id"},
        {"id": "var-dlv-value", "name": "DLV - ecommerce.value",
         "type": "data_layer", "key": "ecommerce.value"},
        {"id": "var-dlv-currency", "name": "DLV - ecommerce.currency",
         "type": "data_layer", "key": "ecommerce.currency"},
    ]
    c["triggers"] += [
        {"id": "trg-whatsapp", "name": "Click - WhatsApp",
         "type": "click_links",
         "conditions": [{"variable": "Click URL", "operator": "contains",
                         "value": "wa.me"}]},
        {"id": "trg-cta", "name": "Click - CTA Button", "type": "click_all",
         "conditions": [{"variable": "Click Classes", "operator": "contains",
                         "value": "cta-btn"}]},
        {"id": "trg-lead", "name": "CE - generate_lead",
         "type": "custom_event", "event_name": "generate_lead",
         "conditions": []},
        {"id": "trg-scroll", "name": "Scroll - Blog Depth",
         "type": "scroll_depth", "thresholds": [25, 50, 75, 100],
         "conditions": []},
        {"id": "trg-timer", "name": "Timer - 30s Engaged", "type": "timer",
         "conditions": []},
        {"id": "trg-purchase", "name": "CE - purchase",
         "type": "custom_event", "event_name": "purchase", "conditions": []},
    ]

    def ga4(tag_id, name, event_name, trigger, parameters):
        return {"id": tag_id, "name": name, "type": "ga4_event",
                "paused": False,
                "fields": {"event_name": event_name,
                           "destination_id": "{{CONST - GA4 ID}}",
                           "parameters": parameters},
                "firing_triggers": [trigger], "exception_triggers": [],
                "consent_required": True}

    c["tags"] += [
        ga4("tag-whatsapp", "GA4 - WhatsApp Click", "whatsapp_click",
            "trg-whatsapp", {"link_url": "{{Click URL}}",
                             "link_text": "{{Click Text}}"}),
        ga4("tag-cta", "GA4 - CTA Click", "cta_click", "trg-cta",
            {"button_text": "{{Click Text}}",
             "button_classes": "{{Click Classes}}"}),
        ga4("tag-lead", "GA4 - Generate Lead", "generate_lead", "trg-lead",
            {"form_id": "lead-form", "lead_source": "enquiry-page"}),
        ga4("tag-scroll", "GA4 - Scroll", "scroll", "trg-scroll",
            {"percent_scrolled": "{{Scroll Depth Threshold}}"}),
        ga4("tag-engaged", "GA4 - Engaged Reader", "engaged_reader",
            "trg-timer", {"engagement_seconds": 30}),
        ga4("tag-purchase", "GA4 - Purchase", "purchase", "trg-purchase",
            {"transaction_id": "{{DLV - ecommerce.transaction_id}}",
             "value": "{{DLV - ecommerce.value}}",
             "currency": "{{DLV - ecommerce.currency}}"}),
        {"id": "tag-ads", "name": "Ads - Purchase Conversion",
         "type": "ads_conversion", "paused": False,
         "fields": {"conversion_id": ADS_CONVERSION_ID,
                    "conversion_label": CONVERSION_LABEL,
                    "value": "{{DLV - ecommerce.value}}",
                    "currency": "{{DLV - ecommerce.currency}}",
                    "transaction_id": "{{DLV - ecommerce.transaction_id}}",
                    "parameters": {}},
         "firing_triggers": ["trg-purchase"], "exception_triggers": [],
         "consent_required": True},
        {"id": "tag-remarketing", "name": "Remarketing - All Visitors",
         "type": "remarketing", "paused": False,
         "fields": {"conversion_id": ADS_CONVERSION_ID,
                    "conversion_label": CONVERSION_LABEL, "parameters": {}},
         "firing_triggers": ["trg-page-view"], "exception_triggers": [],
         "consent_required": True},
    ]
    return c


_CLIENT = "Kavya, owner of a fictional Coimbatore clothing store"
TASKS = [
    {"id": 1, "slug": "install-google-tag", "xp": 50, "mode": "guided",
     "title": "Install the container + Google tag",
     "client": _CLIENT,
     "brief": "Kavya's store has no measurement at all. Create the web "
              "container, store the GA4 ID in a Constant variable, fire "
              "the Google tag on Initialization and the Conversion Linker "
              "on All Pages, then prove both in Preview.",
     "objective": "Google tag (GA4 ID via Constant) on Initialization + "
                  "Conversion Linker on All Pages, preview-proven.",
     "starter_container": _empty_container(),
     "criteria": [
         _c("google_tag", "Exactly one Google tag with the GA4 destination",
            "1 Google tag -> G-TAGLAB123", "tags",
            "Tags > New > Google tag; destination is the GA4 ID."),
         _c("constant_ga4", "GA4 ID stored in a Constant variable and referenced",
            "{{CONST - GA4 ID}}", "variables",
            "Variables > New > Constant with the GA4 ID, then reference it "
            "in the Google tag destination."),
         _c("google_on_init", "Google tag fires on Initialization",
            "Initialization trigger", "triggers",
            "Triggering: Initialization - All Pages, so it loads first."),
         _c("linker_all_pages", "Conversion Linker fires on All Pages",
            "Page View trigger", "tags",
            "Tags > New > Conversion Linker, trigger Page View - All Pages."),
         _c("preview_fires", "Preview shows the Google tag firing once per page load",
            "Fires on Initialization, never twice on one event", "preview",
            "Run Preview on the simulated store and check the timeline."),
         _c("previewed", "Preview was run before finishing",
            "Previewed = yes", "preview", "Click Preview and connect."),
         _c("no_critical", "Zero critical failures", "0 critical", "preview",
            "Fix anything flagged critical in Preview."),
     ]},
    {"id": 2, "slug": "whatsapp-click", "xp": 60, "mode": "guided",
     "title": "Track the WhatsApp click",
     "client": _CLIENT,
     "brief": "Half of Kavya's orders start as a WhatsApp chat. Enable the "
              "click built-in variables, build a Just Links trigger for "
              "wa.me links and send a GA4 whatsapp_click event with the "
              "link_url. It must not fire on other clicks.",
     "objective": "GA4 whatsapp_click fires only on the WhatsApp link.",
     "starter_container": _base_container(),
     "criteria": [
         _c("click_builtins", "Click built-in variables enabled (Click URL)",
            "Click URL enabled", "variables",
            "Variables > Configure > tick Click URL, Click Text, Click Classes."),
         _c("whatsapp_trigger", "Just Links trigger filtered to wa.me",
            "Click URL contains wa.me", "triggers",
            "Triggers > New > Click - Just Links, condition Click URL "
            "contains wa.me."),
         _c("fires_whatsapp", "whatsapp_click fires on the WhatsApp click",
            "Fires once on wa.me click", "preview",
            "Preview: click the WhatsApp button on the simulated store."),
         _c("not_other_clicks", "whatsapp_click does not fire on other clicks",
            "0 fires on other clicks", "preview",
            "Tighten the trigger condition if it fires elsewhere."),
         _c("link_url_param", "link_url parameter carries the clicked URL",
            "link_url contains wa.me", "variables",
            "Add event parameter link_url = {{Click URL}}."),
         _c("no_critical", "Zero critical failures", "0 critical", "preview",
            "Fix anything flagged critical in Preview."),
     ]},
    {"id": 3, "slug": "cta-clicks", "xp": 60, "mode": "guided",
     "title": "CTA button clicks (no unfiltered All Clicks)",
     "client": _CLIENT,
     "brief": "Track the Shop Now CTA button. Buttons are not links, so "
              "this needs All Elements — but an unfiltered All Clicks "
              "trigger fires on everything and fails. Filter by Click "
              "Classes and send button_text from Click Text.",
     "objective": "GA4 cta_click fires only on CTA buttons, with button_text.",
     "starter_container": _base_container(),
     "criteria": [
         _c("cta_trigger_filtered", "All Elements trigger filtered by Click Classes/Text",
            "Conditioned click_all trigger", "triggers",
            "Triggers > New > Click - All Elements, condition Click "
            "Classes contains cta-btn."),
         _c("fires_cta", "cta_click fires on the Shop Now button",
            "Fires on CTA click", "preview",
            "Preview: click Shop Now on the simulated store."),
         _c("not_other_clicks", "cta_click does not fire on other clicks",
            "0 fires on other clicks", "preview",
            "An unfiltered trigger fires everywhere — add the condition."),
         _c("button_text_param", "button_text parameter resolves to the button label",
            "button_text = Shop Now", "variables",
            "Add event parameter button_text = {{Click Text}}."),
         _c("no_critical", "Zero critical failures", "0 critical", "preview",
            "Fix anything flagged critical in Preview."),
     ]},
    {"id": 4, "slug": "lead-form-ajax", "xp": 80, "mode": "guided",
     "title": "Lead form: the AJAX lesson",
     "client": _CLIENT,
     "brief": "The enquiry form is AJAX — it never does a native submit, "
              "so a Form Submission trigger silently never fires. Diagnose "
              "it in the Preview timeline and switch to the Custom Event "
              "the site pushes: generate_lead.",
     "objective": "GA4 generate_lead fires on the Custom Event, not on "
                  "native form submit.",
     "starter_container": _base_container(),
     "criteria": [
         _c("custom_event_trigger", "Custom Event trigger for generate_lead",
            "CE - generate_lead", "triggers",
            "Triggers > New > Custom Event, event name generate_lead "
            "(exact, case-sensitive)."),
         _c("fires_lead", "generate_lead tag fires when the site pushes it",
            "Fires on generate_lead", "preview",
            "Preview: submit the enquiry form and watch the timeline."),
         _c("not_form_submit", "Lead tag does not rely on Form Submission",
            "No form_submit trigger on the lead tag", "triggers",
            "Remove the Form Submission trigger — AJAX forms need the "
            "Custom Event."),
         _c("no_critical", "Zero critical failures", "0 critical", "preview",
            "Fix anything flagged critical in Preview."),
     ]},
    {"id": 5, "slug": "scroll-engagement", "xp": 70, "mode": "guided",
     "title": "Scroll depth + engaged reader",
     "client": _CLIENT,
     "brief": "Kavya's blog should prove engagement. Add Scroll Depth at "
              "25/50/75/100 with the threshold as a parameter, plus a "
              "30-second Timer sending engaged_reader.",
     "objective": "GA4 scroll at every threshold + engaged_reader on timer.",
     "starter_container": _base_container(),
     "criteria": [
         _c("scroll_thresholds", "Scroll Depth trigger at 25/50/75/100",
            "Thresholds 25, 50, 75, 100", "triggers",
            "Triggers > New > Scroll Depth, tick 25/50/75/100%."),
         _c("scroll_fires", "scroll event fires at the thresholds",
            ">= 3 threshold fires", "preview",
            "Preview: scroll the blog page to the bottom."),
         _c("threshold_param", "Threshold sent as an event parameter",
            "percent_scrolled resolves", "variables",
            "Enable Scroll Depth Threshold and pass it as a parameter."),
         _c("engaged_reader", "engaged_reader fires on the 30s timer",
            "Timer trigger -> engaged_reader", "triggers",
            "Triggers > New > Timer (30s) on a GA4 engaged_reader tag."),
         _c("no_critical", "Zero critical failures", "0 critical", "preview",
            "Fix anything flagged critical in Preview."),
     ]},
    {"id": 6, "slug": "ecommerce-datalayer", "xp": 100, "mode": "guided",
     "title": "Ecommerce dataLayer: the purchase event",
     "client": _CLIENT,
     "brief": "The thank-you page pushes purchase with ecommerce "
              "transaction_id / value / currency. Read them with Data "
              "Layer Variables (dot notation) and send a GA4 purchase "
              "event carrying all three. Event names are case-sensitive.",
     "objective": "GA4 purchase fires once with transaction_id, value, currency.",
     "starter_container": _base_container(),
     "criteria": [
         _c("dlv_transaction", "Data Layer Variable for ecommerce.transaction_id",
            "DLV key ecommerce.transaction_id", "variables",
            "Variables > New > Data Layer Variable, key "
            "ecommerce.transaction_id."),
         _c("dlv_value", "Data Layer Variable for ecommerce.value",
            "DLV key ecommerce.value", "variables",
            "Key ecommerce.value (dot notation into the merged model)."),
         _c("dlv_currency", "Data Layer Variable for ecommerce.currency",
            "DLV key ecommerce.currency", "variables",
            "Key ecommerce.currency."),
         _c("purchase_trigger", "Custom Event trigger named exactly purchase",
            "CE - purchase", "triggers",
            "Event name purchase, lowercase — Purchase will never match."),
         _c("purchase_fires_once", "GA4 purchase fires exactly once",
            "1 fire", "preview",
            "Preview: complete an order on the simulated store."),
         _c("purchase_params", "value / currency / transaction_id resolved",
            "1499 / INR / ORD-1042", "variables",
            "Pass all three DLVs as purchase event parameters."),
         _c("no_critical", "Zero critical failures", "0 critical", "preview",
            "Duplicate purchase or PII parameters are critical."),
     ]},
    {"id": 7, "slug": "ads-conversion", "xp": 100, "mode": "guided",
     "title": "Google Ads conversion (feeds AdLab)",
     "client": _CLIENT,
     "brief": "Now the money tag: Google Ads Conversion with the correct "
              "Conversion ID + Label, value and transaction_id from the "
              "dataLayer, firing only on purchase — with the Conversion "
              "Linker verified. This is the conversion AdLab optimises.",
     "objective": "Ads conversion fires once on purchase, linker present, "
                  "no duplicates.",
     "starter_container": _base_container(),
     "criteria": [
         _c("ads_id_label", "Ads tag has the correct Conversion ID + Label",
            "123456789 + label", "tags",
            "Use the Conversion ID and Label from the scenario."),
         _c("ads_trigger_purchase", "Ads tag fires on the purchase Custom Event only",
            "CE - purchase, never Page View", "triggers",
            "A conversion on All Pages counts every visitor as a buyer."),
         _c("ads_fires_once", "Ads conversion fires exactly once, on purchase",
            "1 fire with value + transaction_id", "preview",
            "Preview: place an order and check the conversion tag."),
         _c("linker_present", "Conversion Linker present on All Pages",
            "Linker on Page View", "tags",
            "Without the linker, Ads conversions undercount."),
         _c("txn_from_dlv", "transaction_id comes from a Data Layer Variable",
            "{{DLV - ecommerce.transaction_id}}", "variables",
            "Reference the DLV so every order de-duplicates by ID."),
         _c("no_critical", "Zero critical failures", "0 critical", "preview",
            "Missing linker / duplicate / all-pages conversion are critical."),
     ]},
    {"id": 8, "slug": "fix-broken-container", "xp": 120, "mode": "guided",
     "title": "Fix the broken container",
     "client": "New client handover — container in trouble",
     "brief": "You inherited this container: conversion on All Pages, a "
              "duplicate Google tag, a 'Purchase' case mismatch, a wrong "
              "dataLayer key and a Custom HTML pixel sending raw email. "
              "Diagnose in Preview, fix everything, publish a clean "
              "named version.",
     "objective": "Zero critical failures, purchase tracking working, "
                  "clean published version.",
     "starter_container": broken_container(),
     "criteria": [
         _c("zero_critical", "Zero critical failures", "0 critical", "preview",
            "Work through every critical flag in Preview."),
         _c("one_google", "Exactly one Google tag", "1 Google tag", "tags",
            "Delete or pause the duplicate Google tag."),
         _c("conversion_only_purchase", "Conversion fires only on purchase, once",
            "1 fire on purchase", "preview",
            "Move the Ads tag to the purchase Custom Event."),
         _c("purchase_case_fixed", "purchase event name fixed (lowercase) and firing",
            "CE - purchase fires GA4 purchase", "triggers",
            "Custom Event names are case-sensitive: purchase, not Purchase."),
         _c("no_pii_custom_html", "No Custom HTML script / raw PII",
            "Pixel removed or replaced", "tags",
            "Remove the Custom HTML pixel; never send raw email."),
         _c("dlv_fixed", "Data Layer Variable keys correct, nothing undefined",
            "ecommerce.transaction_id", "variables",
            "Fix the DLV key to ecommerce.transaction_id (dot notation)."),
         _c("previewed_published", "Previewed, then published a named version",
            "Named + described version", "publish",
            "Preview first, then Submit with a name and description."),
     ]},
    {"id": 9, "slug": "consent-mode", "xp": 80, "mode": "guided",
     "title": "Consent mode: denied by default",
     "client": _CLIENT,
     "brief": "Set consent defaults to denied for ad_storage and "
              "analytics_storage, choose basic or advanced mode, and put "
              "the additional consent check on the Ads tag. Before the "
              "banner choice, tags must be blocked (basic) or modelled "
              "(advanced); after Accept they fire normally.",
     "objective": "Denied defaults, correct firing before/after Accept.",
     "starter_container": _base_container(),
     "criteria": [
         _c("defaults_denied", "Consent defaults denied (ad + analytics)",
            "denied / denied", "consent",
            "Consent settings: defaults denied until the visitor chooses."),
         _c("consent_mode_set", "Consent mode chosen (basic or advanced)",
            "basic or advanced", "consent",
            "Basic blocks tags; advanced sends modelled cookieless pings."),
         _c("blocked_or_modelled", "Before Accept: blocked or modelled, never normal",
            "No normal fire while denied", "preview",
            "Preview with the banner unanswered, then check the timeline."),
         _c("fires_after_accept", "After Accept: GA4 + Ads tags fire normally",
            "Fires after consent granted", "preview",
            "Accept the banner in Preview and complete an order."),
         _c("ads_consent_required", "Additional consent check on the Ads tag",
            "consent_required on Ads conversion", "tags",
            "Tag > Advanced > Consent settings: require ad_storage."),
         _c("no_critical", "Zero critical failures", "0 critical", "preview",
            "Fix anything flagged critical in Preview."),
     ]},
    {"id": 10, "slug": "capstone-tracking-plan", "xp": 150,
     "mode": "independent",
     "title": "Capstone: full tracking plan, independent",
     "client": _CLIENT,
     "brief": "Final task, empty container, no template: build the whole "
              "tracking plan in Independent mode — GA4, Ads conversion, "
              "lead, purchase, remarketing, consent defaults denied, "
              "naming convention, preview proof for every tag and a named "
              "published version. Score 85+ with zero critical failures.",
     "objective": "Independent container scoring 85+, zero critical.",
     "starter_container": _empty_container(mode="independent"),
     "criteria": [
         _c("independent", "Built in Independent mode", "Independent", "mode",
            "Switch to Independent and build from the empty container."),
         _c("rubric_85", "Rubric score at least 85/100", ">= 85", "preview",
            "Every rubric area matters: tag, trigger, variables, preview, "
            "publish, consent."),
         _c("zero_critical", "Zero critical failures", "0 critical", "preview",
            "No all-pages conversion, duplicates, PII or script tags."),
         _c("all_tag_types", "Google + GA4 + Ads + Linker + Remarketing present",
            "All 5 tag types", "tags", "Complete the full tracking plan."),
         _c("lead_and_purchase", "Lead and purchase events both firing",
            "generate_lead + purchase fire", "preview",
            "Preview the enquiry form and a full order."),
         _c("naming", "Naming convention used (GA4 - ..., DLV - ..., CE - ...)",
            ">= 70% named by convention", "variables",
            "Rename tags/triggers/variables to the convention."),
         _c("previewed_published", "Previewed, then published a named version",
            "Named + described version", "publish",
            "Publishing without preview in Independent mode is critical."),
         _c("consent_defaults", "Consent defaults denied with a mode chosen",
            "denied + basic/advanced", "consent",
            "Denied defaults until the banner choice."),
     ]},
]

TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def public_tasks(progress=None):
    """Tasks + per-task status/progress. progress: {task_id: entry} from
    stored grading runs (passed / best_score / attempts / xp)."""
    progress = progress or {}
    tasks = []
    for task in TASKS:
        entry = progress.get(task["id"], {})
        passed = bool(entry.get("passed"))
        unlocked = task["id"] == 1 or bool(
            progress.get(task["id"] - 1, {}).get("passed"))
        status = "passed" if passed else ("available" if unlocked else "locked")
        tasks.append({**copy.deepcopy(task), "status": status,
                      "xp_earned": task["xp"] if passed else 0,
                      "progress": {
                          "attempts": entry.get("attempts", 0),
                          "best_score": entry.get("best_score", 0),
                          "passed": passed,
                          "xp_earned": task["xp"] if passed else 0}})
    return {"label": LABEL, "simulator_name": "TagLab Simulator",
            "total_xp": TOTAL_XP, "tasks": tasks,
            "progress": [progress[k] for k in sorted(progress)],
            "xp_earned": sum(t["xp_earned"] for t in tasks),
            "passed_count": sum(1 for t in tasks if t["status"] == "passed")}


# ------------------------------------------------------------- grading logic
class _Analysis:
    def __init__(self, container, task_id):
        self.c = container if isinstance(container, dict) else {}
        self.preview = preview_container(self.c, canonical_events(task_id))
        self.timeline = self.preview["timeline"]
        self.critical = self.preview["critical_failures"]
        self.triggers = {str(t.get("id")): t
                         for t in self.c.get("triggers") or []
                         if isinstance(t, dict)}
        self.tags = [t for t in self.c.get("tags") or []
                     if isinstance(t, dict) and not t.get("paused")]

    def tags_of(self, tag_type):
        return [t for t in self.tags if t.get("type") == tag_type]

    def ga4_named(self, event_name):
        return [t for t in self.tags_of("ga4_event")
                if (t.get("fields") or {}).get("event_name") == event_name]

    def trigger_types(self, tag):
        return [self.triggers[str(t)].get("type")
                for t in tag.get("firing_triggers") or []
                if str(t) in self.triggers]

    def tag_triggers(self, tag):
        return [self.triggers[str(t)] for t in tag.get("firing_triggers") or []
                if str(t) in self.triggers]

    def fired(self, tag_type=None, event_name=None, ga4_event=None):
        out = []
        for entry in self.timeline:
            for f in entry["tags_fired"]:
                if tag_type and f["type"] != tag_type:
                    continue
                if event_name and entry["event_name"] != event_name:
                    continue
                if ga4_event and (f["resolved_fields"].get("event_name")
                                  != ga4_event):
                    continue
                out.append((entry, f))
        return out

    def no_critical(self):
        return (not self.critical, len(self.critical))


def _checkers(a):
    """key -> (met, achieved). Keys are unique per task where reused with
    the same meaning; task-specific variants are keyed by task in grade."""
    c = a.c
    google = a.tags_of("google_tag")
    linker = a.tags_of("conversion_linker")
    ads = a.tags_of("ads_conversion")
    constants = {v.get("name"): v for v in c.get("variables") or []
                 if isinstance(v, dict) and v.get("type") == "constant"}
    ga4_const = [n for n, v in constants.items()
                 if str(v.get("value") or "") == GA4_ID]
    google_dest = " ".join(str((t.get("fields") or {}).get("destination_id")
                               or "") for t in google)
    dlv_keys = {str(v.get("key") or "") for v in c.get("variables") or []
                if isinstance(v, dict) and v.get("type") == "data_layer"}
    whatsapp_fired = a.fired(ga4_event="whatsapp_click")
    cta_fired = a.fired(ga4_event="cta_click")
    lead_fired = a.fired(ga4_event="generate_lead")
    scroll_fired = a.fired(ga4_event="scroll")
    purchase_ga4 = a.fired(ga4_event="purchase")
    ads_fired = a.fired(tag_type="ads_conversion")
    version = c.get("published_version") or {}
    consent = c.get("consent") or {}
    defaults = consent.get("defaults") or {}

    def param(fired_list, *keys):
        for _, f in fired_list:
            params = f["resolved_fields"].get("parameters") or {}
            for key in keys:
                if params.get(key) not in (None, ""):
                    return params[key]
        return None

    purchase_params = {}
    for _, f in purchase_ga4 + ads_fired:
        fields = f["resolved_fields"]
        merged = {**(fields.get("parameters") or {}),
                  **{k: fields.get(k) for k in
                     ("value", "currency", "transaction_id")
                     if fields.get(k) not in (None, "")}}
        for key in ("value", "currency", "transaction_id"):
            if merged.get(key) not in (None, ""):
                purchase_params[key] = merged[key]

    rubric = score_container(c, canonical_events())["rubric"]
    named_total = sum(len(c.get(k) or []) for k in
                      ("tags", "triggers", "variables"))
    from .taglab_engine import _NAMING
    named = sum(1 for k in ("tags", "triggers", "variables")
                for x in c.get(k) or []
                if isinstance(x, dict) and _NAMING.match(str(x.get("name") or "")))

    # Consent task: split timeline at the banner Accept.
    accept_at = next((e["index"] for e in a.timeline
                      if e["event"]["type"] == "consent_update"), None)
    before = [f for e in a.timeline if accept_at is not None
              and e["index"] < accept_at for f in e["tags_fired"]
              if f["type"] in ("google_tag", "ga4_event", "ads_conversion",
                               "remarketing", "conversion_linker")]
    after_ga4 = [f for e in a.timeline if accept_at is not None
                 and e["index"] > accept_at for f in e["tags_fired"]
                 if f["type"] == "ga4_event" and not f.get("modelled")]
    after_ads = [f for e in a.timeline if accept_at is not None
                 and e["index"] > accept_at for f in e["tags_fired"]
                 if f["type"] == "ads_conversion" and not f.get("modelled")]

    return {
        "google_tag": (len(google) == 1 and (GA4_ID in google_dest
                                             or "{{" in google_dest),
                       len(google)),
        "one_google": (len(google) == 1, len(google)),
        "constant_ga4": (bool(ga4_const) and any(
            "{{" + n + "}}" in google_dest for n in ga4_const),
            ga4_const[0] if ga4_const else None),
        "google_on_init": (any("init" in a.trigger_types(t) for t in google),
                           [a.trigger_types(t) for t in google]),
        "linker_all_pages": (bool(linker) and any(
            set(a.trigger_types(t)) & {"page_view", "init"} for t in linker),
            len(linker)),
        "linker_present": (bool(linker) and any(
            set(a.trigger_types(t)) & {"page_view", "init"} for t in linker),
            len(linker)),
        "preview_fires": (bool(a.fired(tag_type="google_tag")) and all(
            sum(1 for f in e["tags_fired"] if f["type"] == "google_tag") <= 1
            for e in a.timeline),
            len(a.fired(tag_type="google_tag"))),
        "previewed": (bool(c.get("previewed")), bool(c.get("previewed"))),
        "no_critical": a.no_critical(),
        "zero_critical": a.no_critical(),
        "click_builtins": ("Click URL" in (c.get("builtin_variables") or []),
                           c.get("builtin_variables") or []),
        "whatsapp_trigger": (any(
            t.get("type") == "click_links" and any(
                cond.get("variable") == "Click URL"
                and cond.get("operator") == "contains"
                and "wa.me" in str(cond.get("value") or "")
                for cond in t.get("conditions") or [])
            for tag in a.ga4_named("whatsapp_click")
            for t in a.tag_triggers(tag)), "click_links + wa.me"),
        "fires_whatsapp": (len(whatsapp_fired) >= 1, len(whatsapp_fired)),
        "fires_cta": (len(cta_fired) >= 1, len(cta_fired)),
        "link_url_param": ("wa.me" in str(param(whatsapp_fired, "link_url")
                                          or ""),
                           param(whatsapp_fired, "link_url")),
        "cta_trigger_filtered": (any(
            t.get("type") == "click_all" and t.get("conditions")
            for tag in a.ga4_named("cta_click") for t in a.tag_triggers(tag)),
            "conditioned click_all"),
        "button_text_param": (param(cta_fired, "button_text") == "Shop Now",
                              param(cta_fired, "button_text")),
        "custom_event_trigger": (any(
            t.get("type") == "custom_event"
            and t.get("event_name") == "generate_lead"
            for tag in a.ga4_named("generate_lead")
            for t in a.tag_triggers(tag)), "CE - generate_lead"),
        "fires_lead": (len(lead_fired) >= 1, len(lead_fired)),
        "not_form_submit": (bool(a.ga4_named("generate_lead")) and not any(
            "form_submit" in a.trigger_types(t)
            for t in a.ga4_named("generate_lead"))
            and not any(e["event"]["type"] == "form_submit"
                        for e, _ in lead_fired), "custom event only"),
        "scroll_thresholds": (any(
            t.get("type") == "scroll_depth"
            and {25, 50, 75, 100} <= set(t.get("thresholds") or [])
            for t in a.triggers.values()), "25/50/75/100"),
        "scroll_fires": (len(scroll_fired) >= 3, len(scroll_fired)),
        "threshold_param": (param(scroll_fired, "percent_scrolled",
                                  "scroll_threshold", "threshold")
                            in (25, 50, 75, 100, "25", "50", "75", "100"),
                            param(scroll_fired, "percent_scrolled",
                                  "scroll_threshold", "threshold")),
        "engaged_reader": (bool(a.fired(ga4_event="engaged_reader")),
                           len(a.fired(ga4_event="engaged_reader"))),
        "dlv_transaction": ("ecommerce.transaction_id" in dlv_keys,
                            sorted(dlv_keys)),
        "dlv_value": ("ecommerce.value" in dlv_keys, sorted(dlv_keys)),
        "dlv_currency": ("ecommerce.currency" in dlv_keys, sorted(dlv_keys)),
        "purchase_trigger": (any(
            t.get("type") == "custom_event"
            and t.get("event_name") == "purchase"
            for tag in a.ga4_named("purchase") + ads
            for t in a.tag_triggers(tag)), "CE - purchase"),
        "purchase_case_fixed": (bool(purchase_ga4) and any(
            t.get("type") == "custom_event"
            and t.get("event_name") == "purchase"
            for tag in a.ga4_named("purchase") for t in a.tag_triggers(tag)),
            len(purchase_ga4)),
        "purchase_fires_once": (len(purchase_ga4) == 1, len(purchase_ga4)),
        "purchase_params": (str(purchase_params.get("value")) in ("1499", "1499.0")
                            and purchase_params.get("currency") == "INR"
                            and purchase_params.get("transaction_id") == "ORD-1042",
                            purchase_params),
        "ads_id_label": (bool(ads) and all(
            str((t.get("fields") or {}).get("conversion_id") or "")
            .replace("AW-", "") == ADS_CONVERSION_ID
            and (t.get("fields") or {}).get("conversion_label")
            == CONVERSION_LABEL for t in ads), len(ads)),
        "ads_trigger_purchase": (bool(ads) and all(
            "custom_event" in a.trigger_types(t)
            and not (set(a.trigger_types(t)) & {"consent_init", "init",
                                                "page_view", "dom_ready",
                                                "window_loaded"})
            for t in ads), [a.trigger_types(t) for t in ads]),
        "ads_fires_once": (len(ads_fired) == 1
                           and ads_fired[0][0]["event_name"] == "purchase",
                           len(ads_fired)),
        "conversion_only_purchase": (
            len(ads_fired) == 1
            and ads_fired[0][0]["event_name"] == "purchase",
            len(ads_fired)),
        "txn_from_dlv": (any(
            "{{" in str((t.get("fields") or {}).get("transaction_id") or "")
            for t in ads),
            [(t.get("fields") or {}).get("transaction_id") for t in ads]),
        "no_pii_custom_html": (
            "pii_in_parameters" not in a.critical
            and "custom_html_script" not in a.critical,
            [x for x in a.critical
             if x in ("pii_in_parameters", "custom_html_script")]),
        "dlv_fixed": ("ecommerce.transaction_id" in dlv_keys
                      and not any(w.startswith("undefined_variable")
                                  for w in a.preview["warnings"]),
                      sorted(dlv_keys)),
        "previewed_published": (bool(c.get("previewed"))
                                and bool(version.get("name"))
                                and bool(version.get("description")),
                                version.get("name")),
        "defaults_denied": (defaults.get("ad_storage") == "denied"
                            and defaults.get("analytics_storage") == "denied",
                            defaults),
        "consent_defaults": (defaults.get("ad_storage") == "denied"
                             and defaults.get("analytics_storage") == "denied"
                             and consent.get("mode") in ("basic", "advanced"),
                             defaults),
        "consent_mode_set": (consent.get("mode") in ("basic", "advanced"),
                             consent.get("mode")),
        "blocked_or_modelled": (all(f.get("modelled") for f in before),
                                f"{len(before)} fired before Accept, "
                                f"{sum(1 for f in before if f.get('modelled'))} modelled"),
        "fires_after_accept": (bool(after_ga4) and bool(after_ads),
                               f"ga4={len(after_ga4)} ads={len(after_ads)}"),
        "ads_consent_required": (bool(ads) and all(
            t.get("consent_required") for t in ads), len(ads)),
        "independent": (c.get("mode") == "independent", c.get("mode")),
        "rubric_85": (rubric["total"] >= 85, rubric["total"]),
        "all_tag_types": (all(a.tags_of(t) for t in
                              ("google_tag", "ga4_event", "ads_conversion",
                               "conversion_linker", "remarketing")),
                          sorted({t.get("type") for t in a.tags})),
        "lead_and_purchase": (bool(lead_fired) and bool(purchase_ga4),
                              f"lead={len(lead_fired)} "
                              f"purchase={len(purchase_ga4)}"),
        "naming": (named_total > 0 and named / named_total >= 0.7,
                   f"{named}/{named_total}"),
    }


def grade_task(task_id, container, events=None):
    """Deterministic grading. Returns report dict or None for unknown task.

    Criteria are checked against the canonical probe stream for the task
    (so a correct container passes even if the student's own preview
    clicks were partial); submitted events are echoed through the preview
    result when provided. Passed = every criterion met + zero critical.
    """
    task = TASK_BY_ID.get(int(task_id)) if str(task_id).isdigit() else None
    if task is None:
        return None
    container = container if isinstance(container, dict) else {}
    analysis = _Analysis(container, task["id"])
    checks = _checkers(analysis)
    # not_other_clicks means something different in tasks 2 and 3.
    if task["id"] == 2:
        count = len(analysis.fired(ga4_event="whatsapp_click"))
        checks["not_other_clicks"] = (count == 1, count)
    elif task["id"] == 3:
        count = len(analysis.fired(ga4_event="cta_click"))
        checks["not_other_clicks"] = (count == 1, count)
    criteria = []
    for spec in task["criteria"]:
        met, achieved = checks.get(spec["key"], (False, None))
        criteria.append({
            "key": spec["key"], "label": spec["label"],
            "section": spec["section"], "hint": spec["hint"],
            "target": spec["target"], "achieved": achieved,
            "met": bool(met), "passed": bool(met),
            "feedback": "Done." if met else spec["hint"],
        })
    met_count = sum(1 for c in criteria if c["met"])
    passed = met_count == len(criteria) and not analysis.critical
    submitted_preview = preview_container(container, events) if events else None
    return {
        "task_id": task["id"], "slug": task["slug"], "title": task["title"],
        "passed": passed,
        "score": round(100 * met_count / len(criteria)) if criteria else 0,
        "xp": task["xp"],
        "xp_earned": task["xp"] if passed else 0,
        "xp_awarded": task["xp"] if passed else 0,
        "criteria": criteria,
        "critical_failures": analysis.critical,
        "critical_failure_details": analysis.preview["critical_failure_details"],
        "warnings": analysis.preview["warnings"],
        "rubric": score_container(container, canonical_events())["rubric"],
        "timeline": analysis.timeline,
        "submitted_timeline": (submitted_preview or {}).get("timeline"),
        "next_task_id": task["id"] + 1
        if passed and task["id"] < len(TASKS) else None,
        "message": (f"Task passed — +{task['xp']} XP. "
                    + (f"Task {task['id'] + 1} unlocked."
                       if task["id"] < len(TASKS)
                       else "All 10 TagLab tasks complete!"))
                   if passed else
                   f"{met_count}/{len(criteria)} criteria met. "
                   "Fix the items below and retry.",
    }
