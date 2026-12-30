"""Handler contract. Each simulation registers one handler; the execution
service owns lifecycle/permissions/storage, handlers own domain math only."""
from abc import ABC, abstractmethod


class SimulationResult:
    def __init__(self, output, score=None, passed=None, evaluation=None):
        self.output = output
        self.score = score
        self.passed = passed
        self.evaluation = evaluation or {}


class BaseSimulationHandler(ABC):
    engine_key = ""

    def validate(self, inputs: dict, config) -> dict:
        """Return {} if valid else {field: message}. Default: accept."""
        return {}

    @abstractmethod
    def run(self, inputs: dict, config) -> SimulationResult:
        raise NotImplementedError
