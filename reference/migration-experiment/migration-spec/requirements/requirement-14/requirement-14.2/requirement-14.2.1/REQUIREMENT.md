# Foreground revalidation

<requirements>
- 14.2.1. When a Worker returns to the foreground with an active workspace, the client shall recheck the Worker’s grants. If the active role has been revoked and other Worker roles remain, the client shall retire that workspace and offer those roles for selection.
</requirements>
