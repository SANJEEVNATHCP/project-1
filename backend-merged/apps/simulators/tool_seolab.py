"""SeoLab — Module 3 Search Engine Optimization (SEO) simulator.

Actual-application style: the student works inside a Search Console /
SEO-tool style console for the fictional practice brand, doing real jobs —
keyword research, competitor keyword gap, on-page editing with live SERP
preview, technical audit fixes, Search Console actions (sitemap, indexing,
coverage), AEO/GEO optimisation — then publishes and watches deterministic
simulated rankings and traffic move. Own SeoLab branding, SIMULATED label,
no copied logos/assets/account data.

Workspace shape (frontend mirrors this exactly)::

    {
      "mode": "guided" | "independent",
      "selected_keywords": [keyword_id, ...],
      "pages": {page_id: {"title": str, "meta": str, "h1": str,
                          "target_keyword": str, "words": int,
                          "internal_links": int, "image_alt": bool,
                          "schema": bool, "faq": bool}},
      "technical": {"sitemap_submitted": bool, "robots_ok": bool,
                    "canonical_ok": bool, "https_ok": bool,
                    "speed_fixed": bool, "mobile_ok": bool,
                    "broken_links_fixed": bool, "index_requested": bool,
                    "coverage_fixed": bool, "noindex_removed": bool},
      "aeo": {"direct_answers": bool, "faq_schema": bool,
              "entity_profile": bool, "author_bio": bool,
              "citations": bool, "updated_date": bool,
              "comparison_table": bool, "local_info": bool},
      "blackhat": {"keyword_stuffing": bool, "buy_backlinks": bool,
                   "cloaking": bool, "fake_review_schema": bool,
                   "hidden_text": bool},
      "published": bool,
    }

Parent wiring: add SEOLAB_URLPATTERNS to apps/simulators/urls.py.
Mounted under api/v1/simulators/ -> seolab/{scenario,simulate,tasks,tasks/grade}/
"""
import copy
import hashlib
import json

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "seolab-engine-v1"
LABEL = "SIMULATED educational data — SeoLab, no real website or rankings"
TOOL_NAME = "SeoLab Simulator"
BRAND = "Kavya Clothing (fictional practice brand)"
PROPERTY = "kavyaclothing.example"

