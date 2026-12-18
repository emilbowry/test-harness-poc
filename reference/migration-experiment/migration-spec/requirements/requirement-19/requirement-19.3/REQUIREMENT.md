# Retry Android handoff delivery

<requirements>
- 19.3. When a handoff delivery spans email and Android FCM push and one channel is throttled while the other succeeds, retrying the handoff shall replay only the throttled channel and avoid duplicating any already-delivered notification.
</requirements>
