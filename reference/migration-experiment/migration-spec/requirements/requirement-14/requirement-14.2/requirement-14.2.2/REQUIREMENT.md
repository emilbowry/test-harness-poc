# Transient foreground failure

<requirements>
- 14.2.2. When a Worker returns to the foreground with unsaved edits within the session deadline, the client shall recheck the Worker’s grants. If the check fails temporarily, the client shall keep the current Worker and their unsaved edits.
</requirements>
