from collections import defaultdict, deque
import time
from fastapi import HTTPException, Request, status

from app.core.config import settings


class InMemoryRateLimiter:
    """Simple sliding-window rate limiter keyed by client IP and route bucket."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        if not settings.RATE_LIMIT_ENABLED:
            return
        now = time.monotonic()
        bucket = self._hits[key]
        cutoff = now - window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please wait a moment and try again.",
            )
        bucket.append(now)

    def clear(self) -> None:
        self._hits.clear()


rate_limiter = InMemoryRateLimiter()


def rate_limit(bucket_name: str, max_requests: int = 20, window_seconds: int = 60):
    def _dep(request: Request) -> None:
        client_ip = request.client.host if request.client else "unknown"
        rate_limiter.check(f"{bucket_name}:{client_ip}", max_requests, window_seconds)

    return _dep