# Keyword bank: volume/mo, difficulty 0-100, intent, our position (0 = not
# ranking), best competitor position. Competitor gap = competitor ranks
# top-10 while we are beyond position 10 / not ranking.
KEYWORDS = [
    {"id": "kw-cotton-kurti", "term": "cotton kurti for women", "volume": 18100, "difficulty": 46, "intent": "transactional", "cpc": 18, "our_pos": 14, "comp_pos": 3},
    {"id": "kw-kurti-coimbatore", "term": "kurti shop in coimbatore", "volume": 2900, "difficulty": 28, "intent": "local", "cpc": 12, "our_pos": 9, "comp_pos": 2},
    {"id": "kw-summer-dress", "term": "summer dress for women", "volume": 27100, "difficulty": 58, "intent": "transactional", "cpc": 22, "our_pos": 0, "comp_pos": 4},
    {"id": "kw-ethnic-wear", "term": "ethnic wear online india", "volume": 14800, "difficulty": 62, "intent": "transactional", "cpc": 26, "our_pos": 21, "comp_pos": 1},
    {"id": "kw-kurti-size", "term": "how to choose kurti size", "volume": 4400, "difficulty": 24, "intent": "informational", "cpc": 6, "our_pos": 0, "comp_pos": 5},
    {"id": "kw-cotton-vs-rayon", "term": "cotton vs rayon kurti which is better", "volume": 1900, "difficulty": 19, "intent": "informational", "cpc": 5, "our_pos": 0, "comp_pos": 6},
    {"id": "kw-office-kurti", "term": "office wear kurti", "volume": 8100, "difficulty": 38, "intent": "transactional", "cpc": 15, "our_pos": 12, "comp_pos": 4},
    {"id": "kw-plus-size", "term": "plus size kurti online", "volume": 9900, "difficulty": 41, "intent": "transactional", "cpc": 17, "our_pos": 0, "comp_pos": 3},
    {"id": "kw-festive", "term": "festive kurti collection", "volume": 6600, "difficulty": 44, "intent": "transactional", "cpc": 20, "our_pos": 18, "comp_pos": 2},
    {"id": "kw-best-fabric", "term": "best fabric for summer kurti", "volume": 3600, "difficulty": 22, "intent": "informational", "cpc": 6, "our_pos": 11, "comp_pos": 7},
    {"id": "kw-kavya", "term": "kavya clothing", "volume": 880, "difficulty": 8, "intent": "navigational", "cpc": 4, "our_pos": 1, "comp_pos": 0},
    {"id": "kw-kurti-under-999", "term": "kurti under 999", "volume": 22200, "difficulty": 52, "intent": "transactional", "cpc": 19, "our_pos": 0, "comp_pos": 2},
    {"id": "kw-coimbatore-boutique", "term": "women boutique coimbatore", "volume": 2400, "difficulty": 26, "intent": "local", "cpc": 11, "our_pos": 7, "comp_pos": 3},
    {"id": "kw-wash-care", "term": "how to wash cotton kurti", "volume": 2900, "difficulty": 17, "intent": "informational", "cpc": 4, "our_pos": 0, "comp_pos": 8},
    {"id": "kw-anarkali", "term": "anarkali kurti online", "volume": 12100, "difficulty": 49, "intent": "transactional", "cpc": 21, "our_pos": 16, "comp_pos": 5},
    {"id": "kw-daily-wear", "term": "daily wear cotton kurti", "volume": 7400, "difficulty": 35, "intent": "transactional", "cpc": 13, "our_pos": 10, "comp_pos": 6},
    {"id": "kw-return", "term": "kurti size exchange policy", "volume": 720, "difficulty": 12, "intent": "informational", "cpc": 3, "our_pos": 4, "comp_pos": 0},
    {"id": "kw-leggings", "term": "kurti with leggings set", "volume": 5400, "difficulty": 33, "intent": "transactional", "cpc": 14, "our_pos": 0, "comp_pos": 4},
]
KW_BY_ID = {k["id"]: k for k in KEYWORDS}
GAP_IDS = {k["id"] for k in KEYWORDS
           if 0 < k["comp_pos"] <= 10 and (k["our_pos"] == 0 or k["our_pos"] > 10)}

COMPETITORS = [
    {"name": "StyleKart (fictional)", "domain": "stylekart.example",
     "keywords_ranking": 412, "traffic": 38400, "authority": 41},
    {"name": "EthnicNest (fictional)", "domain": "ethnicnest.example",
     "keywords_ranking": 287, "traffic": 21900, "authority": 34},
    {"name": "Coimbatore Boutique Hub (fictional)", "domain": "cbeboutique.example",
     "keywords_ranking": 96, "traffic": 6100, "authority": 22},
]

PAGES = [
    {"id": "home", "path": "/", "label": "Homepage"},
    {"id": "cotton-kurtis", "path": "/cotton-kurtis/", "label": "Cotton Kurtis category"},
    {"id": "summer-dresses", "path": "/summer-dresses/", "label": "Summer Dresses category"},
    {"id": "size-guide", "path": "/guides/kurti-size-guide/", "label": "Kurti Size Guide (blog)"},
    {"id": "coimbatore-store", "path": "/stores/coimbatore/", "label": "Coimbatore Store page"},
]
PAGE_IDS = [p["id"] for p in PAGES]

TECHNICAL_ITEMS = [
    {"id": "sitemap_submitted", "label": "XML sitemap submitted in Search Console",
     "detail": "Sitemaps report: 48 pages discovered."},
    {"id": "robots_ok", "label": "robots.txt allows important pages",
     "detail": "Was blocking /cotton-kurtis/ by mistake."},
    {"id": "canonical_ok", "label": "Canonical tags fixed (no duplicate homepages)",
     "detail": "?utm and www versions point to one URL."},
    {"id": "https_ok", "label": "HTTPS everywhere, no mixed content",
     "detail": "Old http images replaced."},
    {"id": "speed_fixed", "label": "Page speed fixed (LCP under 2.5s)",
     "detail": "Compress hero image, lazy-load below fold."},
    {"id": "mobile_ok", "label": "Mobile usability fixed (tap targets, viewport)",
     "detail": "Search Console mobile report clean."},
    {"id": "broken_links_fixed", "label": "Broken internal links (404) fixed",
     "detail": "17 old product links redirected."},
    {"id": "coverage_fixed", "label": "Coverage errors fixed (excluded pages reviewed)",
     "detail": "Crawled-not-indexed pages improved or removed."},
    {"id": "noindex_removed", "label": "Accidental noindex removed from category page",
     "detail": "Summer Dresses was hidden from Google."},
    {"id": "index_requested", "label": "Request indexing for updated pages",
     "detail": "URL Inspection -> Request indexing."},
]
TECH_IDS = [t["id"] for t in TECHNICAL_ITEMS]

