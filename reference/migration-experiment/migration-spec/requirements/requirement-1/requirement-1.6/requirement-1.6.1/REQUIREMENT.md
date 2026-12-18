# Request authority at the API boundary

<requirements>
- 1.6.1. When the web transport sends a request or retries it after HTTP 401, it shall send exactly one administrator role only for authenticated Admin requests to tenant or project routes of the configured API. It shall omit the role from all other requests, including Operations, discovery, feedback, root configuration and unauthenticated calls.
</requirements>
