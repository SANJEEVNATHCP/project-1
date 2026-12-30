"""TagLab Simulator engine — deterministic, server-side, pure function.

Workflow-clone of a tag manager console for teaching only: own "TagLab
Simulator" branding, simulated educational data, fictional container and
measurement IDs, no real account, no I/O, no randomness, no wall-clock and
Custom HTML is NEVER executed (static pattern checks only).

Contract (frontend built in parallel to exactly this):

Container config JSON:
    {name, container_id, mode:"guided"|"independent", previewed:bool,
     published_version:{name,description}|null,
     consent:{defaults:{ad_storage,analytics_storage},
              mode:"basic"|"advanced"},
     builtin_variables:[names],
     tags:[{id,name,type,paused,fields:{destination_id,event_name,
            conversion_id,conversion_label,value,currency,transaction_id,
            parameters:{k:v}},firing_triggers:[ids],
           exception_triggers:[ids],consent_required:bool}],
     triggers:[{id,name,type,event_name,thresholds:[25,50,75,100],
                conditions:[{variable,operator,value}]}],
     variables:[{id,name,type,key,value,default,rows:[{input,output}],
                 input_variable}]}

Field values may contain {{Variable Name}} references resolved at event time.

preview_container(container, events) -> {timeline, critical_failures,
    critical_failure_details, warnings}
score_container(container, events)   -> preview result + rubric /100,
    mastery, feedback.  Rubric areas: tag 20, trigger 25, variables 20,
    preview 15, publish 10, consent_safety 10 (total 100). Mastery is
    total >= 70 with zero critical failures (same rule as AdLab).
"""
import copy
import re
from urllib.parse import parse_qs, urlparse

LABEL = "SIMULATED educational data — not a real tag manager account"
ENGINE_VERSION = "taglab-engine-v1"
CONTAINER_ID = "GTM-TAGLAB1"
GA4_ID = "G-TAGLAB123"
ADS_ID = "AW-123456789"
ADS_CONVERSION_ID = "123456789"
CONVERSION_LABEL = "taglabPurchase01"
AOV_INR = 1499
BRAND = "Kavya Clothing (fictional Coimbatore clothing store)"
SITE_HOST = "kavya-clothing.example.test"

TAG_TYPES = [
    {"id": "google_tag", "label": "Google tag",
     "description": "Base tag for Google destinations (GA4 / Ads). Fire on Initialization."},
    {"id": "ga4_event", "label": "GA4 Event",
     "description": "Send one event plus parameters to GA4."},
    {"id": "ads_conversion", "label": "Google Ads Conversion",
     "description": "Record an Ads conversion: ID + label + value + transaction_id."},
    {"id": "conversion_linker", "label": "Conversion Linker",
     "description": "Stores ad click info in first-party cookies. Fire on All Pages."},
    {"id": "remarketing", "label": "Google Ads Remarketing",
     "description": "Build remarketing audiences from page / product views."},
    {"id": "custom_html", "label": "Custom HTML",
     "description": "Arbitrary HTML/JS. Powerful and dangerous; last resort, never executed here."},
]
TRIGGER_TYPES = [
    {"id": "consent_init", "label": "Consent Initialization", "group": "Page View",
     "description": "Before everything; consent defaults only."},
    {"id": "init", "label": "Initialization", "group": "Page View",
     "description": "Before all except consent; the Google tag lives here."},
    {"id": "page_view", "label": "Page View", "group": "Page View",
     "description": "Page starts loading (All Pages when unfiltered)."},
    {"id": "dom_ready", "label": "DOM Ready", "group": "Page View",
     "description": "HTML parsed."},
    {"id": "window_loaded", "label": "Window Loaded", "group": "Page View",
     "description": "All page resources loaded."},
    {"id": "click_all", "label": "Click — All Elements", "group": "Click",
     "description": "Any click; needs tight filter conditions."},
    {"id": "click_links", "label": "Click — Just Links", "group": "Click",
     "description": "Only link (<a>) clicks: outbound, tel:, wa.me, downloads."},
    {"id": "form_submit", "label": "Form Submission", "group": "User Engagement",
     "description": "Native form submit only; fails on AJAX forms (use Custom Event)."},
    {"id": "scroll_depth", "label": "Scroll Depth", "group": "User Engagement",
     "description": "Fires once per threshold (25/50/75/100%) per page."},
    {"id": "element_visibility", "label": "Element Visibility", "group": "User Engagement",
     "description": "Element becomes visible on screen."},
    {"id": "custom_event", "label": "Custom Event", "group": "Other",
     "description": "dataLayer.push({event: 'purchase'}); name match is case-sensitive."},
    {"id": "timer", "label": "Timer", "group": "Other",
     "description": "Fires after an interval on the page."},
]
VARIABLE_TYPES = [
    {"id": "data_layer", "label": "Data Layer Variable",
     "description": "Reads a key from the merged data model, dot notation (ecommerce.value)."},
    {"id": "constant", "label": "Constant",
     "description": "Fixed string, e.g. the GA4 Measurement ID reused by many tags."},
    {"id": "lookup", "label": "Lookup Table",
     "description": "Input variable value -> output rows."},
    {"id": "url", "label": "URL",
     "description": "URL component or query parameter, e.g. utm_campaign."},
]
BUILTIN_VARIABLES = [
    {"name": "Page URL", "group": "Pages", "default_enabled": True,
     "description": "Full URL of the current page."},
    {"name": "Page Hostname", "group": "Pages", "default_enabled": True,
     "description": "Hostname of the current page."},
    {"name": "Page Path", "group": "Pages", "default_enabled": True,
     "description": "Path of the current page, e.g. /thank-you."},
    {"name": "Referrer", "group": "Pages", "default_enabled": True,
     "description": "Previous page URL."},
    {"name": "Event", "group": "Utilities", "default_enabled": True,
     "description": "Name of the current dataLayer event."},
    {"name": "Container ID", "group": "Utilities", "default_enabled": True,
     "description": "This container's ID (GTM-TAGLAB1)."},
    {"name": "Container Version", "group": "Utilities", "default_enabled": False,
     "description": "Published version name, if any."},
    {"name": "Click Text", "group": "Clicks", "default_enabled": False,
     "description": "Visible text of the clicked element."},
    {"name": "Click URL", "group": "Clicks", "default_enabled": False,
     "description": "href of the clicked link."},
    {"name": "Click Classes", "group": "Clicks", "default_enabled": False,
     "description": "CSS classes of the clicked element."},
    {"name": "Click ID", "group": "Clicks", "default_enabled": False,
     "description": "id attribute of the clicked element."},
    {"name": "Form ID", "group": "Forms", "default_enabled": False,
     "description": "id attribute of the submitted form."},
    {"name": "Form Classes", "group": "Forms", "default_enabled": False,
     "description": "CSS classes of the submitted form."},
    {"name": "Form Text", "group": "Forms", "default_enabled": False,
     "description": "Visible text of the submitted form."},
    {"name": "Scroll Depth Threshold", "group": "Scroll", "default_enabled": False,
     "description": "Scroll threshold just crossed (25/50/75/100)."},
    {"name": "Percent Visible", "group": "Visibility", "default_enabled": False,
     "description": "Percent of the element visible on screen."},
]
PAGES = [
    {"id": "home", "name": "Home", "path": "/",
     "description": "Hero, Shop Kurtis CTA, WhatsApp button, scrollable sections."},
    {"id": "product", "name": "Product — Cotton Kurti", "path": "/product/cotton-kurti",
     "description": "Price Rs.1,499, size selector, Add to Cart."},
    {"id": "checkout", "name": "Cart / Checkout", "path": "/checkout",
     "description": "Checkout form and Place Order."},
    {"id": "thank_you", "name": "Thank You", "path": "/thank-you",
     "description": "Order confirmation; pushes the purchase dataLayer event."},
    {"id": "lead", "name": "Lead / Enquiry", "path": "/enquiry",
     "description": "AJAX enquiry form; pushes generate_lead (native form trigger fails)."},
    {"id": "blog", "name": "Blog", "path": "/blog/kurti-care-guide",
     "description": "Long article for scroll-depth and engagement tracking."},
]

