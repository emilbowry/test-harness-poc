# Stored session expiry

<requirements>
- 1.2. The session clock shall determine local expiry at the supplied device time.
    - 1.2.1. If a session deadline is present, the session clock shall use that deadline.
    - 1.2.2. If the session deadline is absent, the session clock shall use the ID token expiry as the deadline.
    - 1.2.3. If the device time precedes the deadline by more than 48 hours, the session clock shall report an expired session.
    - 1.2.4. While the device time is in the 48-hour window starting exactly 48 hours before the deadline and ending immediately before it, the session clock shall report an unexpired session.
    - 1.2.5. If the device time equals or exceeds the deadline, the session clock shall report an expired session.
</requirements>