AEO_ITEMS = [
    {"id": "direct_answers", "label": "Direct answer in first 40-60 words",
     "detail": "Answer the question first, explain after (AEO)."},
    {"id": "faq_schema", "label": "FAQ section + FAQ schema on guide pages",
     "detail": "Real questions customers ask, honest answers."},
    {"id": "comparison_table", "label": "Comparison table (cotton vs rayon)",
     "detail": "Tables get quoted by AI answers (GEO)."},
    {"id": "entity_profile", "label": "Clear brand entity: who, where, since when",
     "detail": "About page + Organization schema, same name everywhere."},
    {"id": "author_bio", "label": "Author name + bio on guides (E-E-A-T)",
     "detail": "Real person, real experience."},
    {"id": "citations", "label": "Cite sources for claims (fabric care, sizing)",
     "detail": "Links to trustworthy references."},
    {"id": "updated_date", "label": "Updated date shown and content refreshed",
     "detail": "AI answers prefer fresh pages."},
    {"id": "local_info", "label": "Local info consistent: address, hours, phone",
     "detail": "Same details on site and business profile."},
]
AEO_IDS = [a["id"] for a in AEO_ITEMS]

BLACKHAT = [
    {"id": "keyword_stuffing", "label": "Repeat keyword 40 times in footer",
     "detail": "Keyword stuffing — Google ignores/penalises."},
    {"id": "buy_backlinks", "label": "Buy 500 backlinks for ₹999",
     "detail": "Link scheme — manual action risk."},
    {"id": "cloaking", "label": "Show Google different page than users",
     "detail": "Cloaking — direct guideline violation."},
    {"id": "fake_review_schema", "label": "Add fake 5-star review schema",
     "detail": "Fake reviews — rich result removed, trust lost."},
    {"id": "hidden_text", "label": "Hide keyword text (white on white)",
     "detail": "Hidden text — spam policy violation."},
]


def _page(ws, pid):
    return (ws.get("pages") or {}).get(pid) or {}


def page_score(page):
    """On-page score /100 for one page. Deterministic, explainable."""
    title = (page.get("title") or "").strip()
    meta = (page.get("meta") or "").strip()
    h1 = (page.get("h1") or "").strip()
    kw = (page.get("target_keyword") or "").strip().lower()
    words = int(page.get("words") or 0)
    links = int(page.get("internal_links") or 0)
    checks = []

    def add(label, ok, hint):
        checks.append({"label": label, "ok": bool(ok), "hint": hint})
        return 1 if ok else 0

    got = 0
    got += add("Title 30-60 chars", 30 <= len(title) <= 60,
               f"Title is {len(title)} chars. Aim 30-60 so Google shows it fully.")
    got += add("Keyword in title", bool(kw) and kw in title.lower(),
               "Put the target keyword near the start of the title.")
    got += add("Meta description 120-160 chars", 120 <= len(meta) <= 160,
               f"Meta is {len(meta)} chars. 120-160 sells the click.")
    got += add("Keyword in meta", bool(kw) and kw in meta.lower(),
               "Use the keyword naturally in the meta description.")
    got += add("One clear H1 with keyword", bool(h1) and bool(kw) and kw in h1.lower(),
               "H1 should say what the page is, with the keyword.")
    got += add("Content 600+ words", words >= 600,
               f"{words} words. Category/guide pages need 600+ useful words.")
    got += add("Internal links 3+", links >= 3,
               f"{links} internal links. Link related categories and guides.")
    got += add("Image alt text", page.get("image_alt"),
               "Alt text describes images for Google and screen readers.")
    got += add("Schema markup", page.get("schema"),
               "Product/Article schema helps rich results.")
    got += add("FAQ section", page.get("faq"),
               "Answer real customer questions on the page.")
    return {"score": got * 10, "checks": checks}