SCENARIO = {
    "label": LABEL,
    "simulator_name": "TagLab Simulator",
    "brand": BRAND,
    "business": BRAND,
    "container_id": CONTAINER_ID,
    "ga4_id": GA4_ID,
    "ads_id": ADS_ID,
    "conversion_id": ADS_CONVERSION_ID,
    "conversion_label": CONVERSION_LABEL,
    "aov": AOV_INR,
    "aov_inr": AOV_INR,
    "currency": "INR",
    "pages": PAGES,
    "builtin_variables": BUILTIN_VARIABLES,
    "builtin_variable_names": [v["name"] for v in BUILTIN_VARIABLES],
    "tag_types": TAG_TYPES,
    "tag_type_ids": [t["id"] for t in TAG_TYPES],
    "trigger_types": TRIGGER_TYPES,
    "trigger_type_ids": [t["id"] for t in TRIGGER_TYPES],
    "variable_types": VARIABLE_TYPES,
    "consent_types": ["ad_storage", "analytics_storage"],
    "consent_modes": ["basic", "advanced"],
    "modes": ["guided", "independent"],
    "rubric_max": {"tag": 20, "trigger": 25, "variables": 20, "preview": 15,
                   "publish": 10, "consent_safety": 10, "total": 100},
    "mastery_rule": "Score >= 70/100 with zero critical failures.",
}
TAGLAB_SCENARIO = SCENARIO

LIFECYCLE = ["consent_init", "init", "page_view", "dom_ready", "window_loaded"]
_LIFECYCLE_RANK = {name: i for i, name in enumerate(LIFECYCLE)}
_CLICK_TYPES = {"click", "click_all", "click_links"}
_KNOWN_EVENT_TYPES = set(LIFECYCLE) | _CLICK_TYPES | {
    "form_submit", "scroll_depth", "scroll", "element_visibility",
    "custom_event", "timer", "consent_update", "consent"}
# Which consent storage each tag type inherently checks (built-in consent
# check, as in real GTM). custom_html only checks when consent_required.
_TAG_CONSENT_STORAGE = {
    "ads_conversion": "ad_storage",
    "remarketing": "ad_storage",
    "conversion_linker": "ad_storage",
    "ga4_event": "analytics_storage",
    "google_tag": "analytics_storage",
}
_VAR_REF = re.compile(r"\{\{\s*([^{}]+?)\s*\}\}")
_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_PHONE = re.compile(r"(?:\+?91[\s-]?)?[6-9]\d{9}\b")
_SCRIPT_PATTERNS = [
    re.compile(r"<\s*script\b", re.I), re.compile(r"javascript\s*:", re.I),
    re.compile(r"\bon\w+\s*=", re.I), re.compile(r"\beval\s*\(", re.I),
    re.compile(r"document\.cookie", re.I), re.compile(r"\.innerHTML\s*=", re.I),
    re.compile(r"<\s*iframe\b", re.I),
]
_HASHED = re.compile(r"^[a-f0-9]{32,64}$", re.I)
_NAMING = re.compile(
    r"^(GA4|Ads|Google|CE|Click|DLV|CONST|Scroll|Form|Timer|Consent|Init|"
    r"PV|Linker|Remarketing|CMP|Lookup|URL)\s+-\s+\S", re.I)


# --------------------------------------------------------------------- utils
def _as_dict(value):
    return value if isinstance(value, dict) else {}


def _as_list(value):
    return [v for v in value if isinstance(v, dict)] if isinstance(value, list) else []


