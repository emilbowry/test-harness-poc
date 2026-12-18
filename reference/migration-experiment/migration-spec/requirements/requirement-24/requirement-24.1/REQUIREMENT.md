# Coalesced and non-stale credential renewal

<requirements>
- 24.1. When overlapping callers require credential renewal, the shared session client shall wait on a single in-flight renewal request, and a renewal that completes after sign-out or session replacement shall not overwrite the current stored credentials.
</requirements>