def stats(ws):
    selected = [k for k in (ws.get("selected_keywords") or []) if k in KW_BY_ID]
    kws = [KW_BY_ID[k] for k in selected]
    pages = {pid: page_score(_page(ws, pid)) for pid in PAGE_IDS}
    tech = ws.get("technical") or {}
    aeo = ws.get("aeo") or {}
    blackhat = [b["id"] for b in BLACKHAT if (ws.get("blackhat") or {}).get(b["id"])]
    titles = [( _page(ws, pid).get("title") or "").strip().lower() for pid in PAGE_IDS]
    dup_titles = len([t for t in set(titles) if t and titles.count(t) > 1])
    return {
        "keywords_selected": len(selected),
        "keyword_volume": sum(k["volume"] for k in kws),
        "avg_difficulty": round(sum(k["difficulty"] for k in kws) / len(kws)) if kws else 0,
        "intents": sorted({k["intent"] for k in kws}),
        "gap_keywords": sum(1 for k in selected if k in GAP_IDS),
        "local_keywords": sum(1 for k in kws if k["intent"] == "local"),
        "informational_keywords": sum(1 for k in kws if k["intent"] == "informational"),
        "page_scores": {pid: pages[pid]["score"] for pid in PAGE_IDS},
        "avg_page_score": round(sum(p["score"] for p in pages.values()) / len(PAGES)),
        "duplicate_titles": dup_titles,
        "technical_done": sum(1 for t in TECH_IDS if tech.get(t)),
        "technical_total": len(TECH_IDS),
        "aeo_done": sum(1 for a in AEO_IDS if aeo.get(a)),
        "aeo_total": len(AEO_IDS),
        "blackhat_on": blackhat,
        "published": bool(ws.get("published")),
    }


def rubric(ws):
    s = stats(ws)
    kw_part = 0
    kw_part += min(8, s["keywords_selected"])            # 8+ keywords
    kw_part += 4 if len(s["intents"]) >= 3 else len(s["intents"])  # intent mix
    kw_part += min(4, s["gap_keywords"])                 # competitor gap
    kw_part += 2 if s["local_keywords"] >= 1 else 0
    kw_part += 2 if s["avg_difficulty"] and s["avg_difficulty"] <= 45 else 0
    parts = {
        "keywords": min(20, kw_part),
        "on_page": round(30 * s["avg_page_score"] / 100),
        "technical": round(25 * s["technical_done"] / s["technical_total"]),
        "aeo_geo": round(15 * s["aeo_done"] / s["aeo_total"]),
        "console": (4 if (ws.get("technical") or {}).get("sitemap_submitted") else 0)
                   + (3 if (ws.get("technical") or {}).get("index_requested") else 0)
                   + (3 if s["published"] else 0),
    }
    return {"parts": parts, "total": min(100, sum(parts.values())),
            "max": {"keywords": 20, "on_page": 30, "technical": 25,
                    "aeo_geo": 15, "console": 10}}


def critical_failures(ws):
    s = stats(ws)
    out = []
    for bid in s["blackhat_on"]:
        item = next(b for b in BLACKHAT if b["id"] == bid)
        out.append({"code": f"blackhat_{bid}",
                    "detail": f"{item['label']}: {item['detail']} Turn it off — SEO shortcuts cost the whole site."})
    tech = ws.get("technical") or {}
    if not tech.get("robots_ok") and s["published"]:
        out.append({"code": "robots_blocking",
                    "detail": "Published while robots.txt still blocks /cotton-kurtis/. Google cannot crawl your money page."})
    if not tech.get("noindex_removed") and s["published"]:
        out.append({"code": "noindex_live",
                    "detail": "Published with accidental noindex still on Summer Dresses. That page can never rank."})
    if s["duplicate_titles"]:
        out.append({"code": "duplicate_titles",
                    "detail": "Two pages share the same title. Each page needs its own title and keyword."})
    return out


# CTR by position (simulated, educational).
CTR = {1: 0.28, 2: 0.15, 3: 0.11, 4: 0.08, 5: 0.06, 6: 0.05, 7: 0.04,
       8: 0.035, 9: 0.03, 10: 0.025}