def _norm_container(container):
    c = copy.deepcopy(container) if isinstance(container, dict) else {}
    c.setdefault("name", "")
    c.setdefault("container_id", CONTAINER_ID)
    c["mode"] = c.get("mode") if c.get("mode") in ("guided", "independent") else "guided"
    c["previewed"] = bool(c.get("previewed"))
    if not isinstance(c.get("published_version"), dict):
        c["published_version"] = None
    consent = _as_dict(c.get("consent"))
    defaults = _as_dict(consent.get("defaults"))
    c["consent"] = {
        "defaults": {
            "ad_storage": defaults.get("ad_storage")
            if defaults.get("ad_storage") in ("granted", "denied") else None,
            "analytics_storage": defaults.get("analytics_storage")
            if defaults.get("analytics_storage") in ("granted", "denied") else None,
        },
        "mode": consent.get("mode") if consent.get("mode") in ("basic", "advanced") else None,
        "configured": bool(consent),
    }
    enabled = c.get("builtin_variables")
    c["builtin_variables"] = [str(v) for v in enabled] if isinstance(enabled, list) else []
    c["tags"] = _as_list(c.get("tags"))
    c["triggers"] = _as_list(c.get("triggers"))
    c["variables"] = _as_list(c.get("variables"))
    for tag in c["tags"]:
        tag.setdefault("id", tag.get("name") or "")
        tag.setdefault("name", str(tag["id"]))
        tag.setdefault("type", "")
        tag["paused"] = bool(tag.get("paused"))
        tag["fields"] = _as_dict(tag.get("fields"))
        if not isinstance(tag["fields"].get("parameters"), dict):
            tag["fields"]["parameters"] = {}
        tag["firing_triggers"] = [str(t) for t in tag.get("firing_triggers") or []]
        tag["exception_triggers"] = [str(t) for t in tag.get("exception_triggers") or []]
        tag["consent_required"] = bool(tag.get("consent_required"))
    for trig in c["triggers"]:
        trig.setdefault("id", trig.get("name") or "")
        trig.setdefault("name", str(trig["id"]))
        trig.setdefault("type", "")
        trig["conditions"] = _as_list(trig.get("conditions"))
        thresholds = trig.get("thresholds")
        trig["thresholds"] = [int(t) for t in thresholds
                              if str(t).strip().isdigit()] if isinstance(thresholds, list) else []
    for var in c["variables"]:
        var.setdefault("id", var.get("name") or "")
        var.setdefault("name", str(var["id"]))
        var.setdefault("type", "")
        var["rows"] = _as_list(var.get("rows"))
    return c


def _deep_merge(model, push):
    for key, value in push.items():
        if isinstance(value, dict) and isinstance(model.get(key), dict):
            _deep_merge(model[key], value)
        else:
            model[key] = copy.deepcopy(value)
    return model


def _dot_get(model, key):
    current = model
    for part in str(key or "").split("."):
        if not isinstance(current, dict) or part not in current:
            return None, False
        current = current[part]
    return current, current is not None


def _strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from _strings(item)
    elif isinstance(value, (list, tuple)):
        for item in value:
            yield from _strings(item)


def _contains_pii(value):
    for text in _strings(value):
        if _HASHED.match(text.strip()):
            continue
        # A business WhatsApp / tel: link is not user PII (Task 2 sends
        # link_url = https://wa.me/<business number> on purpose).
        cleaned = re.sub(r"(?:wa\.me/|tel:\+?)[\d\s-]*", "", text, flags=re.I)
        if _EMAIL.search(cleaned) or \
                _PHONE.search(re.sub(r"[\s-]", "", cleaned)):
            return True
    return False


# ------------------------------------------------------------ canonical site
def _lifecycle(page, path):
    return [{"type": t, "page": page, "path": path} for t in LIFECYCLE]


def _purchase_push(txn="ORD-1042", value=AOV_INR):
    return {"type": "custom_event", "page": "thank_you", "path": "/thank-you",
            "data": {"event": "purchase",
                     "ecommerce": {"transaction_id": txn, "value": value,
                                   "currency": "INR",
                                   "items": [{"item_id": "KURTI-01",
                                              "item_name": "Cotton Kurti",
                                              "price": value, "quantity": 1}]}}}


def canonical_events(task_id=None):
    """Deterministic simulated-store event stream (probe events for grading).

    Includes positive and negative cases: a WhatsApp link click and other
    clicks, an AJAX lead form (native submit, then generate_lead push),
    scroll thresholds, a timer, and one purchase with transaction_id.
    A consent banner Accept happens after the home page load.
    """
    if task_id == 9:
        # Consent lesson: denied defaults, act, accept, act again.
        return (
            _lifecycle("home", "/")
            + [{"type": "click_links", "page": "home", "path": "/",
                "click": {"text": "Chat on WhatsApp",
                          "url": "https://wa.me/919876500000",
                          "classes": "whatsapp-btn", "id": "wa-btn"}},
               {"type": "consent_update", "page": "home", "path": "/",
                "consent": {"ad_storage": "granted",
                            "analytics_storage": "granted"}}]
            + _lifecycle("product", "/product/cotton-kurti")
            + [{"type": "click_links", "page": "product",
                "path": "/product/cotton-kurti",
                "click": {"text": "Chat on WhatsApp",
                          "url": "https://wa.me/919876500000",
                          "classes": "whatsapp-btn", "id": "wa-btn"}}]
            + _lifecycle("thank_you", "/thank-you")
            + [_purchase_push()]
        )
    return (
        _lifecycle("home", "/")
        + [{"type": "consent_update", "page": "home", "path": "/",
            "consent": {"ad_storage": "granted", "analytics_storage": "granted"}},
           {"type": "click_links", "page": "home", "path": "/",
            "click": {"text": "Chat on WhatsApp",
                      "url": "https://wa.me/919876500000",
                      "classes": "whatsapp-btn", "id": "wa-btn"}},
           {"type": "click_links", "page": "home", "path": "/",
            "click": {"text": "Kurtis Collection",
                      "url": f"https://{SITE_HOST}/kurtis",
                      "classes": "nav-link", "id": "nav-kurtis"}},
           {"type": "click_all", "page": "home", "path": "/",
            "click": {"text": "Shop Now", "url": "",
                      "classes": "cta-btn primary", "id": "hero-cta"}},
           {"type": "click_all", "page": "home", "path": "/",
            "click": {"text": "Size Guide", "url": "",
                      "classes": "size-btn", "id": "size-guide"}}]
        + _lifecycle("lead", "/enquiry")
        + [{"type": "form_submit", "page": "lead", "path": "/enquiry",
            "form": {"id": "lead-form", "classes": "enquiry-form",
                     "text": "Request a callback"}},
           {"type": "custom_event", "page": "lead", "path": "/enquiry",
            "data": {"event": "generate_lead",
                     "lead": {"form_id": "lead-form", "source": "enquiry-page"}}}]
        + _lifecycle("blog", "/blog/kurti-care-guide")
        + [{"type": "scroll_depth", "page": "blog",
            "path": "/blog/kurti-care-guide", "scroll_threshold": t}
           for t in (25, 50, 75, 100)]
        + [{"type": "timer", "page": "blog", "path": "/blog/kurti-care-guide",
            "data": {"event": "gtm.timer", "timer_seconds": 30}}]
        + _lifecycle("product", "/product/cotton-kurti")
        + [{"type": "custom_event", "page": "product",
            "path": "/product/cotton-kurti",
            "data": {"event": "add_to_cart",
                     "ecommerce": {"value": AOV_INR, "currency": "INR",
                                   "items": [{"item_id": "KURTI-01",
                                              "item_name": "Cotton Kurti",
                                              "price": AOV_INR, "quantity": 1}]}}}]
        + _lifecycle("thank_you", "/thank-you")
        + [{"type": "custom_event", "page": "thank_you", "path": "/thank-you",
            "data": {"ecommerce": None}},
           _purchase_push()]
    )


