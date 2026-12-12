"""Redis-backed fixed-window rate limiter with in-memory fallback for local tests."""

from __future__ import annotations

import os
import time
from dataclasses import dataclass

import redis


@dataclass(frozen=True)
class RateLimitResult:
    """Outcome of a single rate-limit check."""

    allowed: bool
    remaining: int
    limit: int
    reset_in_seconds: int


class RateLimiter:
    """Sliding/fixed-window rate limiter backed by Redis."""

    def __init__(self, redis_url: str | None = None, client: redis.Redis | None = None):
        self._memory_counters: dict[str, tuple[int, float]] = {}
        if client is not None:
            self._client = client
        else:
            url = redis_url or os.getenv("REDIS_URL", "")
            self._client = (
                redis.Redis.from_url(url, decode_responses=True, socket_connect_timeout=1.5)
                if url
                else None
            )

    def ping(self) -> bool:
        """Return True if Redis is reachable (or if running in local memory mode)."""
        if self._client is None:
            return True
        try:
            return bool(self._client.ping())
        except redis.RedisError:
            return False

    def check(self, tenant_id: str, limit: int, window_seconds: int = 60) -> RateLimitResult:
        """Increment tenant counter and return whether the request is permitted."""
        now = int(time.time())
        bucket = now // window_seconds
        reset_in = window_seconds - (now % window_seconds)
        key = f"pulsegate:rl:{tenant_id}:{bucket}"

        if self._client is not None:
            try:
                pipe = self._client.pipeline()
                pipe.incr(key)
                pipe.expire(key, window_seconds + 5)
                count, _ = pipe.execute()
                allowed = int(count) <= limit
                remaining = max(0, limit - int(count))
                return RateLimitResult(
                    allowed=allowed,
                    remaining=remaining,
                    limit=limit,
                    reset_in_seconds=reset_in,
                )
            except redis.RedisError:
                # Fall back to in-memory limiter instead of hard-failing traffic.
                pass

        current_count, expires_at = self._memory_counters.get(key, (0, time.time() + window_seconds))
        if time.time() > expires_at:
            current_count = 0
            expires_at = time.time() + window_seconds
        current_count += 1
        self._memory_counters[key] = (current_count, expires_at)

        return RateLimitResult(
            allowed=current_count <= limit,
            remaining=max(0, limit - current_count),
            limit=limit,
            reset_in_seconds=reset_in,
        )
