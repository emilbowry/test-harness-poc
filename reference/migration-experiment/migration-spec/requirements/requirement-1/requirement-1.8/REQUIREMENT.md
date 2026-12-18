# Seat limits

<requirements>
- 1.8. When a new Worker allocation would exceed a positive stage cap, including after a cap reduction with lower-numbered seats free, the service shall count occupied seats across all pages, return an uncacheable HTTP 409 and commit no allocation.
</requirements>
