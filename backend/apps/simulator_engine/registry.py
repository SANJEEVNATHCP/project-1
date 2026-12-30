"""Engine registry: engine_key -> handler instance. Register new simulations
here (one line) instead of adding view/service branches."""
from .base import BaseSimulationHandler
from .budget_engine import BudgetCalculatorHandler
from .m01_engine import BusinessStrategyHandler
from .m02_engine import WebsiteLandingHandler

_REGISTRY: dict[str, BaseSimulationHandler] = {}


def register(handler: BaseSimulationHandler):
    _REGISTRY[handler.engine_key] = handler
    return handler


def get_handler(engine_key: str) -> BaseSimulationHandler:
    try:
        return _REGISTRY[engine_key]
    except KeyError:
        raise LookupError(f"No simulation engine registered for '{engine_key}'") from None


def registered_keys():
    return sorted(_REGISTRY)


register(BudgetCalculatorHandler())
register(BusinessStrategyHandler())
register(WebsiteLandingHandler())
