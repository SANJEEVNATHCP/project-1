"""SocialLab student missions (10 sequential social media jobs, 870 XP).

Definitions are plain serialisable data for the assignments inbox / brief /
live checklist; grading stays on the backend — deterministic criteria
checked from the submitted workspace plus engine simulation and the seeded
30-day dataset (report/competitor tasks grade against that ground truth).
A correct guided solution passes every task; hashtag spam, unapproved
team publishing, copy-paste captions, ignored negative comments and
copyrighted media are critical failures. Simulated educational data only;
fictional clothing brand; platform names are plain text labels.
"""
import copy

from .sociallab import (DATASET_POSTS, INBOX, LABEL, PLATFORM_KEYS,
                        best_time_factor, caption_quality,
                        critical_failures, dataset_summary,
                        empty_workspace, guided_workspace,
                        hashtag_assessment, simulate, simulate_post,
                        strongest_competitor)

XP_SEQUENCE = [50, 60, 70, 70, 90, 90, 100, 90, 100, 150]  # total 870
PASS_SCORE = 70
CAPSTONE_PASS_SCORE = 85

# Critical failures block the tasks they belong to (and the capstone);
# e.g. an ignored negative comment must not block the accounts audit.
_TASK_CRITICAL_KEYS = {
    1: set(),
    2: {"unapproved_publish", "same_caption_all_platforms",
        "copyrighted_media"},
    3: {"hashtag_spam", "copyrighted_media"},
    4: {"unapproved_publish", "copyrighted_media"},
    5: {"negative_ignored_24h"},
    6: set(),
    7: {"hashtag_spam", "copyrighted_media"},
    8: {"hashtag_spam"},
    9: set(),
    10: {"unapproved_publish", "hashtag_spam",
         "same_caption_all_platforms", "negative_ignored_24h",
         "copyrighted_media"},
}


def _c(key, label, target, section, hint, weight, critical=False):
    return {"key": key, "label": label, "target": target,
            "section": section, "hint": hint, "weight": weight,
            "critical": critical}


def _starter(task_id):
    """Guided starter per task — each one fails its own task."""
    ws = guided_workspace()
    if task_id == 1:
        return ws  # LinkedIn/X disconnected, Facebook profile incomplete
    if task_id == 2:
        ws["pillars"] = [{"name": "Product", "share_pct": 50},
                         {"name": "Offers", "share_pct": 20}]
        return ws  # shares sum to 70, only 4 drafts, nothing scheduled
    if task_id == 3:
        ws["posts"] = [dict(ws["posts"][0], caption="New collection "
                            "available now.", hashtags=["kurti", "sale"])]
        return ws
    if task_id == 4:
        post = dict(ws["posts"][0], status="scheduled", approved=True,
                    scheduled_hour=3, hook_seconds=9)
        ws["posts"] = [post]
        return ws
    if task_id == 5:
        ws["inbox_actions"] = {"replied_ids": [], "hidden_spam_ids": [],
                               "assigned_ids": []}
        return ws
    if task_id == 6:
        return ws  # report blank — competitor not analysed yet
    if task_id == 7:
        weak = dict(ws["posts"][0], id="post-rescue", media_type="text",
                    platforms=["x"], pillar="Offers", scheduled_hour=3,
                    hook_seconds=0, status="scheduled", approved=True,
                    caption="Sale on kurtis. Buy now.",
                    hashtags=["sale"])
        ws["posts"] = [weak]
        ws["rescue"]["revised_post_id"] = "post-rescue"
        return ws
    if task_id == 8:
        spammy = ["kurti", "sale", "fashion", "style", "ootd", "india",
                  "ethnic", "dress", "shopping", "online", "trending",
                  "viral", "explore", "followforfollow", "likeforlike",
                  "instafashion", "womenswear", "clothing", "boutique",
                  "offer", "discount", "newarrival", "musthave",
                  "lookbook", "dailywear"]
        for post in ws["posts"]:
            post["hashtags"] = list(spammy)
        return ws
    if task_id == 9:
        ws["report"].update({"best_platform": "x",
                             "worst_pillar": "Education",
                             "engagement_rate_pct": 12.0,
                             "total_reach_30d": 50000,
                             "follower_growth_30d": 200,
                             "recommendation": "Post more."})
        return ws
    if task_id == 10:
        return empty_workspace("independent")
    return ws