def rankings(ws):
    """Deterministic simulated position per selected keyword after publish."""
    s = stats(ws)
    quality = rubric(ws)["total"]
    rows = []
    for kid in (ws.get("selected_keywords") or []):
        if kid not in KW_BY_ID:
            continue
        k = KW_BY_ID[kid]
        start = k["our_pos"] or 35
        # Better site quality + easier keyword = bigger climb.
        climb = round((quality / 100) * 22 * (1 - k["difficulty"] / 140))
        if not s["published"]:
            climb = 0
        if s["blackhat_on"]:
            climb = -6  # penalty drop
        new_pos = max(1, min(50, start - climb))
        clicks = round(k["volume"] * CTR.get(new_pos, 0.008 if new_pos <= 20 else 0.002))
        rows.append({"id": kid, "term": k["term"], "volume": k["volume"],
                     "difficulty": k["difficulty"], "intent": k["intent"],
                     "old_pos": k["our_pos"], "new_pos": new_pos,
                     "competitor_pos": k["comp_pos"],
                     "est_clicks_month": clicks})
    rows.sort(key=lambda r: r["new_pos"])
    return rows


def simulate(ws):
    ws = copy.deepcopy(ws or {})
    crit = critical_failures(ws)
    rub = rubric(ws)
    s = stats(ws)
    ranks = rankings(ws)
    clicks = sum(r["est_clicks_month"] for r in ranks)
    top10 = sum(1 for r in ranks if r["new_pos"] <= 10)
    return {"label": LABEL, "tool": TOOL_NAME, "engine_version": ENGINE_VERSION,
            "stats": s, "rubric": rub, "quality_score": rub["total"],
            "verdict": ("Ranking-ready SEO" if rub["total"] >= 85 else
                        "Strong SEO foundation" if rub["total"] >= 70 else
                        "Getting visible" if rub["total"] >= 50 else
                        "Barely visible on Google"),
            "rankings": ranks,
            "traffic": {"est_clicks_month": clicks, "top10_keywords": top10,
                        "keywords_tracked": len(ranks)},
            "page_checks": {pid: page_score(_page(ws, pid))["checks"]
                            for pid in PAGE_IDS},
            "critical_failures": crit,
            "mastery": rub["total"] >= 70 and not crit and s["published"],
            "feedback": _feedback(ws, crit)}


def _feedback(ws, crit):
    s = stats(ws)
    out = []
    if s["keywords_selected"] < 8:
        out.append(f"Keyword research: {s['keywords_selected']}/8+ keywords selected. Mix transactional, informational and local intent.")
    if s["gap_keywords"] < 3:
        out.append("Competitor gap: pick keywords competitors rank top-10 for and you do not — fastest wins.")
    if s["avg_page_score"] < 80:
        weak = min(s["page_scores"], key=s["page_scores"].get)
        out.append(f"On-page: average page score {s['avg_page_score']}/100. Weakest page is '{weak}' — fix title, meta, H1, content, links.")
    if s["technical_done"] < s["technical_total"]:
        out.append(f"Technical audit: {s['technical_done']}/{s['technical_total']} fixes done. Robots, noindex and sitemap first.")
    if s["aeo_done"] < 6:
        out.append(f"AEO/GEO: {s['aeo_done']}/{s['aeo_total']} done. Direct answers, FAQ schema and comparison tables get quoted by AI.")
    if not s["published"]:
        out.append("Publish your changes, then request indexing in Search Console to see rankings move.")
    if crit:
        out.append("Fix critical failures — black-hat shortcuts can remove the site from Google.")
    if not out:
        out.append("SEO complete: keywords, pages, technical, AEO/GEO and Search Console all done. Monitor rankings weekly.")
    return out


