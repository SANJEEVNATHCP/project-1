from django.db import transaction
from apps.curriculum.models import Module
from .models import Badge, ModuleProgress, UserBadge, XPLedger

def is_unlocked(user, module_number):
    if module_number <= 1:
        return True
    return ModuleProgress.objects.filter(
        user=user, module__number=module_number - 1,
        status=ModuleProgress.Status.MASTERED).exists()

def award_xp(user, amount, reason, idempotency_key):
    entry, created = XPLedger.objects.get_or_create(
        idempotency_key=idempotency_key,
        defaults={"user": user, "amount": amount, "reason": reason})
    return entry, created

@transaction.atomic
def record_mastery(user, module, score):
    """Atomic mastery + XP + badge. Safe to retry: XP key is per user/module."""
    progress, _ = ModuleProgress.objects.select_for_update().get_or_create(user=user, module=module)
    progress.best_score = max(progress.best_score, score)
    passed = score >= module.boss_pass_score
    if passed:
        progress.status = ModuleProgress.Status.MASTERED
        award_xp(user, 100, f"Module {module.number} mastered", f"mastery:{user.id}:{module.number}")
        badge, _ = Badge.objects.get_or_create(code=f"module-{module.number}-mastered",
                                               defaults={"title": f"Module {module.number} Mastered"})
        UserBadge.objects.get_or_create(user=user, badge=badge)
        nxt = Module.objects.filter(number=module.number + 1).first()
        if nxt:
            ModuleProgress.objects.get_or_create(
                user=user, module=nxt, defaults={"status": ModuleProgress.Status.ACTIVE})
    elif progress.status == ModuleProgress.Status.LOCKED:
        progress.status = ModuleProgress.Status.ACTIVE
    progress.save()
    return progress, passed