def _prepare_events(events):
    """Normalise the stream: lifecycle order + expand bare page_view loads.

    Consecutive lifecycle events form one page load and are emitted in
    Consent Init -> Init -> Page View -> DOM Ready -> Window Loaded order
    (a repeated type starts the next page load). A page load missing
    lifecycle steps (frontend sent only page_view) is completed with
    synthesized steps, marked synthesized. Unknown event types are treated
    as dataLayer custom events named by the type (e.g. type:"purchase").
    """
    raw = [copy.deepcopy(e) for e in events if isinstance(e, dict)] \
        if isinstance(events, list) else []
    for event in raw:
        etype = str(event.get("type") or "")
        if etype not in _KNOWN_EVENT_TYPES:
            event.setdefault("event_name",
                             etype or _as_dict(event.get("data")).get("event")
                             or "")
            event["type"] = "custom_event"
        elif etype == "scroll":
            event["type"] = "scroll_depth"
        elif etype == "consent":
            event["type"] = "consent_update"
    prepared, group = [], []

    def flush_group():
        if not group:
            return
        by_type = {e["type"]: e for e in group}
        if "page_view" in by_type:
            anchor = by_type["page_view"]
            for step in LIFECYCLE:
                if step not in by_type:
                    by_type[step] = {"type": step,
                                     "page": anchor.get("page"),
                                     "path": anchor.get("path"),
                                     "synthesized": True}
        prepared.extend(by_type[step] for step in LIFECYCLE
                        if step in by_type)
        group.clear()

    for event in raw:
        if event["type"] in _LIFECYCLE_RANK:
            if event["type"] in {e["type"] for e in group}:
                flush_group()  # repeated type = next page load
            group.append(event)
        else:
            flush_group()
            prepared.append(event)
    flush_group()
    return prepared


