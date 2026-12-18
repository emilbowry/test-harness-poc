# Role-independent configuration access

<requirements>
- 1.7.3. When a tenant requests a published configuration root without selecting an active role, the service shall deliver that root to any current member of its project, including people with simultaneous grants, and return HTTP 403 without disclosing it to a non-member.
</requirements>
