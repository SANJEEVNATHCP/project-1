"""SocialLab Simulator — social media management console simulation.

Own SocialLab branding, SIMULATED educational data only, fictional clothing
practice brand Kavya Clothing (AOV Rs 1,499, same practice brand as the other
labs). Platform names appear as plain text labels only — no vendor code,
logos or UI is copied, and nothing is posted anywhere real. Deterministic
engine: caption hook quality, hashtag health, media type, best-time fit,
pillar consistency and account completeness drive simulated reach,
engagement, clicks, follower growth and revenue. Same inputs = same results.

Workspace shape (the frontend mirrors this exactly)::

    {
      "mode": "guided" | "independent",
      "team_mode": bool,              # team approval workflow on/off
      "accounts": {                   # keys: ig, fb, linkedin, youtube, x
        "ig": {"connected": bool, "handle": str, "bio_link": str,
               "profile_complete": bool}, ...},
      "pillars": [{"name": str, "share_pct": number}, ...],   # shares ~100
      "posts": [{
        "id": str, "caption": str, "hashtags": [str, ...],
        "first_comment": str,
        "media_type": "image" | "carousel" | "reel" | "text",
        "platforms": ["ig", ...],     # platform keys, see PLATFORMS
        "pillar": str,                # one of the pillar names
        "scheduled_day": int,         # 1..30 (day in the plan month)
        "scheduled_hour": int,        # 0..23
        "status": "draft" | "review" | "approved" | "scheduled"
                  | "published",
        "approved": bool,             # team approval granted
        "copyrighted_media": bool,    # uses media we do not own
        "adapted_per_platform": bool, # caption adapted per platform
        "hook_seconds": number,       # reels: seconds to the hook (<=3 best)
      }, ...],
      "inbox_actions": {"replied_ids": [inbox_id, ...],
                        "hidden_spam_ids": [inbox_id, ...],
                        "assigned_ids": [inbox_id, ...]},
      "report": {"best_platform": str,        # platform key, e.g. "ig"
                 "worst_pillar": str, "recommendation": str,
                 "engagement_rate_pct": number | None,
                 "competitor_name": str, "competitor_best_pillar": str,
                 "competitor_posts_per_week": number | None,
                 "total_reach_30d": number | None,
                 "follower_growth_30d": number | None},
      "plan_30d": {"posts_per_week": number, "pillar_mix_ok": bool,
                   "platforms": [platform_key, ...],
                   "reels_per_week": number,
                   "inbox_sla_hours": number | None,
                   "approval_workflow": bool,
                   "target_engagement_rate_pct": number | None},
      "rescue": {"baseline_post_id": str,     # weak historical post id
                 "revised_post_id": str},     # student's improved post id
    }

Parent wiring (do not edit urls.py here): add ``SOCIALLAB_URLPATTERNS``
to apps/simulators/urls.py urlpatterns. Mounted under api/v1/simulators/.
"""
import copy
import hashlib
import json
import random
import re

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "sociallab-engine-v1"
LABEL = "SIMULATED educational data — nothing is posted to any real account"
LAB_NAME = "SocialLab Simulator"
BRAND = "Kavya Clothing (fictional practice brand)"
AOV_INR = 1499

# Plain text platform labels only (no vendor branding/assets).
PLATFORMS = {
    "ig": {"label": "Instagram", "followers": 18420, "reach_rate": 0.42,
           "engagement_rate": 0.042, "click_rate": 0.012,
           "best_hours": [12, 18, 19, 20]},
    "fb": {"label": "Facebook", "followers": 12680, "reach_rate": 0.30,
           "engagement_rate": 0.026, "click_rate": 0.009,
           "best_hours": [9, 13, 19]},
    "linkedin": {"label": "LinkedIn", "followers": 4230, "reach_rate": 0.26,
                 "engagement_rate": 0.034, "click_rate": 0.014,
                 "best_hours": [8, 9, 12]},
    "youtube": {"label": "YouTube", "followers": 9870, "reach_rate": 0.36,
                "engagement_rate": 0.031, "click_rate": 0.016,
                "best_hours": [18, 19, 20]},
    "x": {"label": "X", "followers": 5120, "reach_rate": 0.22,
          "engagement_rate": 0.017, "click_rate": 0.007,
          "best_hours": [9, 12, 17]},
}
PLATFORM_KEYS = list(PLATFORMS)

PILLARS = [
    {"name": "Product", "share_pct": 35,
     "note": "New arrivals, fabric, price, how it fits"},
    {"name": "Education", "share_pct": 30,
     "note": "Styling tips, care guides, size help"},
    {"name": "Community", "share_pct": 20,
     "note": "Customer photos, polls, behind the scenes"},
    {"name": "Offers", "share_pct": 15,
     "note": "Festive offers, bundles, limited drops"},
]
_PILLAR_ENGAGEMENT = {"Education": 1.25, "Community": 1.15,
                      "Product": 0.95, "Offers": 0.62}
_MEDIA_REACH = {"reel": 1.45, "carousel": 1.20, "image": 1.0, "text": 0.75}
_MEDIA_ENGAGEMENT = {"reel": 1.30, "carousel": 1.15, "image": 1.0,
                     "text": 0.80}
MEDIA_TYPES = list(_MEDIA_REACH)

BENCHMARKS = {
    "engagement_rate_pct": "Healthy small-brand range ~2–6% of reach; "
                           "judge per platform, not one blended number",
    "hashtags": "3–10 relevant tags; over 30 is spam behaviour",
    "reel_hook": "Hook in the first 3 seconds or viewers scroll away",
    "posting_cadence": "4–6 posts/week across platforms beats daily spam",
    "inbox_sla": "Reply to negative comments within 24 hours",
    "pillar_mix": "Product 35 / Education 30 / Community 20 / Offers 15",
}

BRANDED_TAGS = {"kavyaclothing", "kavyaclothingcbe"}
LOCAL_NICHE_TAGS = {"coimbatore", "cottonkurti", "kurtilove",
                    "ethnicwear", "festivewear", "tamilnadu",
                    "smallbusinessindia", "handloomcotton"}