TASKS = [
    {"id": 1, "title": "Keyword research for Kavya Clothing", "xp": 60,
     "brief": "Client brief: find 8+ keywords with mixed intent "
              "(transactional + informational + local), average difficulty "
              "45 or below. Volume alone is not a strategy.",
     "criteria": ["8+ keywords selected", "3+ search intents",
                  "1+ local keyword", "Avg difficulty ≤45"]},
    {"id": 2, "title": "Steal competitor keywords (gap analysis)", "xp": 70,
     "brief": "StyleKart and EthnicNest rank for keywords you do not. "
              "Select at least 4 competitor-gap keywords to target.",
     "criteria": ["4+ competitor-gap keywords", "10+ keywords total"]},
    {"id": 3, "title": "On-page SEO: fix every page", "xp": 90,
     "brief": "Edit title, meta, H1, keyword, content, internal links, "
              "alt text, schema and FAQ until every page scores 80+.",
     "criteria": ["Average page score 80+", "No duplicate titles",
                  "Homepage score 80+"]},
    {"id": 4, "title": "Technical audit + Search Console", "xp": 90,
     "brief": "Fix robots, noindex, canonical, speed, mobile, broken "
              "links and coverage. Submit sitemap, request indexing.",
     "criteria": ["9+ technical fixes", "Sitemap submitted",
                  "Indexing requested"]},
    {"id": 5, "title": "AEO & GEO: get quoted by AI answers", "xp": 80,
     "brief": "Direct answers, FAQ schema, comparison table, entity "
              "profile, author bio, citations, fresh date, local info.",
     "criteria": ["7+ AEO/GEO items done", "FAQ schema on"]},
    {"id": 6, "title": "Publish and rank (capstone)", "xp": 130,
     "brief": "Publish everything: quality 85+, zero critical failures, "
              "5+ keywords in top 10, real simulated traffic growth.",
     "criteria": ["Published", "Quality 85+, zero criticals",
                  "5+ keywords top 10", "500+ est. clicks/month"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _c(label, target, achieved, met, hint):
    return {"label": label, "target": target, "achieved": achieved,
            "met": bool(met), "hint": hint}


def grade_task(task_id, ws):
    ws = copy.deepcopy(ws or {})
    s, crit, sim = stats(ws), critical_failures(ws), simulate(ws)
    tech, aeo = ws.get("technical") or {}, ws.get("aeo") or {}
    checks = {
        1: [_c("Keywords selected", "8+", s["keywords_selected"],
               s["keywords_selected"] >= 8, "Pick from the keyword bank."),
            _c("Search intents", "3+", len(s["intents"]),
               len(s["intents"]) >= 3, "Add informational + local keywords."),
            _c("Local keywords", "1+", s["local_keywords"],
               s["local_keywords"] >= 1, "'kurti shop in coimbatore' is local gold."),
            _c("Avg difficulty", "≤45", s["avg_difficulty"],
               0 < s["avg_difficulty"] <= 45, "Drop the hardest keywords.")],
        2: [_c("Competitor-gap keywords", "4+", s["gap_keywords"],
               s["gap_keywords"] >= 4, "Gap = competitor top-10, you are not."),
            _c("Total keywords", "10+", s["keywords_selected"],
               s["keywords_selected"] >= 10, "Build a 10+ keyword target list.")],
        3: [_c("Average page score", "80+", s["avg_page_score"],
               s["avg_page_score"] >= 80, "Fix every red check on each page."),
            _c("Duplicate titles", "0", s["duplicate_titles"],
               s["duplicate_titles"] == 0, "Unique title per page."),
            _c("Homepage score", "80+", s["page_scores"]["home"],
               s["page_scores"]["home"] >= 80, "Homepage is your shop window.")],
        4: [_c("Technical fixes", "9+", s["technical_done"],
               s["technical_done"] >= 9, "Work the audit list top to bottom."),
            _c("Sitemap submitted", "yes", bool(tech.get("sitemap_submitted")),
               tech.get("sitemap_submitted"), "Search Console -> Sitemaps."),
            _c("Indexing requested", "yes", bool(tech.get("index_requested")),
               tech.get("index_requested"), "URL Inspection -> Request indexing.")],
        5: [_c("AEO/GEO items", "7+", s["aeo_done"], s["aeo_done"] >= 7,
               "Direct answers + FAQ + table first."),
            _c("FAQ schema", "on", bool(aeo.get("faq_schema")),
               aeo.get("faq_schema"), "Real questions, honest answers.")],
        6: [_c("Published", "yes", s["published"], s["published"],
               "Publish, then watch rankings."),
            _c("Quality 85+, zero criticals", "85+ / 0",
               f"{sim['quality_score']} / {len(crit)}",
               sim["quality_score"] >= 85 and not crit,
               "Raise the weakest rubric part."),
            _c("Keywords in top 10", "5+", sim["traffic"]["top10_keywords"],
               sim["traffic"]["top10_keywords"] >= 5,
               "Easier keywords climb faster."),
            _c("Est. clicks/month", "500+", sim["traffic"]["est_clicks_month"],
               sim["traffic"]["est_clicks_month"] >= 500,
               "Rankings x volume = traffic.")],
    }
    rows = checks[int(task_id)]
    passed = all(r["met"] for r in rows) and not crit
    task = TASK_BY_ID[int(task_id)]
    return {"task_id": int(task_id), "title": task["title"],
            "passed": passed, "xp": task["xp"] if passed else 0,
            "xp_available": task["xp"], "criteria": rows,
            "quality_score": sim["quality_score"],
            "critical_failures": crit, "stats": s,
            "traffic": sim["traffic"], "feedback": sim["feedback"]}


def public_tasks(progress=None):
    progress = progress or {}
    out, unlocked = [], True
    for t in TASKS:
        p = progress.get(t["id"], {})
        status = "passed" if p.get("passed") else \
            "available" if unlocked else "locked"
        if not p.get("passed"):
            unlocked = False
        out.append({**t, "status": status, "best_score": p.get("best_score")})
    return {"label": LABEL, "tool": TOOL_NAME, "total_xp": TOTAL_XP,
            "xp_earned": sum(t["xp"] for t in TASKS
                             if progress.get(t["id"], {}).get("passed")),
            "tasks": out}


def _flawed_pages():
    return {
        "home": {"title": "Home", "meta": "Welcome to our website.",
                 "h1": "Welcome", "target_keyword": "",
                 "words": 180, "internal_links": 1,
                 "image_alt": False, "schema": False, "faq": False},
        "cotton-kurtis": {"title": "Kurtis | Kavya Clothing Online Store India Best Kurtis",
                           "meta": "Buy kurtis.",
                           "h1": "Kurtis", "target_keyword": "cotton kurti for women",
                           "words": 240, "internal_links": 2,
                           "image_alt": False, "schema": False, "faq": False},
        "summer-dresses": {"title": "Dresses", "meta": "",
                           "h1": "Dresses", "target_keyword": "summer dress for women",
                           "words": 150, "internal_links": 0,
                           "image_alt": False, "schema": False, "faq": False},
        "size-guide": {"title": "Size Guide", "meta": "Size chart.",
                       "h1": "Size Guide", "target_keyword": "how to choose kurti size",
                       "words": 320, "internal_links": 1,
                       "image_alt": True, "schema": False, "faq": False},
        "coimbatore-store": {"title": "Store", "meta": "Visit us.",
                             "h1": "Our Store", "target_keyword": "kurti shop in coimbatore",
                             "words": 120, "internal_links": 1,
                             "image_alt": False, "schema": False, "faq": False},
    }


def starter_workspace():
    return {"mode": "guided", "selected_keywords": ["kw-kavya", "kw-kurti-coimbatore"],
            "pages": _flawed_pages(),
            "technical": {t: False for t in TECH_IDS},
            "aeo": {a: False for a in AEO_IDS},
            "blackhat": {b["id"]: False for b in BLACKHAT},
            "published": False}


def _good_page(title, meta, h1, kw, words=900):
    return {"title": title, "meta": meta, "h1": h1, "target_keyword": kw,
            "words": words, "internal_links": 5, "image_alt": True,
            "schema": True, "faq": True}


def reference_workspace():
    """Complete SEO job passing all 6 tasks (used in tests)."""
    return {
        "mode": "independent",
        "selected_keywords": [
            "kw-cotton-kurti", "kw-kurti-coimbatore", "kw-summer-dress",
            "kw-kurti-size", "kw-cotton-vs-rayon", "kw-office-kurti",
            "kw-plus-size", "kw-best-fabric", "kw-coimbatore-boutique",
            "kw-daily-wear", "kw-leggings", "kw-anarkali"],
        "pages": {
            "home": _good_page(
                "Cotton Kurti for Women | Kavya Clothing Coimbatore",
                "Shop cotton kurti for women at Kavya Clothing, Coimbatore. "
                "Breathable daily and office kurtis, honest prices, easy size "
                "exchange and home delivery across India.",
                "Cotton Kurti for Women", "cotton kurti for women"),
            "cotton-kurtis": _good_page(
                "Cotton Kurti for Women - Daily & Office Wear | Kavya",
                "Buy cotton kurti for women online: daily wear, office wear "
                "and festive styles in sizes S to 3XL. Free shipping over "
                "₹999 and easy 7-day size exchange.",
                "Cotton Kurti for Women Collection", "cotton kurti for women"),
            "summer-dresses": _good_page(
                "Summer Dress for Women | Light Cotton Dresses - Kavya",
                "Summer dress for women in breathable cotton and rayon. "
                "Floral, solid and festive summer dresses with pockets, "
                "sizes S to 3XL, free shipping over ₹999 in India.",
                "Summer Dress for Women", "summer dress for women"),
            "size-guide": _good_page(
                "How to Choose Kurti Size - Complete Size Guide | Kavya",
                "Learn how to choose kurti size with bust, waist and hip "
                "measurements, size chart in inches and cm, and tips for "
                "between sizes. Free exchange if fit is wrong.",
                "How to Choose Kurti Size", "how to choose kurti size", 1100),
            "coimbatore-store": _good_page(
                "Kurti Shop in Coimbatore | Kavya Clothing Peelamedu",
                "Visit our kurti shop in Coimbatore at Peelamedu for cotton "
                "kurtis, summer dresses and festive wear. Open 10am-9pm, "
                "trial rooms available, easy parking nearby.",
                "Kurti Shop in Coimbatore", "kurti shop in coimbatore", 700),
        },
        "technical": {t: True for t in TECH_IDS},
        "aeo": {a: True for a in AEO_IDS},
        "blackhat": {b["id"]: False for b in BLACKHAT},
        "published": True,
    }


SCENARIO = {"label": LABEL, "tool": TOOL_NAME, "brand": BRAND,
            "property": PROPERTY, "module": "Module 3: Search Engine Optimization (SEO)",
            "keywords": KEYWORDS, "competitors": COMPETITORS, "pages": PAGES,
            "technical_items": TECHNICAL_ITEMS, "aeo_items": AEO_ITEMS,
            "blackhat": BLACKHAT,
            "starter_workspace": starter_workspace(),
            "guidance": ["Intent first: transactional buys, informational learns, local visits",
                         "Competitor gap keywords are the fastest wins",
                         "Title 30-60, meta 120-160, keyword in both, one H1",
                         "Technical: robots, noindex, sitemap before content",
                         "AEO/GEO: direct answers get quoted by AI",
                         "Never buy backlinks or stuff keywords"]}


def _digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True,
                                     default=str).encode()).hexdigest()[:24]


def _progress(user):
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="seolab-task-")
    for run in runs:
        try:
            tid = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        entry = progress.setdefault(tid, {"passed": False, "best_score": 0})
        if run.result.get("passed"):
            entry["passed"] = True
        entry["best_score"] = max(entry["best_score"],
                                  run.result.get("quality_score", 0))
    return progress


