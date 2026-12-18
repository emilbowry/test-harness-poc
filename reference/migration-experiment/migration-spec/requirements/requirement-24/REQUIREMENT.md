# Local session window

<requirements>
- 24. When checking local session access, the client shall compare rounded milliseconds, allowing the instant 48 hours before the stored session deadline and excluding the deadline itself. If there is no stored session deadline it shall use the ID token expiry.
</requirements>