# ------------------------------------------------------------------- engine
class _Engine:
    def __init__(self, container):
        self.c = _norm_container(container)
        self.triggers = {str(t["id"]): t for t in self.c["triggers"]}
        self.variables = {v["name"]: v for v in self.c["variables"]}
        self.enabled_builtins = set(self.c["builtin_variables"])
        self.warnings = []
        self._warned = set()
        defaults = self.c["consent"]["defaults"]
        self.consent = {
            "ad_storage": defaults["ad_storage"] or "granted",
            "analytics_storage": defaults["analytics_storage"] or "granted",
        }
        self.consent_mode = self.c["consent"]["mode"] or "basic"
        self.data_model = {}
        self.event = {}
        self.event_name = ""

    def warn(self, message):
        if message not in self._warned:
            self._warned.add(message)
            self.warnings.append(message)

    # ---------------------------------------------------------- variables
    def _page_url(self):
        path = self.event.get("path") or "/"
        return self.event.get("url") or f"https://{SITE_HOST}{path}"

    def builtin_value(self, name):
        click = _as_dict(self.event.get("click"))
        form = _as_dict(self.event.get("form"))
        path = self.event.get("path") or "/"
        values = {
            "Page URL": self._page_url(),
            "Page Hostname": urlparse(self._page_url()).hostname or SITE_HOST,
            "Page Path": path,
            "Referrer": self.event.get("referrer") or "",
            "Event": self.event_name,
            "Container ID": self.c.get("container_id") or CONTAINER_ID,
            "Container Version": (self.c["published_version"] or {}).get("name", ""),
            "Click Text": click.get("text"),
            "Click URL": click.get("url"),
            "Click Classes": click.get("classes"),
            "Click ID": click.get("id"),
            "Form ID": form.get("id"),
            "Form Classes": form.get("classes"),
            "Form Text": form.get("text"),
            "Scroll Depth Threshold": self.event.get("scroll_threshold"),
            "Percent Visible": self.event.get("percent_visible"),
        }
        return values.get(name)

    def resolve_variable(self, name, depth=0):
        """-> (value, defined). Built-ins honour the enabled list when the
        container provides one (empty list = frontend did not model the
        Configure checklist, so all built-ins are available)."""
        name = str(name).strip()
        if name in {v["name"] for v in BUILTIN_VARIABLES}:
            if self.enabled_builtins and name not in self.enabled_builtins:
                self.warn(f"undefined_variable: built-in '{name}' is used but not "
                          "enabled (Variables > Configure).")
                return None, False
            value = self.builtin_value(name)
            return value, value is not None
        var = self.variables.get(name)
        if var is None:
            self.warn(f"undefined_variable: '{{{{{name}}}}}' is not defined in "
                      "this container.")
            return None, False
        if depth > 5:
            self.warn(f"variable_cycle: '{name}' references itself.")
            return None, False
        vtype = var.get("type")
        if vtype == "constant":
            return self.resolve_value(var.get("value"), depth + 1), True
        if vtype == "data_layer":
            value, found = _dot_get(self.data_model, var.get("key"))
            if found:
                return value, True
            if var.get("default") not in (None, ""):
                return var["default"], True
            return None, False
        if vtype == "lookup":
            source = var.get("input_variable") or var.get("key") or ""
            source = _VAR_REF.sub(lambda m: m.group(1), str(source)).strip()
            input_value, _ = self.resolve_variable(source, depth + 1)
            for row in var["rows"]:
                if str(row.get("input")) == str(input_value):
                    return row.get("output"), True
            if var.get("default") not in (None, ""):
                return var["default"], True
            return None, False
        if vtype == "url":
            key = str(var.get("key") or "")
            parsed = urlparse(self._page_url())
            if key == "path":
                return parsed.path, True
            if key in ("hostname", "host"):
                return parsed.hostname, True
            if key == "fragment":
                return parsed.fragment, True
            query = parse_qs(parsed.query)
            if key in query:
                return query[key][0], True
            if var.get("default") not in (None, ""):
                return var["default"], True
            return None, False
        self.warn(f"unknown_variable_type: '{name}' has type '{vtype}'.")
        return None, False

    def resolve_value(self, value, depth=0):
        if isinstance(value, dict):
            return {k: self.resolve_value(v, depth) for k, v in value.items()}
        if isinstance(value, list):
            return [self.resolve_value(v, depth) for v in value]
        if not isinstance(value, str):
            return value
        whole = _VAR_REF.fullmatch(value.strip())
        if whole:  # preserve type (numbers stay numbers)
            resolved, _ = self.resolve_variable(whole.group(1), depth)
            return resolved
        def sub(match):
            resolved, _ = self.resolve_variable(match.group(1), depth)
            return "" if resolved is None else str(resolved)
        return _VAR_REF.sub(sub, value)

    def variable_snapshot(self):
        snapshot = {}
        for builtin in BUILTIN_VARIABLES:
            if self.enabled_builtins and builtin["name"] not in self.enabled_builtins:
                continue
            snapshot[builtin["name"]] = self.builtin_value(builtin["name"])
        for name in self.variables:
            value, _ = self.resolve_variable(name)
            snapshot[name] = value
        return snapshot

    # ----------------------------------------------------------- triggers
    def _condition_met(self, condition):
        variable = str(condition.get("variable") or "")
        variable = _VAR_REF.sub(lambda m: m.group(1), variable).strip()
        actual, defined = self.resolve_variable(variable)
        if not defined or actual is None:
            return False
        expected = condition.get("value")
        operator = condition.get("operator") or "equals"
        if operator == "equals":
            if isinstance(actual, (int, float)) and not isinstance(actual, bool):
                try:
                    return float(actual) == float(expected)
                except (TypeError, ValueError):
                    pass
            return str(actual) == str(expected)
        if operator == "contains":
            return str(expected) in str(actual)
        if operator == "starts_with":
            return str(actual).startswith(str(expected))
        if operator == "regex":
            try:
                return re.search(str(expected), str(actual)) is not None
            except re.error:
                self.warn(f"invalid_regex: '{expected}' is not a valid pattern.")
                return False
        return False

    def trigger_matches(self, trigger):
        etype = self.event["type"]
        ttype = trigger.get("type")
        click = _as_dict(self.event.get("click"))
        if ttype in _LIFECYCLE_RANK:
            matched = etype == ttype
        elif ttype == "click_all":
            matched = etype in _CLICK_TYPES or bool(click)
        elif ttype == "click_links":
            matched = (etype in _CLICK_TYPES or bool(click)) and bool(click.get("url"))
        elif ttype == "form_submit":
            matched = etype == "form_submit"
        elif ttype == "scroll_depth":
            threshold = self.event.get("scroll_threshold")
            matched = etype == "scroll_depth" and (
                not trigger["thresholds"] or threshold in trigger["thresholds"])
        elif ttype == "element_visibility":
            matched = etype == "element_visibility"
        elif ttype == "custom_event":
            matched = etype == "custom_event" and \
                str(trigger.get("event_name") or "") == self.event_name
        elif ttype == "timer":
            matched = etype == "timer"
        else:
            matched = False
        if not matched:
            return False
        return all(self._condition_met(cond) for cond in trigger["conditions"])

    # ---------------------------------------------------------------- run
    def run(self, events):
        timeline = []
        for index, event in enumerate(_prepare_events(events)):
            self.event = event
            data = _as_dict(event.get("data"))
            if data:
                _deep_merge(self.data_model, data)
            self.event_name = str(
                event.get("event_name") or data.get("event")
                or {"page_view": "gtm.js", "dom_ready": "gtm.dom",
                    "window_loaded": "gtm.load", "init": "gtm.init",
                    "consent_init": "gtm.consent_init"}.get(event["type"],
                                                            event["type"]))
            consent_update = _as_dict(event.get("consent"))
            for key in ("ad_storage", "analytics_storage"):
                if consent_update.get(key) in ("granted", "denied"):
                    self.consent[key] = consent_update[key]
            fired, not_fired = [], []
            for tag in self.c["tags"]:
                entry, reason = self._evaluate_tag(tag)
                if entry is not None:
                    fired.append(entry)
                else:
                    not_fired.append({"id": tag["id"], "name": tag["name"],
                                      "type": tag["type"], "reason": reason})
            timeline.append({
                "index": index,
                "event": {**{k: v for k, v in event.items() if k != "data"},
                          "event_name": self.event_name,
                          **({"data": data} if data else {})},
                "event_name": self.event_name,
                "tags_fired": fired,
                "tags_not_fired": not_fired,
                "variables": self.variable_snapshot(),
                "data_model": copy.deepcopy(self.data_model),
                "consent_state": {**self.consent, "mode": self.consent_mode},
            })
        return timeline

    def _evaluate_tag(self, tag):
        if tag["paused"]:
            return None, "paused"
        if not tag["firing_triggers"]:
            return None, "no_firing_trigger"
        for trigger_id in tag["exception_triggers"]:
            trigger = self.triggers.get(str(trigger_id))
            if trigger is not None and self.trigger_matches(trigger):
                return None, f"exception_trigger:{trigger['name']}"
        matched = None
        for trigger_id in tag["firing_triggers"]:
            trigger = self.triggers.get(str(trigger_id))
            if trigger is None:
                self.warn(f"missing_trigger: tag '{tag['name']}' references "
                          f"unknown trigger '{trigger_id}'.")
                continue
            if self.trigger_matches(trigger):
                matched = trigger
                break
        if matched is None:
            return None, "trigger_not_matched"
        # Consent: built-in check per tag type; consent_required adds the
        # check to types without one (custom_html). Basic blocks, advanced
        # fires modelled (cookieless) with a warning.
        storage = _TAG_CONSENT_STORAGE.get(tag["type"])
        if storage is None and tag["consent_required"]:
            storage = "ad_storage"
        modelled = False
        if storage and self.consent.get(storage) == "denied":
            if self.consent_mode == "advanced" and tag["type"] != "custom_html":
                modelled = True
                self.warn(f"consent_modelled: '{tag['name']}' fired modelled "
                          f"while {storage} is denied (advanced consent mode).")
            else:
                return None, f"consent_denied:{storage}"
        resolved = self.resolve_value(copy.deepcopy(tag["fields"]))
        entry = {"id": tag["id"], "name": tag["name"], "type": tag["type"],
                 "trigger": matched["name"], "resolved_fields": resolved}
        if modelled:
            entry["modelled"] = True
            entry["consent_mode"] = "modelled"
        return entry, ""