class SeoLabScenarioView(APIView):
    def get(self, request):
        return Response(SCENARIO)


class SeoLabSimulateView(APIView):
    def post(self, request):
        ws = request.data.get("workspace") or request.data
        result = simulate(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"seolab-sim:{request.user.id}:"
                            f"{ENGINE_VERSION}:{_digest(ws)}",
            defaults={"user": request.user, "scenario": "seolab",
                      "inputs": {"workspace": ws}, "result": result})
        return Response(result)


class SeoLabTasksView(APIView):
    def get(self, request):
        return Response(public_tasks(_progress(request.user)))


class SeoLabTaskGradeView(APIView):
    def post(self, request):
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _progress(request.user).get(
                task_id - 1, {}).get("passed"):
            return Response({"detail": f"Task {task_id} is locked. "
                                       f"Pass task {task_id - 1} first."},
                            status=403)
        ws = request.data.get("workspace") or {}
        report = grade_task(task_id, ws)
        attempt = request.data.get("attempt_id") or _digest(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"seolab-task:{request.user.id}:"
                            f"{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"seolab-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
SEOLAB_URLPATTERNS = [
    path("seolab/scenario/", SeoLabScenarioView.as_view()),
    path("seolab/simulate/", SeoLabSimulateView.as_view()),
    path("seolab/tasks/", SeoLabTasksView.as_view()),
    path("seolab/tasks/grade/", SeoLabTaskGradeView.as_view()),
]
