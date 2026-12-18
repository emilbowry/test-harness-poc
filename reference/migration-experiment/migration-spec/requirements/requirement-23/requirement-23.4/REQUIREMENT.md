# Compound transaction rollback invalidation

<requirements>
- 23.4. When a compound local operation rolls back after derived work projections, observation fingerprints, or wizard results were read, LocalData shall invalidate those derived caches so the subsequent read observes only committed rows.
</requirements>