TASKS = [
    {"id": 1, "xp": 50, "title": "Connect and audit the accounts",
     "client": "Kavya (brand owner)",
     "brief": "Audit Kavya Clothing's social accounts: connect at least "
              "4 of the 5 platforms, set handles, add a bio link and "
              "complete every profile. An incomplete profile leaks trust "
              "and clicks.",
     "section": "accounts", "starter": _starter(1),
     "criteria": [
         _c("connected_4", "At least 4 accounts connected", "≥4/5",
            "accounts", "Instagram, Facebook, LinkedIn, YouTube, X.", 30,
            True),
         _c("handles", "Handles set on connected accounts", "All set",
            "accounts", "Same brand handle everywhere it is available.",
            20),
         _c("bio_links", "Bio link on at least 4 accounts", "≥4",
            "accounts", "Bio link = the shop door. No link, no clicks.",
            25),
         _c("profiles_complete", "At least 4 profiles complete", "≥4",
            "accounts", "Photo, bio, category, contact info.", 25)]},
    {"id": 2, "xp": 60, "title": "Pillars and a one-week calendar",
     "client": "Kavya (brand owner)",
     "brief": "Set content pillars whose shares add to 100%, then fill "
              "week 1 of the calendar with at least 8 approved/scheduled "
              "posts across at least 3 pillars and 2 media types. "
              "Team mode: nothing schedules without approval.",
     "section": "calendar", "starter": _starter(2),
     "criteria": [
         _c("pillars_100", "≥3 pillars, shares sum to 100%",
            "≥3 pillars, 100%", "pillars",
            "Product 35 / Education 30 / Community 20 / Offers 15.", 25),
         _c("week_8_posts", "≥8 approved/scheduled posts in week 1",
            "≥8 posts, days 1–7", "calendar",
            "Drafts do not count — approve and schedule them.", 35, True),
         _c("pillar_variety", "Week covers ≥3 pillars", "≥3 pillars",
            "calendar", "All-product feeds feel like a catalogue.", 20),
         _c("media_variety", "Week uses ≥2 media types", "≥2 types",
            "calendar", "Mix reels, carousels and images.", 20)]},
    {"id": 3, "xp": 70, "title": "Write a hook caption",
     "client": "Kavya (brand owner)",
     "brief": "Write one caption that stops the scroll: hook in the "
              "first line, a question or number, a clear call to action, "
              "and 3–10 relevant hashtags including the branded tag.",
     "section": "composer", "starter": _starter(3),
     "criteria": [
         _c("caption_75", "Best caption quality ≥75/100", "≥75/100",
            "composer", "Hook + question/number + CTA + right length.",
            35),
         _c("hook_question_cta", "Hook first line + question/number + CTA",
            "All three", "composer",
            "First line earns the tap; CTA earns the action.", 35, True),
         _c("hashtags_healthy", "3–10 hashtags on that post", "3–10 tags",
            "composer", "Relevant beats many.", 15),
         _c("branded_tag", "Branded hashtag used", "#KavyaClothing",
            "composer", "Branded + local + niche tags.", 15)]},
    {"id": 4, "xp": 70, "title": "Schedule a reel at the best time",
     "client": "Kavya (brand owner)",
     "brief": "Schedule a reel when the audience is actually online: "
              "hook in the first 3 seconds, posted at a best hour for "
              "its platform, approved by the team. Prove it with "
              "simulated reach.",
     "section": "calendar", "starter": _starter(4),
     "criteria": [
         _c("reel_scheduled", "A reel is scheduled/published",
            "≥1 reel live", "calendar", "Reels are the reach format.",
            25),
         _c("best_time", "Posted at a best hour for its platform",
            "Best-time factor 1.25", "calendar",
            "Check the active-hours heatmap (evenings win).", 35, True),
         _c("hook_3s", "Hook within 3 seconds", "≤3s", "composer",
            "Slow intro = scrolled past.", 20),
         _c("reel_reach", "Simulated reel reach ≥8,000", "≥8,000",
            "reports", "Best time + hook + caption quality stack up.",
            20)]},
    {"id": 5, "xp": 90, "title": "Clear the inbox to SLA",
     "client": "Kavya (brand owner)",
     "brief": "The inbox has angry customers waiting over 24 hours and "
              "spam mixed in. Reply to every negative comment, hide "
              "the spam, answer most genuine messages and assign "
              "owners. Speed is reputation.",
     "section": "inbox", "starter": _starter(5),
     "criteria": [
         _c("negative_24h", "No negative comment ignored over 24h",
            "All replied", "inbox",
            "Oldest angry customer first.", 35, True),
         _c("negative_all", "Every negative comment replied", "100%",
            "inbox", "Acknowledge, apologise, move to DM, fix it.", 20),
         _c("spam_hidden", "At least 75% of spam hidden", "≥75%",
            "inbox", "Hide spam, never engage with it.", 20),
         _c("coverage", "At least 70% of genuine messages replied",
            "≥70%", "inbox", "Questions unanswered = sales lost.", 15),
         _c("assigned", "At least 2 items assigned to an owner", "≥2",
            "inbox", "Assigned = someone is accountable.", 10)]},
    {"id": 6, "xp": 90, "title": "Competitor analysis",
     "client": "Kavya (brand owner)",
     "brief": "Study the 3 fictional competitors. Identify the "
              "strongest by engagement rate (not follower count), "
              "their best pillar and posting cadence, and write what "
              "Kavya should copy or counter.",
     "section": "listening", "starter": _starter(6),
     "criteria": [
         _c("competitor_name", "Strongest competitor identified",
            "Highest engagement rate", "report",
            "Biggest audience is not the strongest performer.", 35, True),
         _c("competitor_pillar", "Their best pillar correct", "Matches "
            "data", "report", "What content earns their engagement?", 25),
         _c("competitor_cadence", "Their posts/week correct (±1)",
            "±1 post/week", "report", "Cadence is part of the strategy.",
            20),
         _c("competitor_recommendation",
            "Recommendation references the competitor insight",
            "≥60 chars, specific", "report",
            "Name the pillar/format Kavya should adopt or counter.", 20)]},
    {"id": 7, "xp": 100, "title": "Rescue a low-engagement post",
     "client": "Kavya (brand owner)",
     "brief": "One historical post flopped. Rebuild it properly — "
              "stronger media, hook caption, healthy hashtags, best "
              "time — and beat the original's engagement in simulation. "
              "Set rescue.revised_post_id to your rebuilt post.",
     "section": "composer", "starter": _starter(7),
     "criteria": [
         _c("beats_baseline", "Revised post beats baseline engagement",
            "More engagement", "reports",
            "Same product, better packaging.", 30, True),
         _c("rate_doubled", "Engagement rate at least doubles baseline",
            "≥2× baseline rate", "reports",
            "Rate proves quality, not just bigger reach.", 25),
         _c("rescue_caption", "Revised caption quality ≥75", "≥75/100",
            "composer", "Hook, question/number, CTA.", 20),
         _c("rescue_format_time", "Reel/carousel at a best hour",
            "Strong format + time", "calendar",
            "Text at 3am is how the original flopped.", 25)]},
    {"id": 8, "xp": 90, "title": "Hashtag strategy",
     "client": "Kavya (brand owner)",
     "brief": "Fix the hashtag mess across your posts: 3–10 relevant "
              "tags per post, branded + local/niche tags included, "
              "zero spam tags. Over 30 tags is a critical failure.",
     "section": "composer", "starter": _starter(8),
     "criteria": [
         _c("hashtag_avg", "Average hashtag score ≥70", "≥70/100",
            "composer", "Branded + local + niche, right count.", 30),
         _c("hashtag_count", "≥80% of posts use 3–10 hashtags",
            "≥80% of posts", "composer", "Cut the tag wall.", 25, True),
         _c("branded_local", "Branded + local/niche on ≥50% of posts",
            "≥50% of posts", "composer",
            "#KavyaClothing + #Coimbatore / #CottonKurti.", 25),
         _c("no_spam_tags", "No spam hashtags anywhere", "0 spam tags",
            "composer", "#followforfollow poisons reach.", 20)]},
    {"id": 9, "xp": 100, "title": "Monthly report insights",
     "client": "Kavya (brand owner)",
     "brief": "Report the seeded 30 days honestly: best platform and "
              "worst pillar by engagement rate, overall engagement "
              "rate, total reach, follower growth, and one specific "
              "recommendation. Numbers must match the data.",
     "section": "analytics", "starter": _starter(9),
     "criteria": [
         _c("report_best_platform", "Best platform correct",
            "Matches data", "report",
            "By engagement rate, from the analytics summary.", 20, True),
         _c("report_worst_pillar", "Worst pillar correct", "Matches data",
            "report", "Which pillar underperforms?", 20),
         _c("report_rate", "Engagement rate within ±0.5 points",
            "±0.5 pts", "report", "Total engagement / total post reach.",
            25),
         _c("report_reach", "Total 30-day reach within ±10%", "±10%",
            "report", "From the daily series.", 15),
         _c("report_growth", "Follower growth within ±20%", "±20%",
            "report", "End followers minus start followers.", 10),
         _c("report_recommendation", "Specific recommendation written",
            "≥60 chars", "report", "Tie it to a pillar/format/platform.",
            10)]},
    {"id": 10, "xp": 150, "title": "30-day social plan capstone",
     "client": "Kavya (brand owner)",
     "brief": "Independent, from scratch: accounts connected, pillars "
              "and a 12+ post calendar, hook captions, best-time "
              "scheduling, inbox cleared, honest report and a 30-day "
              "plan (cadence, platforms, inbox SLA, approval workflow). "
              "Rubric ≥85, zero critical failures.",
     "section": "plan", "starter": _starter(10),
     "criteria": [
         _c("rubric_85", "Rubric score ≥85/100", "≥85", "reports",
            "Every rubric area must be strong.", 30, True),
         _c("no_critical", "Zero critical failures", "0 critical",
            "reports", "Approval, hashtags, adaptation, inbox, media "
            "rights.", 20, True),
         _c("plan_complete", "30-day plan: ≥4 posts/week, ≥3 platforms, "
            "SLA ≤24h, approval workflow", "Plan complete", "plan",
            "A plan the team can actually run.", 20),
         _c("calendar_12", "At least 12 approved/scheduled posts",
            "≥12 posts", "calendar", "A month of content, not a week.",
            15),
         _c("independent_report", "Independent mode + report best/worst "
            "correct", "Independent + correct", "report",
            "No starter help, numbers still honest.", 15)]},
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
    return {"lab": "SocialLab Simulator", "label": LABEL, "tasks": tasks,
            "total_xp": sum(t["xp"] for t in TASKS),
            "xp_earned": sum(t["xp_earned"] for t in tasks),
            "passed_count": sum(1 for t in tasks if t["passed"]),
            "progress": [progress[k] for k in sorted(progress)]}


def _num(value, default=None):
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _checks(ws):
    """key -> (met, achieved, feedback). Deterministic."""
    ws = ws if isinstance(ws, dict) else {}
    accounts = ws.get("accounts") or {}
    posts = [p for p in (ws.get("posts") or []) if isinstance(p, dict)]
    pillars = [p for p in (ws.get("pillars") or []) if isinstance(p, dict)]
    actions = ws.get("inbox_actions") or {}
    replied = set(actions.get("replied_ids") or [])
    hidden = set(actions.get("hidden_spam_ids") or [])
    assigned = set(actions.get("assigned_ids") or [])
    report = ws.get("report") or {}
    plan = ws.get("plan_30d") or {}
    summary = dataset_summary()
    rival = strongest_competitor()
    sim = simulate(ws)

    connected = [k for k in PLATFORM_KEYS
                 if (accounts.get(k) or {}).get("connected")]
    live = [p for p in posts
            if p.get("status") in ("approved", "scheduled", "published")]
    week = [p for p in live if 1 <= (_num(p.get("scheduled_day"), 99))
            <= 7]
    qualities = [(caption_quality(p.get("caption", "")), p) for p in posts]
    best_q, best_post = max(qualities, key=lambda t: t[0]["score"],
                            default=({"score": 0, "hook_first_line": False,
                                      "has_question": False,
                                      "has_number": False,
                                      "has_cta": False}, {}))
    best_tags = hashtag_assessment(best_post.get("hashtags"),
                                   best_post.get("caption", ""))
    reels = [p for p in posts if p.get("media_type") == "reel"
             and p.get("status") in ("scheduled", "published")]
    reel_results = [(simulate_post(p, ws), p) for p in reels]
    best_reel, best_reel_post = max(
        reel_results, key=lambda t: t[0]["reach"],
        default=({"reach": 0}, {}))
    reel_platform = (best_reel_post.get("platforms") or ["ig"])[0]
    reel_factor = best_time_factor(
        reel_platform, best_reel_post.get("scheduled_hour", 12)) \
        if reels else 0

    negatives = [i for i in INBOX if i["sentiment"] == "negative"]
    old_negatives = [i for i in negatives if i["age_hours"] > 24]
    spam_items = [i for i in INBOX if i["spam"]]
    genuine = [i for i in INBOX if not i["spam"]]

    rescue = ws.get("rescue") or {}
    baseline = next((p for p in DATASET_POSTS
                     if p["id"] == rescue.get("baseline_post_id")),
                    summary["weakest_post"])
    revised = next((p for p in posts
                    if p.get("id") == rescue.get("revised_post_id")), None)
    if revised is None and posts:
        revised = max(posts, key=lambda p: simulate_post(p, ws)
                      ["engagement"])
    revised_result = simulate_post(revised, ws) if revised else {
        "engagement": 0, "engagement_rate_pct": 0}
    revised_q = caption_quality((revised or {}).get("caption", ""))
    revised_platform = ((revised or {}).get("platforms") or ["ig"])[0]

    tag_reports = [hashtag_assessment(p.get("hashtags"),
                                      p.get("caption", ""))
                   for p in posts]
    recommendation = (report.get("recommendation") or "").strip()
    rival_name = (report.get("competitor_name") or "").strip().lower()
    rival_short = rival["name"].split(" ")[0].lower()

    def close(value, target, tolerance):
        number = _num(value)
        return number is not None and abs(number - target) <= tolerance

    return {
        # T1
        "connected_4": (len(connected) >= 4, f"{len(connected)}/5 connected",
                        "Connect at least 4 accounts."),
        "handles": (bool(connected) and all(
            (accounts.get(k) or {}).get("handle") for k in connected),
            f"{sum(1 for k in connected if (accounts.get(k) or {}).get('handle'))}"
            f"/{len(connected)} handles", "Set a handle on every "
            "connected account."),
        "bio_links": (sum(1 for k in PLATFORM_KEYS
                          if (accounts.get(k) or {}).get("bio_link")) >= 4,
                      f"{sum(1 for k in PLATFORM_KEYS if (accounts.get(k) or {}).get('bio_link'))}"
                      "/5 bio links", "Add a shop bio link to 4+ accounts."),
        "profiles_complete": (
            sum(1 for k in PLATFORM_KEYS
                if (accounts.get(k) or {}).get("profile_complete")) >= 4,
            f"{sum(1 for k in PLATFORM_KEYS if (accounts.get(k) or {}).get('profile_complete'))}"
            "/5 complete", "Complete 4+ profiles (photo, bio, category)."),
        # T2
        "pillars_100": (len(pillars) >= 3 and abs(
            sum(_num(p.get("share_pct"), 0) for p in pillars) - 100) <= 5,
            f"{len(pillars)} pillars, "
            f"{sum(_num(p.get('share_pct'), 0) for p in pillars):g}% total",
            "At least 3 pillars summing to 100%."),
        "week_8_posts": (len(week) >= 8, f"{len(week)} posts in week 1",
                         "Approve/schedule 8+ posts on days 1–7."),
        "pillar_variety": (len({p.get("pillar") for p in week}) >= 3,
                           f"{len({p.get('pillar') for p in week})} pillars",
                           "Cover at least 3 pillars in week 1."),
        "media_variety": (len({p.get("media_type") for p in week}) >= 2,
                          f"{len({p.get('media_type') for p in week})} media types",
                          "Mix at least 2 media types."),
        # T3
        "caption_75": (best_q["score"] >= 75, f"{best_q['score']}/100",
                       "Improve the caption: "
                       + ("; ".join(best_q.get("issues") or [])
                          or "hook/CTA")),
        "hook_question_cta": (best_q["hook_first_line"]
                              and (best_q["has_question"]
                                   or best_q["has_number"])
                              and best_q["has_cta"],
                              f"hook={best_q['hook_first_line']}, "
                              f"question={best_q['has_question']}, "
                              f"number={best_q['has_number']}, "
                              f"CTA={best_q['has_cta']}",
                              "Hook first line + question/number + CTA."),
        "hashtags_healthy": (3 <= best_tags["count"] <= 10,
                             f"{best_tags['count']} hashtags",
                             "Use 3–10 hashtags."),
        "branded_tag": (best_tags["branded"],
                        "#KavyaClothing present" if best_tags["branded"]
                        else "missing", "Add #KavyaClothing."),
        # T4
        "reel_scheduled": (bool(reels), f"{len(reels)} reel(s) live",
                           "Schedule a reel."),
        "best_time": (reel_factor >= 1.25, f"factor {reel_factor}",
                      "Move the reel to a best hour for its platform."),
        "hook_3s": (bool(reels) and 0 < _num(
            best_reel_post.get("hook_seconds"), 99) <= 3,
            f"{best_reel_post.get('hook_seconds')}s hook",
            "Hook within the first 3 seconds."),
        "reel_reach": (best_reel["reach"] >= 8000,
                       f"{best_reel['reach']:,} reach",
                       "Best time + hook + strong caption lift reach."),
        # T5
        "negative_24h": (all(i["id"] in replied for i in old_negatives),
                         f"{sum(1 for i in old_negatives if i['id'] in replied)}"
                         f"/{len(old_negatives)} old negatives replied",
                         "Reply to every negative older than 24h."),
        "negative_all": (all(i["id"] in replied for i in negatives),
                         f"{sum(1 for i in negatives if i['id'] in replied)}"
                         f"/{len(negatives)} negatives replied",
                         "Reply to every negative comment."),
        "spam_hidden": (bool(spam_items) and sum(
            1 for i in spam_items if i["id"] in hidden)
            / len(spam_items) >= 0.75,
            f"{sum(1 for i in spam_items if i['id'] in hidden)}"
            f"/{len(spam_items)} spam hidden", "Hide at least 75% of spam."),
        "coverage": (sum(1 for i in genuine if i["id"] in replied)
                     / len(genuine) >= 0.70,
                     f"{sum(1 for i in genuine if i['id'] in replied)}"
                     f"/{len(genuine)} genuine replied",
                     "Reply to at least 70% of genuine messages."),
        "assigned": (len(assigned) >= 2, f"{len(assigned)} assigned",
                     "Assign at least 2 inbox items to an owner."),
        # T6
        "competitor_name": (rival_short in rival_name,
                            report.get("competitor_name") or "empty",
                            "Strongest = highest engagement rate, not "
                            "most followers."),
        "competitor_pillar": (
            (report.get("competitor_best_pillar") or "").strip().lower()
            == rival["best_pillar"].lower(),
            report.get("competitor_best_pillar") or "empty",
            "Check which pillar earns their engagement."),
        "competitor_cadence": (close(
            report.get("competitor_posts_per_week"),
            rival["posts_per_week"], 1),
            f"{report.get('competitor_posts_per_week')} posts/week",
            "Report their posting cadence (±1)."),
        "competitor_recommendation": (
            len(recommendation) >= 60 and any(
                w in recommendation.lower() for w in
                (rival_short, "education", "reel", "pillar")),
            f"{len(recommendation)} chars",
            "Write a specific recommendation from the competitor insight."),
        # T7
        "beats_baseline": (revised_result["engagement"]
                           > baseline["engagement"],
                           f"{revised_result['engagement']} vs baseline "
                           f"{baseline['engagement']} engagement",
                           "Rebuilt post must beat the flopped original."),
        "rate_doubled": (revised_result["engagement_rate_pct"]
                         >= 2 * baseline["engagement_rate_pct"],
                         f"{revised_result['engagement_rate_pct']}% vs "
                         f"baseline {baseline['engagement_rate_pct']}%",
                         "Double the baseline engagement rate."),
        "rescue_caption": (revised_q["score"] >= 75,
                           f"{revised_q['score']}/100",
                           "Rewrite with hook + question/number + CTA."),
        "rescue_format_time": (
            (revised or {}).get("media_type") in ("reel", "carousel")
            and best_time_factor(revised_platform,
                                 (revised or {}).get("scheduled_hour", 12))
            >= 1.25,
            f"{(revised or {}).get('media_type')} at "
            f"{(revised or {}).get('scheduled_hour')}:00",
            "Use a reel/carousel at a best hour."),
        # T8
        "hashtag_avg": (bool(tag_reports) and sum(
            t["score"] for t in tag_reports) / len(tag_reports) >= 70,
            f"avg {round(sum(t['score'] for t in tag_reports) / len(tag_reports)) if tag_reports else 0}/100",
            "Branded + local/niche tags, 3–10 per post."),
        "hashtag_count": (bool(tag_reports) and sum(
            1 for t in tag_reports if 3 <= t["count"] <= 10)
            / len(tag_reports) >= 0.80,
            f"{sum(1 for t in tag_reports if 3 <= t['count'] <= 10)}"
            f"/{len(tag_reports)} posts in 3–10",
            "Cut every post to 3–10 hashtags."),
        "branded_local": (bool(tag_reports) and sum(
            1 for t in tag_reports if t["branded"] and t["local_niche"])
            / len(tag_reports) >= 0.50,
            f"{sum(1 for t in tag_reports if t['branded'] and t['local_niche'])}"
            f"/{len(tag_reports)} posts branded+local",
            "Add #KavyaClothing + a local/niche tag."),
        "no_spam_tags": (bool(tag_reports)
                         and not any(t["spam_tags"] for t in tag_reports),
                         "clean" if not any(t["spam_tags"]
                                            for t in tag_reports)
                         else "spam tags present",
                         "Remove #followforfollow-style tags."),
        # T9
        "report_best_platform": (
            report.get("best_platform") == summary["best_platform"],
            report.get("best_platform") or "empty",
            "Best platform by engagement rate — check analytics."),
        "report_worst_pillar": (
            report.get("worst_pillar") == summary["worst_pillar"],
            report.get("worst_pillar") or "empty",
            "Worst pillar by engagement rate — check analytics."),
        "report_rate": (close(report.get("engagement_rate_pct"),
                              summary["engagement_rate_pct"], 0.5),
                        f"{report.get('engagement_rate_pct')}%",
                        "Overall engagement rate within ±0.5 points."),
        "report_reach": (close(report.get("total_reach_30d"),
                               summary["total_reach_30d"],
                               summary["total_reach_30d"] * 0.10),
                         f"{report.get('total_reach_30d')}",
                         "Total 30-day reach within ±10%."),
        "report_growth": (close(report.get("follower_growth_30d"),
                                summary["follower_growth_30d"],
                                summary["follower_growth_30d"] * 0.20),
                          f"{report.get('follower_growth_30d')}",
                          "Follower growth within ±20%."),
        "report_recommendation": (len(recommendation) >= 60,
                                  f"{len(recommendation)} chars",
                                  "Write a specific recommendation."),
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
        "plan_complete": ((_num(plan.get("posts_per_week"), 0) >= 4)
                          and len(plan.get("platforms") or []) >= 3
                          and (_num(plan.get("inbox_sla_hours"), 99) <= 24)
                          and bool(plan.get("approval_workflow")),
                          f"{plan.get('posts_per_week')}/week, "
                          f"{len(plan.get('platforms') or [])} platforms, "
                          f"SLA {plan.get('inbox_sla_hours')}h, approval "
                          f"{bool(plan.get('approval_workflow'))}",
                          "Plan needs cadence, platforms, SLA, approval."),
        "calendar_12": (len(live) >= 12, f"{len(live)} live posts",
                        "Approve/schedule at least 12 posts."),
        "independent_report": (
            ws.get("mode") == "independent"
            and report.get("best_platform") == summary["best_platform"]
            and report.get("worst_pillar") == summary["worst_pillar"],
            f"mode={ws.get('mode')}, best={report.get('best_platform')}, "
            f"worst={report.get('worst_pillar')}",
            "Independent mode with an honest report."),
    }


def grade_task(task_id, ws):
    task = TASK_BY_ID[int(task_id)]
    checks = _checks(ws or {})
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
    blocking = [c for c in crit_failures
                if c["key"] in _TASK_CRITICAL_KEYS[task["id"]]]
    threshold = CAPSTONE_PASS_SCORE if task["id"] == 10 else PASS_SCORE
    critical_ok = all(r["met"] for r, c in zip(results, task["criteria"])
                      if c["critical"])
    passed = score >= threshold and critical_ok and not blocking
    sim = simulate(ws or {})
    return {
        "task_id": task["id"], "title": task["title"], "score": score,
        "passed": passed, "pass_threshold": threshold,
        "criteria": results, "criteria_results": results,
        "critical_failures": crit_failures,
        "blocking_critical_failures": blocking,
        "rubric": sim["rubric"], "totals": sim["totals"],
        "xp": task["xp"] if passed else 0,
        "xp_earned": task["xp"] if passed else 0,
        "xp_awarded": task["xp"] if passed else 0,
        "xp_available": task["xp"],
        "feedback": (f"Task passed — +{task['xp']} XP. "
                     + ("Capstone meets the 85/100 standard."
                        if task["id"] == 10 else "Next task is unlocked.")
                     if passed else
                     f"Not yet ({score}/100, need {threshold}, every "
                     "critical criterion, no blocking critical failure). "
                     + " ".join(r["feedback"] for r in results
                                if not r["met"])),
        "next_task_id": task["id"] + 1 if passed and task["id"] < 10
        else None,
    }


_TAGS = ["KavyaClothing", "Coimbatore", "CottonKurti", "FestiveWear",
         "EthnicWear", "KurtiLove"]
# caption, media, platform, pillar, day, hour
_REFERENCE_POSTS = [
    ("3 ways to style one cotton kurti — which look is yours?\nSave this "
     "for festive mornings and tap link in bio to shop.\nBreathable "
     "handloom cotton from Coimbatore.", "reel", "ig", "Education", 1, 19),
    ("New festive kurtis from ₹999 — maroon or mustard?\nComment your "
     "pick and tap link in bio to order today.\nSoft cotton, stitched in "
     "Coimbatore.", "carousel", "ig", "Product", 1, 12),
    ("Priya wore her Kavya kurti for Pongal — want to be featured?\nShare "
     "your photo and tag us for the community wall.\n12 customers featured "
     "this month.", "image", "fb", "Community", 2, 19),
    ("How we stitch 40 festive kurtis a day in Coimbatore\nFollow the "
     "making series and tell us your favourite colour.\nReal hands, real "
     "cotton, no shortcuts.", "reel", "youtube", "Education", 3, 19),
    ("One kurti, 2 lengths, zero guesswork — which fits you?\nSave the "
     "size guide and tap link in bio to shop.\nCotton that breathes all "
     "day.", "carousel", "ig", "Product", 3, 18),
    ("Festive offer: cotton kurtis from ₹999 till Sunday\nTap link in "
     "bio to order before sizes run out.\nWhich colour are you picking?",
     "image", "fb", "Offers", 4, 13),
    ("5 kurti care mistakes that fade colours fast\nSave this checklist "
     "and share it with a cotton lover.\nHandloom cotton, cared for "
     "right.", "reel", "ig", "Education", 5, 20),
    ("Behind the scenes: 1 morning at our Coimbatore studio\nComment "
     "what you want to see next from Kavya Clothing.\nSmall team, festive "
     "energy.", "image", "linkedin", "Community", 6, 9),
    ("Mustard festive kurti try-on in 30 seconds — love it?\nTap link "
     "in bio to shop the drop from ₹999.\nBreathable cotton for long "
     "festive days.", "reel", "ig", "Product", 7, 19),
    ("How to measure for a kurti in 2 minutes\nSave this guide and tell "
     "us your size struggle in comments.\nOrder right, first time.",
     "carousel", "linkedin", "Education", 9, 12),
    ("New handloom cotton colours just landed — pick 1 of 4\nComment "
     "your colour and tap link in bio to shop.\nStitched in Coimbatore.",
     "image", "x", "Product", 11, 12),
    ("Anitha's office-to-evening kurti look in 3 steps\nShare this with "
     "someone who loves cotton kurtis.\nReal customer, real festive "
     "style.", "reel", "youtube", "Community", 14, 18),
    ("Bundle 2 festive kurtis and save ₹400 this week\nTap link in bio "
     "to order — which pair would you pick?\nCotton comfort for the "
     "whole season.", "carousel", "fb", "Offers", 17, 19),
    ("Why handloom cotton breathes better in 40° heat\nSave this and "
     "follow for fabric facts every week.\nKavya Clothing, Coimbatore.",
     "reel", "ig", "Education", 20, 19),
    ("Festive kurti restock: 6 colours back from ₹999\nComment your "
     "size and tap link in bio to shop.\nSoft cotton, honest prices.",
     "image", "ig", "Product", 24, 12),
    ("Your top 5 festive looks from this month\nVote for your favourite "
     "in comments and share the winner.\nThank you, Kavya community.",
     "carousel", "ig", "Product", 28, 18),
]


def reference_workspace(task_id):
    """A correct solution per task (tests + guided hints sanity)."""
    summary = dataset_summary()
    rival = strongest_competitor()
    ws = guided_workspace()
    ws["mode"] = "independent" if task_id == 10 else "guided"
    ws["team_mode"] = True
    ws["accounts"] = {
        "ig": {"connected": True, "handle": "@kavyaclothing",
               "bio_link": "kavyaclothing.example.in/festive",
               "profile_complete": True},
        "fb": {"connected": True, "handle": "Kavya Clothing",
               "bio_link": "kavyaclothing.example.in/festive",
               "profile_complete": True},
        "linkedin": {"connected": True, "handle": "Kavya Clothing",
                     "bio_link": "kavyaclothing.example.in/about",
                     "profile_complete": True},
        "youtube": {"connected": True, "handle": "@KavyaClothing",
                    "bio_link": "kavyaclothing.example.in",
                    "profile_complete": True},
        "x": {"connected": True, "handle": "@kavyaclothing",
              "bio_link": "kavyaclothing.example.in/festive",
              "profile_complete": True},
    }
    ws["posts"] = [{
        "id": f"post-{i + 1}", "caption": caption, "hashtags": list(_TAGS),
        "first_comment": "More colours in store — link in bio to shop.",
        "media_type": media, "platforms": [platform], "pillar": pillar,
        "scheduled_day": day, "scheduled_hour": hour,
        "status": "published" if i < 4 else "scheduled",
        "approved": True, "copyrighted_media": False,
        "adapted_per_platform": True,
        "hook_seconds": 2 if media == "reel" else 0,
    } for i, (caption, media, platform, pillar, day, hour)
        in enumerate(_REFERENCE_POSTS)]
    ws["inbox_actions"] = {
        "replied_ids": [i["id"] for i in INBOX if not i["spam"]],
        "hidden_spam_ids": [i["id"] for i in INBOX if i["spam"]],
        "assigned_ids": [i["id"] for i in INBOX
                         if i["sentiment"] == "negative"],
    }
    ws["report"] = {
        "best_platform": summary["best_platform"],
        "worst_pillar": summary["worst_pillar"],
        "recommendation": (
            f"{rival['name'].split(' ')[0]} wins on Education reels, so "
            "Kavya should shift share from Offers to Education reels, "
            "keep the hashtag set tight, schedule at evening best times "
            "and hold a 12-hour inbox SLA."),
        "engagement_rate_pct": summary["engagement_rate_pct"],
        "competitor_name": rival["name"],
        "competitor_best_pillar": rival["best_pillar"],
        "competitor_posts_per_week": rival["posts_per_week"],
        "total_reach_30d": summary["total_reach_30d"],
        "follower_growth_30d": summary["follower_growth_30d"],
    }
    ws["plan_30d"] = {
        "posts_per_week": 5, "pillar_mix_ok": True,
        "platforms": list(PLATFORM_KEYS), "reels_per_week": 2,
        "inbox_sla_hours": 12, "approval_workflow": True,
        "target_engagement_rate_pct": round(
            summary["engagement_rate_pct"] + 0.5, 2),
    }
    ws["rescue"] = {"baseline_post_id": summary["weakest_post"]["id"],
                    "revised_post_id": "post-1"}
    return ws