SPAM_TAGS = {"followforfollow", "likeforlike", "follow4follow", "l4l",
             "f4f", "gainfollowers", "followme", "instagoodspam"}
CTA_WORDS = ["comment", "save this", "share", "tap", "shop", "link in bio",
             "tell us", "follow", "dm us", "order", "which one", "vote"]
HOOK_WORDS = ["how", "why", "ways", "mistakes", "stop", "before", "secret",
              "vs", "never", "always", "checklist", "guide"]


def _r2(x):
    return round(float(x), 2)


def _clamp(x, lo, hi):
    return max(lo, min(hi, x))


def _num(value, default=0):
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


# ------------------------------------------------------------- seeded data
_CAPTIONS = {
    "Product": [
        "New cotton kurti drop — breathable weave, festive colours",
        "This week at Kavya: handloom cotton kurtis from ₹999",
        "One kurti, three lengths — find your fit",
        "Festive edit is live: cotton, colour, comfort",
    ],
    "Education": [
        "3 ways to style one cotton kurti for festive mornings",
        "How to wash handloom cotton so colours stay bright",
        "Size guide: measure once, order right every time",
        "5 kurti mistakes that make outfits look dull",
    ],
    "Community": [
        "Priya styled her Kavya kurti for Pongal — your turn?",
        "Behind the stitching table in Coimbatore",
        "Poll: maroon or mustard for the festive drop?",
        "Customer of the week: Anitha's office-to-evening look",
    ],
    "Offers": [
        "Festive offer: kurtis from ₹999, this week only",
        "Bundle and save on festive cotton sets",
        "Sale ends Sunday — festive kurtis up to 40% off",
        "First order offer inside, tap to shop",
    ],
}
_PLATFORM_CYCLE = ["ig", "ig", "fb", "ig", "youtube", "linkedin", "ig",
                   "fb", "x", "ig", "fb", "youtube"]
_PILLAR_CYCLE = ["Education", "Product", "Community", "Product",
                 "Education", "Offers", "Product", "Community"]
_MEDIA_BY_PLATFORM = {
    "ig": ["reel", "carousel", "image", "reel"],
    "fb": ["image", "carousel", "reel", "image"],
    "linkedin": ["text", "carousel", "image", "text"],
    "youtube": ["reel", "reel", "image", "reel"],
    "x": ["text", "image", "text", "image"],
}