# ------------------------------------------------------- criticals + warnings
def _critical_and_warnings(container, timeline):
    c = _norm_container(container)
    details, warnings = [], []

    def fail(code, message, field):
        if code not in [d["code"] for d in details]:
            details.append({"code": code, "message": message, "field": field})

    tags = c["tags"]
    active = [t for t in tags if not t["paused"]]
    triggers = {str(t["id"]): t for t in c["triggers"]}
    fired = [(entry, f) for entry in timeline for f in entry["tags_fired"]]

    # Conversion firing on ordinary page views (unfiltered lifecycle trigger
    # or actually fired on a non-thank-you lifecycle event).
    for tag in active:
        if tag["type"] != "ads_conversion":
            continue
        for trigger_id in tag["firing_triggers"]:
            trigger = triggers.get(str(trigger_id))
            if trigger and trigger["type"] in _LIFECYCLE_RANK \
                    and not trigger["conditions"]:
                fail("conversion_on_all_pages",
                     f"Ads conversion '{tag['name']}' fires on every "
                     f"{trigger['type']} — it must fire only on the purchase event.",
                     f"tags.{tag['id']}.firing_triggers")
    for entry, f in fired:
        if f["type"] == "ads_conversion" \
                and entry["event"]["type"] in _LIFECYCLE_RANK \
                and "thank" not in str(entry["event"].get("path") or ""):
            fail("conversion_on_all_pages",
                 f"Ads conversion '{f['name']}' fired on "
                 f"{entry['event']['type']} ({entry['event'].get('path')}), "
                 "not on a purchase.", "tags")

    # Duplicate purchase conversion: same transaction counted more than once
    # by Ads conversion tags, or by GA4 purchase events.
    for tag_type, label in (("ads_conversion", "Ads conversion"),
                            ("ga4_event", "GA4 purchase")):
        seen = {}
        for entry, f in fired:
            if f["type"] != tag_type:
                continue
            fields = f["resolved_fields"]
            if tag_type == "ga4_event" and fields.get("event_name") != "purchase":
                continue
            txn = fields.get("transaction_id") or \
                (fields.get("parameters") or {}).get("transaction_id") or \
                _dot_get(entry["data_model"], "ecommerce.transaction_id")[0]
            key = str(txn) if txn else f"event-{entry['index']}"
            seen[key] = seen.get(key, 0) + 1
            if seen[key] > 1:
                fail("duplicate_purchase_conversion",
                     f"{label} fired {seen[key]} times for transaction "
                     f"{key} — one order must count once.", "tags")

    if any(t["type"] == "ads_conversion" for t in active) and \
            not any(t["type"] == "conversion_linker" for t in active):
        fail("missing_conversion_linker",
             "An Ads conversion tag exists but no Conversion Linker tag — "
             "conversions will undercount.", "tags")

    google_tags = [t for t in active if t["type"] == "google_tag"]
    if len(google_tags) > 1:
        fail("duplicate_google_tag",
             f"{len(google_tags)} Google tags are active — page_view would "
             "be duplicated. Keep exactly one.", "tags")
    if not google_tags:
        warnings.append("missing_google_tag: no Google tag — GA4 will not "
                        "receive page_view. Add one on Initialization.")

    for tag in tags:
        fields = tag["fields"]
        if _contains_pii(fields.get("parameters")) or \
                _contains_pii({k: v for k, v in fields.items()
                               if k != "parameters"}):
            fail("pii_in_parameters",
                 f"Tag '{tag['name']}' sends raw personal data (email/phone) "
                 "as a parameter. Never send raw PII to GA4/Ads.",
                 f"tags.{tag['id']}.fields.parameters")
        if tag["type"] == "custom_html":
            blob = " ".join(_strings(fields))
            if any(p.search(blob) for p in _SCRIPT_PATTERNS):
                fail("custom_html_script",
                     f"Custom HTML tag '{tag['name']}' contains a script / "
                     "injection pattern. Use a template tag instead.",
                     f"tags.{tag['id']}.fields")
            else:
                warnings.append(f"custom_html_present: '{tag['name']}' is "
                                "Custom HTML — prefer a template tag.")
        if not tag["firing_triggers"] and not tag["paused"]:
            warnings.append(f"tag_without_trigger: '{tag['name']}' has no "
                            "firing trigger and can never fire.")
        for trigger_id in tag["firing_triggers"]:
            trigger = triggers.get(str(trigger_id))
            if trigger and trigger["type"] == "click_all" \
                    and not trigger["conditions"]:
                warnings.append(f"unfiltered_click_all: '{tag['name']}' fires "
                                "on every click (All Elements, no filter).")

    # Resolved PII that only appears at event time (via variables).
    for entry, f in fired:
        if _contains_pii(f["resolved_fields"].get("parameters")):
            fail("pii_in_parameters",
                 f"Tag '{f['name']}' sent raw personal data (email/phone) "
                 "as a parameter at event time.", "tags")

    if c["mode"] == "independent" and c["published_version"] \
            and not c["previewed"]:
        fail("publish_without_preview",
             "Published in Independent mode without running Preview first.",
             "published_version")

    # Undefined variable references anywhere in tag fields.
    defined = {v["name"] for v in BUILTIN_VARIABLES} | \
        {v["name"] for v in c["variables"]}
    for tag in tags:
        for text in _strings(tag["fields"]):
            for ref in _VAR_REF.findall(text):
                if ref.strip() not in defined:
                    warnings.append(
                        f"undefined_variable: '{{{{{ref.strip()}}}}}' used by "
                        f"'{tag['name']}' is not defined in this container.")
    for tag in active:
        if tag["type"] == "google_tag":
            trigger_types = [triggers[str(t)]["type"]
                             for t in tag["firing_triggers"]
                             if str(t) in triggers]
            if trigger_types and "init" not in trigger_types:
                warnings.append("google_tag_not_on_init: the Google tag "
                                "should fire on Initialization so it loads "
                                "before other tags.")
        if tag["type"] == "ads_conversion":
            fields = tag["fields"]
            if not fields.get("transaction_id"):
                warnings.append(f"missing_transaction_id: '{tag['name']}' has "
                                "no transaction_id — duplicates cannot be "
                                "de-duplicated.")
            if fields.get("value") in (None, ""):
                warnings.append(f"missing_conversion_value: '{tag['name']}' "
                                "sends no conversion value.")
    # De-duplicate warnings, keep order.
    warnings = list(dict.fromkeys(warnings))
    return details, warnings


