class SchedulingError(Exception):
    pass


class ConflictError(SchedulingError):
    pass


class PolicyViolationError(SchedulingError):
    pass


class TransitionError(SchedulingError):
    pass


class IdempotencyConflictError(SchedulingError):
    pass


class DepositDeclinedError(SchedulingError):
    def __init__(self, code, attempts):
        super().__init__("That card has insufficient funds." if code == "insufficient_funds" else "Your card was declined.")
        self.code = code
        self.attempts = attempts