def _build_posts():
    rng = random.Random(20261230)
    posts = []
    for i in range(36):
        platform = _PLATFORM_CYCLE[i % len(_PLATFORM_CYCLE)]
        pillar = _PILLAR_CYCLE[i % len(_PILLAR_CYCLE)]
        media = _MEDIA_BY_PLATFORM[platform][
            (i // len(_PLATFORM_CYCLE)) % 4]
        base = PLATFORMS[platform]
        reach = int(round(
            base["followers"] * base["reach_rate"] * _MEDIA_REACH[media]
            * rng.uniform(0.82, 1.18)))
        eng_rate = (base["engagement_rate"] * _PILLAR_ENGAGEMENT[pillar]
                    * _MEDIA_ENGAGEMENT[media] * rng.uniform(0.85, 1.15))
        engagement = int(round(reach * eng_rate))
        clicks = int(round(reach * base["click_rate"]
                           * (1.35 if pillar == "Offers" else 1.0)
                           * rng.uniform(0.8, 1.2)))
        captions = _CAPTIONS[pillar]
        posts.append({
            "id": f"hist-{i + 1:02d}", "platform": platform,
            "platform_label": base["label"], "pillar": pillar,
            "media_type": media,
            "caption": captions[i % len(captions)],
            "day": 1 + (i * 29 // 35),
            "hour": base["best_hours"][i % len(base["best_hours"])],
            "reach": reach, "engagement": engagement,
            "engagement_rate_pct": _r2(engagement / reach * 100)
            if reach else 0,
            "likes": int(round(engagement * 0.68)),
            "comments": int(round(engagement * 0.12)),
            "shares": int(round(engagement * 0.08)),
            "saves": int(round(engagement * 0.12)),
            "clicks": clicks,
        })
    return posts


def _build_daily_series():
    rng = random.Random(77031)
    total_now = sum(p["followers"] for p in PLATFORMS.values())
    followers = total_now - 2470
    series = []
    for day in range(1, 31):
        followers += int(round(2470 / 30 * rng.uniform(0.6, 1.5)))
        if day == 30:
            followers = total_now
        reach = int(round(rng.uniform(6800, 11800)
                          * (1.18 if day % 7 in (0, 6) else 1.0)))
        engagement = int(round(reach * rng.uniform(0.040, 0.053)))
        series.append({"day": day, "followers": followers,
                       "reach": reach, "engagement": engagement})
    return series


_INBOX_SEED = [
    # platform, type, author, text, sentiment, age_hours, spam
    ("ig", "comment", "Priya S", "Loved the maroon kurti, fabric is so soft!",
     "positive", 3, False),
    ("ig", "comment", "Divya M", "My order arrived in wrong size, very "
     "disappointed. Nobody replied to my DM.", "negative", 31, False),
    ("fb", "comment", "spam_account_88", "Earn money from home, click my "
     "profile link!!!", "neutral", 5, True),
    ("ig", "dm", "Anitha R", "Is the mustard kurti available in XL?",
     "neutral", 6, False),
    ("youtube", "comment", "Kavitha N", "Styling tips video was super "
     "useful, saved it.", "positive", 12, False),
    ("ig", "comment", "Meena K", "Colour faded after first wash. Expected "
     "better quality for this price.", "negative", 49, False),
    ("x", "comment", "bot_growth_12", "Buy 10k followers cheap, DM now",
     "neutral", 8, True),
    ("fb", "dm", "Revathi P", "Do you deliver to Madurai? Delivery time?",
     "neutral", 9, False),
    ("ig", "comment", "Sowmya T", "Wore it for Pongal, got so many "
     "compliments!", "positive", 20, False),
    ("linkedin", "comment", "Arun V", "Great to see a Coimbatore brand "
     "growing. Do you hire interns?", "positive", 26, False),
    ("ig", "dm", "Nithya B", "Payment done but no confirmation message. "
     "Please check urgently.", "negative", 27, False),
    ("fb", "comment", "promo_king_01", "FREE iPhone giveaway, enter here",
     "neutral", 14, True),
    ("ig", "comment", "Lakshmi D", "What is the price of the green one?",
     "neutral", 4, False),
    ("youtube", "comment", "Farhana S", "Please do a video on kurti care "
     "for monsoon.", "neutral", 40, False),
    ("ig", "comment", "deepa_r", "Third order this year, quality never "
     "drops.", "positive", 52, False),
    ("fb", "comment", "Rani M", "Stitching came loose in a week. Want a "
     "replacement.", "negative", 8, False),
    ("ig", "dm", "crypto_guru_99", "Invest and double your money in 7 days",
     "neutral", 2, True),
    ("x", "comment", "Karthik J", "Cotton quality is genuinely good for "
     "the price.", "positive", 18, False),
]


def _build_inbox():
    return [{"id": f"inbox-{i + 1:02d}", "platform": p,
             "platform_label": PLATFORMS[p]["label"], "type": t,
             "author": a, "text": text, "sentiment": s,
             "age_hours": age, "spam": spam}
            for i, (p, t, a, text, s, age, spam) in enumerate(_INBOX_SEED)]


COMPETITORS = [
    {"name": "VastraKart (fictional)", "followers": 64200,
     "posts_per_week": 9, "engagement_rate_pct": 4.9,
     "best_pillar": "Offers", "reel_share_pct": 55,
     "note": "Biggest audience, discount-led, engagement is diluted"},
    {"name": "EthnicNest (fictional)", "followers": 31750,
     "posts_per_week": 6, "engagement_rate_pct": 6.8,
     "best_pillar": "Education", "reel_share_pct": 62,
     "note": "Smaller but strongest engagement — styling-tip reels"},
    {"name": "ThreadTales (fictional)", "followers": 22140,
     "posts_per_week": 4, "engagement_rate_pct": 5.6,
     "best_pillar": "Community", "reel_share_pct": 38,
     "note": "Customer-story led, posts less often"},
]

LISTENING = {
    "mentions": [
        {"author": "stylebydivya", "platform": "ig",
         "text": "Kavya cotton kurti survived a full Coimbatore summer day",
         "sentiment": "positive", "reach": 4200},
        {"author": "madurai_moms", "platform": "fb",
         "text": "Anyone ordered from Kavya Clothing? Size true to chart?",
         "sentiment": "neutral", "reach": 1800},
        {"author": "kurti.diaries", "platform": "ig",
         "text": "Festive drop colours are gorgeous this year",
         "sentiment": "positive", "reach": 6100},
        {"author": "value_shopper_in", "platform": "x",
         "text": "Delivery took 6 days, kurti itself is fine",
         "sentiment": "negative", "reach": 950},
        {"author": "cbe_local_guide", "platform": "ig",
         "text": "Local brand spotlight: Kavya Clothing, RS Puram",
         "sentiment": "positive", "reach": 7300},
        {"author": "ethnicwear_finds", "platform": "youtube",
         "text": "Honest review: Kavya festive kurti try-on",
         "sentiment": "positive", "reach": 12400},
    ],
    "hashtags": [
        {"tag": "#CottonKurti", "volume_30d": 48200, "sentiment": "positive"},
        {"tag": "#Coimbatore", "volume_30d": 96500, "sentiment": "positive"},
        {"tag": "#FestiveWear", "volume_30d": 73100, "sentiment": "positive"},
        {"tag": "#KurtiLove", "volume_30d": 21900, "sentiment": "positive"},
        {"tag": "#EthnicWear", "volume_30d": 88400, "sentiment": "neutral"},
        {"tag": "#KavyaClothing", "volume_30d": 1340, "sentiment": "positive"},
        {"tag": "#HandloomCotton", "volume_30d": 15800,
         "sentiment": "positive"},
        {"tag": "#SaleAlert", "volume_30d": 51200, "sentiment": "neutral"},
    ],
}

DEMOGRAPHICS = {
    "age": [{"band": "18–24", "share_pct": 28},
            {"band": "25–34", "share_pct": 36},
            {"band": "35–44", "share_pct": 21},
            {"band": "45+", "share_pct": 15}],
    "cities": [{"city": "Coimbatore", "share_pct": 34},
               {"city": "Chennai", "share_pct": 18},
               {"city": "Madurai", "share_pct": 12},
               {"city": "Salem", "share_pct": 9},
               {"city": "Bengaluru", "share_pct": 8},
               {"city": "Other", "share_pct": 19}],
    # Active-hours heatmap: rows Mon..Sun, columns hour blocks, 0-100.
    "active_hours": {
        "days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        "hour_blocks": [6, 9, 12, 15, 18, 21],
        "values": [
            [32, 48, 66, 44, 82, 74], [30, 50, 68, 46, 84, 75],
            [31, 52, 70, 47, 86, 77], [33, 51, 69, 48, 88, 79],
            [35, 53, 72, 52, 90, 84], [58, 74, 80, 66, 92, 88],
            [62, 78, 84, 70, 89, 82],
        ],
        "note": "Audience is most active 18:00–21:00, weekends from 9:00",
    },
}

DATASET_POSTS = _build_posts()
DAILY_SERIES = _build_daily_series()
INBOX = _build_inbox()


def _group_rate(posts, key):
    groups = {}
    for p in posts:
        g = groups.setdefault(p[key], {"posts": 0, "reach": 0,
                                       "engagement": 0, "clicks": 0})
        g["posts"] += 1
        g["reach"] += p["reach"]
        g["engagement"] += p["engagement"]
        g["clicks"] += p["clicks"]
    for g in groups.values():
        g["engagement_rate_pct"] = _r2(g["engagement"] / g["reach"] * 100) \
            if g["reach"] else 0
    return groups


def dataset_summary():
    """Ground truth from the seeded 30 days (report tasks grade vs this)."""
    by_platform = _group_rate(DATASET_POSTS, "platform")
    by_pillar = _group_rate(DATASET_POSTS, "pillar")
    total_reach_posts = sum(p["reach"] for p in DATASET_POSTS)
    total_engagement = sum(p["engagement"] for p in DATASET_POSTS)
    weakest = min(DATASET_POSTS, key=lambda p: p["engagement_rate_pct"])
    strongest = max(DATASET_POSTS, key=lambda p: p["engagement_rate_pct"])
    return {
        "posts_30d": len(DATASET_POSTS),
        "total_reach_30d": sum(d["reach"] for d in DAILY_SERIES),
        "post_reach_30d": total_reach_posts,
        "total_engagement_30d": total_engagement,
        "engagement_rate_pct": _r2(total_engagement / total_reach_posts
                                   * 100) if total_reach_posts else 0,
        "total_clicks_30d": sum(p["clicks"] for p in DATASET_POSTS),
        "followers_total": DAILY_SERIES[-1]["followers"],
        # Daily series starts 2,470 below today's total (see builder).
        "follower_growth_30d": 2470,
        "best_platform": max(by_platform,
                             key=lambda k: by_platform[k]
                             ["engagement_rate_pct"]),
        "worst_pillar": min(by_pillar,
                            key=lambda k: by_pillar[k]
                            ["engagement_rate_pct"]),
        "best_pillar": max(by_pillar,
                           key=lambda k: by_pillar[k]
                           ["engagement_rate_pct"]),
        "by_platform": by_platform, "by_pillar": by_pillar,
        "weakest_post": weakest, "strongest_post": strongest,
    }


def strongest_competitor():
    """Strongest = highest engagement rate, not biggest follower count."""
    return max(COMPETITORS, key=lambda c: c["engagement_rate_pct"])


def _accounts_seed():
    summary = dataset_summary()
    seed = {
        "ig": {"handle": "@kavyaclothing", "connected": True,
               "bio_link": "kavyaclothing.example.in/festive",
               "profile_complete": True, "status": "connected",
               "posts_count": 214},
        "fb": {"handle": "Kavya Clothing", "connected": True,
               "bio_link": "", "profile_complete": False,
               "status": "needs_attention", "posts_count": 167},
        "linkedin": {"handle": "", "connected": False, "bio_link": "",
                     "profile_complete": False, "status": "not_connected",
                     "posts_count": 0},
        "youtube": {"handle": "@KavyaClothing", "connected": True,
                    "bio_link": "kavyaclothing.example.in",
                    "profile_complete": True, "status": "connected",
                    "posts_count": 58},
        "x": {"handle": "", "connected": False, "bio_link": "",
              "profile_complete": False, "status": "not_connected",
              "posts_count": 0},
    }
    accounts = []
    for key in PLATFORM_KEYS:
        stats = summary["by_platform"].get(key, {})
        accounts.append({
            "key": key, "label": PLATFORMS[key]["label"],
            "followers": PLATFORMS[key]["followers"],
            "best_hours": PLATFORMS[key]["best_hours"],
            "engagement_rate_pct": stats.get("engagement_rate_pct", 0),
            "reach_30d": stats.get("reach", 0),
            **seed[key],
        })
    return accounts


# --------------------------------------------------------------- workspaces
def _blank_accounts():
    return {key: {"connected": False, "handle": "", "bio_link": "",
                  "profile_complete": False} for key in PLATFORM_KEYS}


def _blank_report():
    return {"best_platform": "", "worst_pillar": "", "recommendation": "",
            "engagement_rate_pct": None, "competitor_name": "",
            "competitor_best_pillar": "",
            "competitor_posts_per_week": None, "total_reach_30d": None,
            "follower_growth_30d": None}


def _blank_plan():
    return {"posts_per_week": 0, "pillar_mix_ok": False, "platforms": [],
            "reels_per_week": 0, "inbox_sla_hours": None,
            "approval_workflow": False, "target_engagement_rate_pct": None}


def empty_workspace(mode="guided"):
    return {
        "mode": mode, "team_mode": mode != "independent",
        "accounts": _blank_accounts(), "pillars": [], "posts": [],
        "inbox_actions": {"replied_ids": [], "hidden_spam_ids": [],
                          "assigned_ids": []},
        "report": _blank_report(), "plan_30d": _blank_plan(),
        "rescue": {"baseline_post_id": "", "revised_post_id": ""},
    }


def _draft(pid, caption, tags, media, platforms, pillar, day, hour,
           hook=2):
    return {"id": pid, "caption": caption, "hashtags": tags,
            "first_comment": "", "media_type": media,
            "platforms": platforms, "pillar": pillar,
            "scheduled_day": day, "scheduled_hour": hour,
            "status": "draft", "approved": False,
            "copyrighted_media": False, "adapted_per_platform": True,
            "hook_seconds": hook if media == "reel" else 0}


def guided_workspace():
    """Good starter: 3 accounts live, pillars set, 4 draft posts.

    The student still has to connect/fix accounts, schedule + get approval,
    clear the inbox and write the report/plan.
    """
    ws = empty_workspace("guided")
    ws["accounts"].update({
        "ig": {"connected": True, "handle": "@kavyaclothing",
               "bio_link": "kavyaclothing.example.in/festive",
               "profile_complete": True},
        "fb": {"connected": True, "handle": "Kavya Clothing",
               "bio_link": "", "profile_complete": False},
        "youtube": {"connected": True, "handle": "@KavyaClothing",
                    "bio_link": "kavyaclothing.example.in",
                    "profile_complete": True},
    })
    ws["pillars"] = [{"name": p["name"], "share_pct": p["share_pct"]}
                     for p in PILLARS]
    tags = ["KavyaClothing", "Coimbatore", "CottonKurti", "FestiveWear",
            "EthnicWear"]
    ws["posts"] = [
        _draft("post-1", "3 ways to style one cotton kurti — which look "
               "is yours?\nSave this for festive mornings and tap the "
               "link in bio to shop.\nBreathable handloom cotton, "
               "stitched in Coimbatore.", tags, "reel", ["ig"],
               "Education", 1, 19),
        _draft("post-2", "New festive kurtis from ₹999 — maroon or "
               "mustard?\nComment your pick and tap link in bio to "
               "order.\nSoft cotton that breathes all day.", tags,
               "carousel", ["ig"], "Product", 2, 12),
        _draft("post-3", "Priya wore her Kavya kurti for Pongal — want "
               "to be featured?\nShare your photo and tag us to join "
               "the community wall.", tags, "image", ["fb"],
               "Community", 3, 19, hook=0),
        _draft("post-4", "How we stitch festive kurtis in Coimbatore "
               "in 60 seconds\nFollow for the full making series and "
               "tell us your favourite colour.", tags, "reel",
               ["youtube"], "Education", 4, 19),
    ]
    # Old negative comments already answered, so the starter is not in a
    # critical state; newer inbox items are the student's job.
    ws["inbox_actions"]["replied_ids"] = [
        item["id"] for item in INBOX
        if item["sentiment"] == "negative" and item["age_hours"] > 24]
    ws["plan_30d"].update({"posts_per_week": 3,
                           "platforms": ["ig", "fb", "youtube"],
                           "reels_per_week": 1, "inbox_sla_hours": 24,
                           "approval_workflow": True})
    ws["rescue"]["baseline_post_id"] = dataset_summary()["weakest_post"]["id"]
    return ws


# ------------------------------------------------------------------ engine
def caption_quality(caption):
    """Score 0-100 + issues. Hook first line, question/number, CTA, length."""
    text = (caption or "").strip()
    if not text:
        return {"score": 0, "issues": ["Caption is empty"], "length": 0,
                "first_line": "", "hook_first_line": False,
                "has_question": False, "has_number": False,
                "has_cta": False}
    first_line = text.split("\n")[0].strip()
    low, first_low = text.lower(), first_line.lower()
    has_question = "?" in text
    has_number = any(ch.isdigit() for ch in text)
    has_cta = any(w in low for w in CTA_WORDS)
    hook = len(first_line) <= 90 and (
        "?" in first_line or any(ch.isdigit() for ch in first_line)
        or any(w in first_low for w in HOOK_WORDS))
    issues, score = [], 35
    if hook:
        score += 20
    else:
        issues.append("First line is not a hook — open with a number, "
                      "question or 'how/why' promise in under 90 chars")
    if has_question:
        score += 10
    else:
        issues.append("No question — questions pull comments")
    if has_number:
        score += 10
    else:
        issues.append("No number/price — specifics stop the scroll")
    if has_cta:
        score += 10
    else:
        issues.append("No call to action (comment / save / tap link in bio)")
    if 80 <= len(text) <= 280:
        score += 10
    elif len(text) < 40:
        score -= 10
        issues.append(f"Caption is only {len(text)} chars — too thin")
    elif len(text) > 500:
        score -= 8
        issues.append(f"Caption is {len(text)} chars — trim it, the hook "
                      "gets buried")
    else:
        score += 4
    if any(w in low for w in ("kurti", "cotton", "coimbatore", "festive",
                              "kavya")):
        score += 5
    return {"score": int(_clamp(score, 0, 100)), "issues": issues,
            "length": len(text), "first_line": first_line,
            "hook_first_line": hook, "has_question": has_question,
            "has_number": has_number, "has_cta": has_cta}


def _normalise_tags(hashtags, caption=""):
    tags = []
    if isinstance(hashtags, str):
        hashtags = hashtags.replace(",", " ").split()
    for tag in hashtags or []:
        clean = str(tag).strip().lstrip("#").lower()
        if clean:
            tags.append(clean)
    if not tags and caption:
        tags = [t.lower() for t in re.findall(r"#(\w+)", caption)]
    return tags


def hashtag_assessment(hashtags, caption=""):
    """3-10 relevant tags is the healthy zone; >30 is spam (critical)."""
    tags = _normalise_tags(hashtags, caption)
    count = len(tags)
    issues = []
    if count == 0:
        score = 20
        issues.append("No hashtags — discovery suffers")
    elif count <= 2:
        score = 50
        issues.append("Only 1–2 hashtags — aim for 3–10 relevant tags")
    elif count <= 10:
        score = 70
    elif count <= 20:
        score = 55
        issues.append(f"{count} hashtags dilutes relevance — aim 3–10")
    elif count <= 30:
        score = 30
        issues.append(f"{count} hashtags looks spammy — cut to 3–10")
    else:
        score = 0
        issues.append(f"{count} hashtags is hashtag spam (over 30)")
    branded = bool(set(tags) & BRANDED_TAGS)
    local_niche = bool(set(tags) & LOCAL_NICHE_TAGS)
    spam = sorted(set(tags) & SPAM_TAGS)
    duplicates = count - len(set(tags))
    if branded:
        score += 12
    elif count:
        issues.append("Add the branded tag #KavyaClothing")
    if local_niche:
        score += 12
    elif count:
        issues.append("Add a local/niche tag (#Coimbatore, #CottonKurti)")
    if spam:
        score -= 15 * len(spam)
        issues.append("Spam tags hurt reach: "
                      + ", ".join("#" + s for s in spam))
    if duplicates:
        score -= 8 * duplicates
        issues.append("Duplicate hashtags waste slots")
    return {"score": int(_clamp(score, 0, 100)), "count": count,
            "tags": tags, "branded": branded, "local_niche": local_niche,
            "spam_tags": spam, "is_spam": count > 30, "issues": issues}


def best_time_factor(platform, hour):
    """1.25 at a platform's best hour, down to 0.65 in the dead of night."""
    try:
        hour = int(hour) % 24
    except (TypeError, ValueError):
        hour = 12
    best = PLATFORMS.get(platform, PLATFORMS["ig"])["best_hours"]
    if hour in best:
        return 1.25
    if any(abs(hour - b) == 1 for b in best):
        return 1.10
    if hour < 6 or hour >= 23:
        return 0.65
    if 7 <= hour <= 22:
        return 1.0
    return 0.85


def media_factor(media_type, platform=None):
    factor = _MEDIA_REACH.get(media_type, 1.0)
    if platform == "linkedin" and media_type == "text":
        factor = 1.05  # text posts travel well on LinkedIn
    if platform == "youtube" and media_type == "reel":
        factor = 1.55
    return factor


def _posts(ws):
    posts = ws.get("posts") if isinstance(ws, dict) else None
    return [p for p in posts if isinstance(p, dict)] \
        if isinstance(posts, list) else []


def _accounts(ws):
    accounts = ws.get("accounts") if isinstance(ws, dict) else None
    return accounts if isinstance(accounts, dict) else {}


def _inbox_actions(ws):
    actions = ws.get("inbox_actions") if isinstance(ws, dict) else None
    actions = actions if isinstance(actions, dict) else {}
    return {k: list(actions.get(k) or [])
            for k in ("replied_ids", "hidden_spam_ids", "assigned_ids")}


def simulate_post(post, ws=None):
    """Simulated publish result for one post across its platforms."""
    post = post if isinstance(post, dict) else {}
    accounts = _accounts(ws or {})
    caption = post.get("caption", "")
    cq = caption_quality(caption)
    tags = hashtag_assessment(post.get("hashtags"), caption)
    platforms = [p for p in (post.get("platforms") or ["ig"])
                 if p in PLATFORMS] or ["ig"]
    media = post.get("media_type") or "image"
    hour = post.get("scheduled_hour", 12)
    caption_factor = 0.65 + 0.55 * cq["score"] / 100
    hashtag_factor = 0.80 + 0.35 * tags["score"] / 100
    hook_factor = 1.0
    if media == "reel":
        hook = _num(post.get("hook_seconds"), 0)
        hook_factor = 1.15 if 0 < hook <= 3 else 1.0 if hook <= 5 else 0.80
    adapted = bool(post.get("adapted_per_platform"))
    adapt_factor = 1.08 if len(platforms) > 1 and adapted else \
        0.82 if len(platforms) >= 3 else 1.0
    pillar_factor = _PILLAR_ENGAGEMENT.get(post.get("pillar"), 1.0)
    per_platform = {}
    for key in platforms:
        base = PLATFORMS[key]
        account = accounts.get(key) or {}
        connected_factor = 1.0 if not accounts or account.get("connected") \
            else 0.30
        time_factor = best_time_factor(key, hour)
        reach = int(round(
            base["followers"] * base["reach_rate"]
            * media_factor(media, key) * time_factor * caption_factor
            * hashtag_factor * hook_factor * adapt_factor
            * connected_factor))
        eng_rate = (base["engagement_rate"] * _MEDIA_ENGAGEMENT.get(media, 1)
                    * pillar_factor * (0.75 + 0.35 * cq["score"] / 100)
                    * (0.95 + 0.08 * time_factor))
        engagement = int(round(reach * eng_rate))
        bio_factor = 1.15 if account.get("bio_link") else 0.80
        clicks = int(round(reach * base["click_rate"]
                           * (1.25 if cq["has_cta"] else 0.70) * bio_factor))
        per_platform[key] = {
            "platform_label": base["label"], "reach": reach,
            "engagement": engagement,
            "engagement_rate_pct": _r2(engagement / reach * 100)
            if reach else 0,
            "clicks": clicks,
            "follower_growth": int(round(engagement * 0.045
                                         + reach * 0.0015)),
            "best_time_factor": time_factor,
            "media_factor": media_factor(media, key),
        }
    reach = sum(v["reach"] for v in per_platform.values())
    engagement = sum(v["engagement"] for v in per_platform.values())
    clicks = sum(v["clicks"] for v in per_platform.values())
    orders = int(round(clicks * 0.03))
    return {
        "post_id": post.get("id"), "pillar": post.get("pillar"),
        "media_type": media, "platforms": platforms,
        "status": post.get("status", "draft"),
        "reach": reach, "engagement": engagement,
        "engagement_rate_pct": _r2(engagement / reach * 100) if reach else 0,
        "clicks": clicks,
        "follower_growth": sum(v["follower_growth"]
                               for v in per_platform.values()),
        "estimated_orders": orders, "revenue_inr": orders * AOV_INR,
        "caption_quality": cq, "hashtag_assessment": tags,
        "per_platform": per_platform,
    }


def critical_failures(ws):
    """Hard stops — mastery impossible while any is present."""
    ws = ws if isinstance(ws, dict) else {}
    posts = _posts(ws)
    crit = []

    def add(key, label, fix, ids):
        crit.append({"key": key, "label": label, "fix": fix, "ids": ids})

    if ws.get("team_mode"):
        unapproved = [p.get("id") for p in posts
                      if p.get("status") in ("scheduled", "published")
                      and not p.get("approved")]
        if unapproved:
            add("unapproved_publish",
                "Scheduled/published without team approval",
                "In team mode every post needs approval before it is "
                "scheduled — send it for review first.", unapproved)
    spammy = [p.get("id") for p in posts
              if hashtag_assessment(p.get("hashtags"),
                                    p.get("caption", ""))["is_spam"]]
    if spammy:
        add("hashtag_spam", "Hashtag spam (over 30 hashtags)",
            "Cut to 3–10 relevant hashtags: branded + local + niche.",
            spammy)
    unadapted = [p.get("id") for p in posts
                 if not p.get("adapted_per_platform")
                 and len(p.get("platforms") or []) >= 3]
    if unadapted:
        add("same_caption_all_platforms",
            "Same caption blasted to 3+ platforms",
            "Adapt caption, hashtags and format per platform — audiences "
            "and norms differ.", unadapted)
    replied = set(_inbox_actions(ws)["replied_ids"])
    ignored = [item["id"] for item in INBOX
               if item["sentiment"] == "negative"
               and item["age_hours"] > 24 and item["id"] not in replied]
    if ignored:
        add("negative_ignored_24h",
            "Negative comment ignored over 24 hours",
            "Reply to negative comments within 24 hours — silence reads "
            "as not caring and spreads.", ignored)
    copyrighted = [p.get("id") for p in posts if p.get("copyrighted_media")]
    if copyrighted:
        add("copyrighted_media", "Copyrighted media in a post",
            "Only post media the brand owns or has a licence for — "
            "replace it with original photos/video.", copyrighted)
    return crit


def rubric(ws):
    """Rubric /100: accounts 10, pillars/calendar 20, caption/hook 20,
    scheduling 15, inbox/community 15, analytics/report 20."""
    ws = ws if isinstance(ws, dict) else {}
    accounts = _accounts(ws)
    posts = _posts(ws)
    pillars = [p for p in (ws.get("pillars") or []) if isinstance(p, dict)]
    actions = _inbox_actions(ws)
    report = ws.get("report") or {}
    summary = dataset_summary()

    connected = [k for k in PLATFORM_KEYS
                 if (accounts.get(k) or {}).get("connected")]
    complete = [k for k in connected
                if (accounts.get(k) or {}).get("profile_complete")]
    bio = [k for k in connected if (accounts.get(k) or {}).get("bio_link")]
    accounts_score = round(5 * len(connected) / 5 + 3 * len(complete) / 5
                           + 2 * len(bio) / 5)

    live = [p for p in posts
            if p.get("status") in ("approved", "scheduled", "published")]
    pillar_names = {p.get("name") for p in pillars}
    share_total = sum(_num(p.get("share_pct")) for p in pillars)
    calendar = 0
    if len(pillars) >= 3:
        calendar += 4
    elif pillars:
        calendar += 2
    if pillars and abs(share_total - 100) <= 5:
        calendar += 4
    calendar += round(6 * min(1, len(live) / 8))
    if live and pillar_names:
        actual = {}
        for p in live:
            actual[p.get("pillar")] = actual.get(p.get("pillar"), 0) + 1
        deviation = sum(
            abs(actual.get(p.get("name"), 0) / len(live) * 100
                - _num(p.get("share_pct"))) for p in pillars) / len(pillars)
        calendar += 4 if deviation <= 12 else 2 if deviation <= 22 else 0
        if all(p.get("pillar") in pillar_names for p in live):
            calendar += 0  # consistency already rewarded via deviation
    if len({p.get("media_type") for p in live}) >= 3:
        calendar += 2
    elif len({p.get("media_type") for p in live}) == 2:
        calendar += 1

    caption_score = 0
    if posts:
        qualities = [caption_quality(p.get("caption", "")) for p in posts]
        tags = [hashtag_assessment(p.get("hashtags"),
                                   p.get("caption", "")) for p in posts]
        caption_score += round(10 * sum(q["score"] for q in qualities)
                               / len(qualities) / 100)
        hooked = sum(1 for p, q in zip(posts, qualities)
                     if q["hook_first_line"]
                     and (p.get("media_type") != "reel"
                          or 0 < _num(p.get("hook_seconds")) <= 3))
        caption_score += round(5 * hooked / len(posts))
        caption_score += round(5 * sum(t["score"] for t in tags)
                               / len(tags) / 100)

    scheduling = 0
    if live:
        factors = [best_time_factor((p.get("platforms") or ["ig"])[0],
                                    p.get("scheduled_hour", 12))
                   for p in live]
        scheduling += round(8 * _clamp(
            (sum(factors) / len(factors) - 0.65) / 0.60, 0, 1))
        days = {p.get("scheduled_day") for p in live}
        scheduling += round(4 * min(1, len(days) / 7))
        ready = [p for p in live if p.get("approved")
                 or not ws.get("team_mode")]
        scheduling += round(3 * len(ready) / len(live))

    negatives = [i for i in INBOX if i["sentiment"] == "negative"]
    non_spam = [i for i in INBOX if not i["spam"]]
    spam_items = [i for i in INBOX if i["spam"]]
    replied = set(actions["replied_ids"])
    hidden = set(actions["hidden_spam_ids"])
    assigned = set(actions["assigned_ids"])
    inbox_score = (
        round(6 * sum(1 for i in negatives if i["id"] in replied)
              / len(negatives))
        + round(4 * sum(1 for i in spam_items if i["id"] in hidden)
                / len(spam_items))
        + round(3 * sum(1 for i in non_spam if i["id"] in replied)
                / len(non_spam))
        + (2 if assigned else 0))

    analytics = 0
    if report.get("best_platform") == summary["best_platform"]:
        analytics += 5
    if report.get("worst_pillar") == summary["worst_pillar"]:
        analytics += 5
    rate = report.get("engagement_rate_pct")
    if rate is not None and abs(_num(rate, -99)
                                - summary["engagement_rate_pct"]) <= 0.5:
        analytics += 5
    recommendation = (report.get("recommendation") or "").strip()
    if len(recommendation) >= 60:
        analytics += 3
        if any(w in recommendation.lower() for w in
               ("reel", "education", "pillar", "hashtag", "schedule",
                "inbox", "competitor")):
            analytics += 2

    parts = {"accounts": min(10, accounts_score),
             "pillars_calendar": min(20, calendar),
             "caption_hook": min(20, caption_score),
             "scheduling": min(15, scheduling),
             "inbox_community": min(15, inbox_score),
             "analytics_report": min(20, analytics)}
    return {"parts": parts, "total": sum(parts.values()),
            "max": {"accounts": 10, "pillars_calendar": 20,
                    "caption_hook": 20, "scheduling": 15,
                    "inbox_community": 15, "analytics_report": 20}}


def simulate(ws):
    ws = ws if isinstance(ws, dict) else {}
    posts = _posts(ws)
    live = [p for p in posts
            if p.get("status") in ("scheduled", "published")]
    results = [simulate_post(p, ws) for p in live]
    previews = [simulate_post(p, ws) for p in posts
                if p.get("status") not in ("scheduled", "published")]
    reach = sum(r["reach"] for r in results)
    engagement = sum(r["engagement"] for r in results)
    actions = _inbox_actions(ws)
    crit = critical_failures(ws)
    rub = rubric(ws)
    feedback = []
    for p in posts:
        for issue in caption_quality(p.get("caption", ""))["issues"][:1]:
            feedback.append(f"{p.get('id')}: {issue}")
        for issue in hashtag_assessment(
                p.get("hashtags"), p.get("caption", ""))["issues"][:1]:
            feedback.append(f"{p.get('id')}: {issue}")
    if not live:
        feedback.append("Nothing scheduled/published yet — drafts do not "
                        "reach anyone. Schedule approved posts.")
    accounts = _accounts(ws)
    disconnected = [PLATFORMS[k]["label"] for k in PLATFORM_KEYS
                    if not (accounts.get(k) or {}).get("connected")]
    if disconnected:
        feedback.append("Not connected: " + ", ".join(disconnected)
                        + " — audience there is unreachable.")
    return {
        "label": LABEL, "lab": LAB_NAME, "brand": BRAND, "simulated": True,
        "post_results": results, "draft_previews": previews,
        "totals": {
            "posts_published": len(results), "reach": reach,
            "engagement": engagement,
            "engagement_rate_pct": _r2(engagement / reach * 100)
            if reach else 0,
            "clicks": sum(r["clicks"] for r in results),
            "follower_growth": sum(r["follower_growth"] for r in results),
            "estimated_orders": sum(r["estimated_orders"] for r in results),
            "revenue_inr": sum(r["revenue_inr"] for r in results),
        },
        "inbox_summary": {
            "total": len(INBOX),
            "negative_unreplied": sum(
                1 for i in INBOX if i["sentiment"] == "negative"
                and i["id"] not in set(actions["replied_ids"])),
            "spam_unhidden": sum(
                1 for i in INBOX if i["spam"]
                and i["id"] not in set(actions["hidden_spam_ids"])),
            "replied": len(actions["replied_ids"]),
            "hidden_spam": len(actions["hidden_spam_ids"]),
            "assigned": len(actions["assigned_ids"]),
        },
        "rubric": rub, "score": rub["total"], "critical_failures": crit,
        "mastery": rub["total"] >= 70 and not crit,
        "feedback": feedback[:12], "benchmarks": BENCHMARKS,
    }


SCENARIO = {
    "label": LABEL, "lab": LAB_NAME, "brand": BRAND, "simulated": True,
    "aov_inr": AOV_INR,
    "platforms": [{"key": k, "label": v["label"],
                   "followers": v["followers"],
                   "best_hours": v["best_hours"]}
                  for k, v in PLATFORMS.items()],
    "accounts": _accounts_seed(),
    "pillars": PILLARS,
    "posts": DATASET_POSTS,
    "daily_series": DAILY_SERIES,
    "inbox": INBOX,
    "listening": LISTENING,
    "competitors": COMPETITORS,
    "demographics": DEMOGRAPHICS,
    "analytics_summary": dataset_summary(),
    "benchmarks": BENCHMARKS,
    "media_types": MEDIA_TYPES,
    "guided_workspace": guided_workspace(),
    "independent_workspace": empty_workspace("independent"),
}


# ------------------------------------------------------------------ views
def _sociallab_payload(request):
    ws = request.data.get("workspace")
    if not isinstance(ws, dict):
        inputs = request.data.get("inputs") or {}
        ws = inputs.get("workspace") if isinstance(inputs, dict) else None
    return ws if isinstance(ws, dict) else {}


def _digest(payload):
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True, default=str).encode()).hexdigest()


def _sociallab_progress(user):
    from .sociallab_tasks import TASK_BY_ID
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="sociallab-task-").order_by(
            "created_at")
    for run in runs:
        try:
            task_id = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        report = run.result or {}
        entry = progress.setdefault(task_id, {
            "task_id": task_id, "attempts": 0, "best_score": 0,
            "passed": False, "xp": 0, "xp_earned": 0})
        entry["attempts"] += 1
        entry["best_score"] = max(entry["best_score"],
                                  report.get("score") or 0)
        if report.get("passed"):
            entry["passed"] = True
            entry["xp"] = TASK_BY_ID[task_id]["xp"] \
                if task_id in TASK_BY_ID else 0
            entry["xp_earned"] = entry["xp"]
    return progress