def preview_container(container, events=None):
    """Run the preview: (container, event stream) -> timeline + findings."""
    engine = _Engine(container)
    used_canonical = not events
    timeline = engine.run(canonical_events() if used_canonical else events)
    details, warnings = _critical_and_warnings(container, timeline)
    warnings = list(dict.fromkeys(engine.warnings + warnings))
    return {
        "label": LABEL,
        "engine_version": ENGINE_VERSION,
        "events_source": "canonical" if used_canonical else "submitted",
        "timeline": timeline,
        "critical_failures": [d["code"] for d in details],
        "critical_failure_details": details,
        "warnings": warnings,
    }


# ------------------------------------------------------------------- rubric
def _tags_of(c, tag_type):
    return [t for t in c["tags"] if t["type"] == tag_type and not t["paused"]]


def _destination_ok(tag):
    dest = str(tag["fields"].get("destination_id") or "")
    return dest == GA4_ID or "{{" in dest  # constant resolved at event time


def score_container(container, events=None):
    """Preview + rubric /100 + mastery + feedback (submit endpoint)."""
    c = _norm_container(container)
    preview = preview_container(container, events)
    timeline = preview["timeline"]
    triggers = {str(t["id"]): t for t in c["triggers"]}
    feedback = []

    # ---- tag /20
    tag_score = 0
    google = _tags_of(c, "google_tag")
    if google:
        tag_score += 2
        if any(_destination_ok(t) for t in google):
            tag_score += 3
        else:
            feedback.append("tag: Google tag destination must be the GA4 ID "
                            f"{GA4_ID} (use a Constant variable).")
    else:
        feedback.append("tag: add a Google tag with the GA4 destination ID.")
    if _tags_of(c, "conversion_linker"):
        tag_score += 4
    else:
        feedback.append("tag: add a Conversion Linker tag on All Pages.")
    ga4_events = _tags_of(c, "ga4_event")
    if ga4_events and all(t["fields"].get("event_name") for t in ga4_events):
        tag_score += 4
    elif ga4_events:
        tag_score += 2
        feedback.append("tag: every GA4 Event tag needs an event name.")
    else:
        feedback.append("tag: add GA4 Event tags for the actions you track.")
    ads = _tags_of(c, "ads_conversion")
    def _ads_id_ok(tag):
        raw = str(tag["fields"].get("conversion_id") or "")
        return raw.replace("AW-", "") == ADS_CONVERSION_ID or "{{" in raw
    if ads and all(_ads_id_ok(t) and t["fields"].get("conversion_label")
                   for t in ads):
        tag_score += 4
    elif ads:
        tag_score += 2
        feedback.append("tag: Ads conversion needs the correct Conversion "
                        "ID and Conversion Label.")
    else:
        feedback.append("tag: add the Google Ads Conversion tag.")
    if _tags_of(c, "remarketing"):
        tag_score += 2
    else:
        feedback.append("tag: add a Remarketing tag to build audiences.")
    if len(google) <= 1:
        tag_score += 1
    else:
        feedback.append("tag: keep exactly one Google tag (duplicated "
                        "page_view).")

    # ---- trigger /25
    trigger_score = 0
    active = [t for t in c["tags"] if not t["paused"]]
    if active:
        trigger_score += round(6 * sum(1 for t in active
                                       if t["firing_triggers"]) / len(active))
    def _trigger_types(tag):
        return [triggers[str(t)]["type"] for t in tag["firing_triggers"]
                if str(t) in triggers]
    if google and any("init" in _trigger_types(t) for t in google):
        trigger_score += 4
    else:
        feedback.append("trigger: fire the Google tag on Initialization.")
    linker = _tags_of(c, "conversion_linker")
    if linker and any(set(_trigger_types(t)) & {"page_view", "init"}
                      for t in linker):
        trigger_score += 3
    elif linker:
        feedback.append("trigger: fire the Conversion Linker on All Pages "
                        "(Page View).")
    if ads and all("custom_event" in _trigger_types(t)
                   and not (set(_trigger_types(t)) & set(LIFECYCLE))
                   for t in ads):
        trigger_score += 5
    elif ads:
        feedback.append("trigger: the Ads conversion must fire on the "
                        "purchase Custom Event, never on Page View.")
    click_tags = [t for t in active
                  if set(_trigger_types(t)) & {"click_all", "click_links"}]
    if click_tags:
        conditioned = 0
        for tag in click_tags:
            for tid in tag["firing_triggers"]:
                trig = triggers.get(str(tid))
                if trig and trig["type"] in ("click_all", "click_links") \
                        and trig["conditions"]:
                    conditioned += 1
                    break
        trigger_score += round(4 * conditioned / len(click_tags))
        if conditioned < len(click_tags):
            feedback.append("trigger: filter click triggers (Click URL / "
                            "Click Classes) so they fire only on the "
                            "intended element.")
    unfiltered = any(trig["type"] == "click_all" and not trig["conditions"]
                     for trig in c["triggers"])
    if not unfiltered and active:
        trigger_score += 3
    elif unfiltered:
        feedback.append("trigger: an unfiltered All Elements click trigger "
                        "fires on every click — add conditions.")
    # Scroll thresholds are part of trigger correctness when present.
    scroll = [t for t in c["triggers"] if t["type"] == "scroll_depth"]
    if scroll and {25, 50, 75, 100} <= set(scroll[0]["thresholds"]):
        trigger_score += 4
    elif scroll:
        trigger_score += 2
        feedback.append("trigger: set scroll thresholds 25/50/75/100.")
    else:
        feedback.append("trigger: add a Scroll Depth trigger (25/50/75/100) "
                        "for engagement tracking.")
    trigger_score = min(trigger_score, 25)

    # ---- variables /20
    var_score = 0
    dlv_keys = {str(v.get("key") or "") for v in c["variables"]
                if v["type"] == "data_layer"}
    for key, label in (("ecommerce.transaction_id", "transaction_id"),
                       ("ecommerce.value", "value"),
                       ("ecommerce.currency", "currency")):
        if key in dlv_keys:
            var_score += 2
        else:
            feedback.append(f"variables: add a Data Layer Variable for "
                            f"ecommerce.{label} (dot notation).")
    constants = {v["name"]: v for v in c["variables"] if v["type"] == "constant"}
    ga4_constant = [name for name, v in constants.items()
                    if str(v.get("value") or "") == GA4_ID]
    google_dest = " ".join(str(t["fields"].get("destination_id") or "")
                           for t in google)
    if ga4_constant and any("{{" + name + "}}" in google_dest
                            for name in ga4_constant):
        var_score += 4
    elif ga4_constant:
        var_score += 2
        feedback.append("variables: reference the GA4 ID Constant in the "
                        "Google tag destination instead of hard-coding it.")
    else:
        feedback.append("variables: store the GA4 ID in a Constant variable "
                        "and reuse it.")
    purchase_fired = [f for entry in timeline for f in entry["tags_fired"]
                      if entry["event_name"] == "purchase"]
    params_ok = 0
    for f in purchase_fired:
        fields = f["resolved_fields"]
        params = fields.get("parameters") or {}
        merged = {**params, **{k: fields.get(k) for k in
                               ("value", "currency", "transaction_id")}}
        params_ok = max(params_ok, sum(
            1 for k in ("value", "currency", "transaction_id")
            if merged.get(k) not in (None, "")))
    var_score += 2 * params_ok
    if params_ok < 3:
        feedback.append("variables: pass value, currency and transaction_id "
                        "from Data Layer Variables on the purchase tags.")
    named = [x for x in c["tags"] + c["triggers"] + c["variables"]
             if _NAMING.match(str(x.get("name") or ""))]
    total_named = len(c["tags"]) + len(c["triggers"]) + len(c["variables"])
    if total_named and len(named) / total_named >= 0.7:
        var_score += 2
    elif total_named:
        feedback.append("variables: use the naming convention "
                        "(GA4 - Purchase, DLV - ecommerce.value, CE - purchase).")
    if not any(w.startswith("undefined_variable")
               for w in preview["warnings"]):
        var_score += 2
    else:
        feedback.append("variables: fix undefined {{variable}} references.")
    var_score = min(var_score, 20)

    # ---- preview /15
    preview_score = 0
    if c["previewed"]:
        preview_score += 5
    else:
        feedback.append("preview: run Preview and check the event timeline "
                        "before publishing.")
    fired_ids = {f["id"] for entry in timeline for f in entry["tags_fired"]}
    if active:
        preview_score += round(5 * len(fired_ids & {t["id"] for t in active})
                               / len(active))
    wrong_event = any(
        f["type"] == "ads_conversion"
        and entry["event"]["type"] in _LIFECYCLE_RANK
        for entry in timeline for f in entry["tags_fired"])
    if purchase_fired and not wrong_event:
        preview_score += 5
    elif wrong_event:
        feedback.append("preview: the conversion fired on a page view in "
                        "Preview — fix its trigger.")
    else:
        feedback.append("preview: no tag fired on the purchase event in "
                        "Preview — check the Custom Event trigger name "
                        "(case-sensitive).")
    preview_score = min(preview_score, 15)

    # ---- publish /10
    publish_score = 0
    version = c["published_version"] or {}
    if version.get("name"):
        publish_score += 4
    else:
        feedback.append("publish: publish a named version.")
    if version.get("description"):
        publish_score += 3
    elif version.get("name"):
        feedback.append("publish: describe what changed in the version "
                        "description.")
    if version.get("name") and c["previewed"]:
        publish_score += 3
    elif version.get("name"):
        feedback.append("publish: preview before you publish.")

    # ---- consent + safety /10
    consent_score = 0
    defaults = c["consent"]["defaults"]
    if defaults["ad_storage"] and defaults["analytics_storage"]:
        consent_score += 2
        if defaults["ad_storage"] == "denied" \
                and defaults["analytics_storage"] == "denied":
            consent_score += 1
        else:
            feedback.append("consent_safety: set consent defaults to denied "
                            "until the visitor chooses on the banner.")
    else:
        feedback.append("consent_safety: set consent defaults "
                        "(ad_storage / analytics_storage).")
    if c["consent"]["mode"] in ("basic", "advanced"):
        consent_score += 2
    else:
        feedback.append("consent_safety: choose basic or advanced consent mode.")
    if "pii_in_parameters" not in preview["critical_failures"]:
        consent_score += 3
    if "custom_html_script" not in preview["critical_failures"]:
        consent_score += 2

    rubric = {"tag": min(tag_score, 20), "trigger": trigger_score,
              "variables": var_score, "preview": preview_score,
              "publish": publish_score,
              "consent_safety": min(consent_score, 10)}
    rubric["total"] = sum(rubric.values())
    critical = preview["critical_failures"]
    for detail in preview["critical_failure_details"]:
        feedback.append(f"critical: {detail['message']}")
    return {
        **preview,
        "rubric": rubric,
        "rubric_max": SCENARIO["rubric_max"],
        "rubric_details": [
            {"key": key, "label": label, "score": rubric[key],
             "max": SCENARIO["rubric_max"][key]}
            for key, label in (("tag", "Tag type + destination"),
                               ("trigger", "Trigger correctness"),
                               ("variables", "Variables + parameters"),
                               ("preview", "Preview proof"),
                               ("publish", "Publish hygiene"),
                               ("consent_safety", "Consent + safety"))],
        "score": rubric["total"],
        "quality_score": rubric["total"],
        "mastery": rubric["total"] >= 70 and not critical,
        "mastery_eligible": rubric["total"] >= 70 and not critical,
        "feedback": feedback,
    }