class SocialLabScenarioView(APIView):
    """SocialLab scenario: seeded accounts, posts, inbox, competitors."""
    def get(self, request):
        return Response(SCENARIO)


class SocialLabSimulateView(APIView):
    """Simulate scheduled/published posts + rubric; run persisted."""
    def post(self, request):
        ws = _sociallab_payload(request)
        attempt = (request.data.get("idempotency_key")
                   or request.data.get("attempt_id") or _digest(ws))
        key = f"{ENGINE_VERSION}:{request.user.id}:{attempt}"
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=key,
            defaults={"user": request.user, "scenario": "sociallab-simulate",
                      "inputs": {"workspace": ws},
                      "result": simulate(ws)})
        return Response({**run.result, "duplicate": not created})


class SocialLabTasksView(APIView):
    """10 sequential SocialLab missions + this student's progress."""
    def get(self, request):
        from .sociallab_tasks import public_tasks
        return Response(public_tasks(_sociallab_progress(request.user)))


class SocialLabTaskGradeView(APIView):
    """Grade one SocialLab task attempt; sequential unlock server-side."""
    def post(self, request):
        from .sociallab_tasks import TASK_BY_ID, grade_task
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _sociallab_progress(request.user).get(
                task_id - 1, {}).get("passed"):
            return Response(
                {"detail": f"Task {task_id} is locked. "
                           f"Pass task {task_id - 1} first."}, status=403)
        ws = _sociallab_payload(request)
        report = grade_task(task_id, ws)
        attempt = (request.data.get("attempt_id")
                   or request.data.get("idempotency_key") or _digest(ws))
        SimulationRun.objects.get_or_create(
            idempotency_key=f"sociallab-task:{request.user.id}:"
                            f"{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"sociallab-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
SOCIALLAB_URLPATTERNS = [
    path("sociallab/scenario/", SocialLabScenarioView.as_view()),
    path("sociallab/simulate/", SocialLabSimulateView.as_view()),
    path("sociallab/tasks/", SocialLabTasksView.as_view()),
    path("sociallab/tasks/grade/", SocialLabTaskGradeView.as_view()),
]
