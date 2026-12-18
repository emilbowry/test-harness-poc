# Session clock evidence

The [identity reference](../../../../../../forge/docs/internal/visaris/mobile-application/identity.md#session-clock-and-foreground-checks) describes a local clock check. The observable result is the effective deadline and the Boolean expiry decision. Network validity, session establishment, storage deletion and the delay until the next foreground check have separate owners.

The law uses integer milliseconds and absolute instants. The experiment covers ordinary finite dates representable by both clients. Each sample uses the same instant on both sides of an observation. An explicit deadline with an already expired ID token must still allow local access during its own window. A record without a session deadline at its token deadline must expire. These two examples distinguish selecting the wrong deadline in either direction.

The proof covers all integer inputs to the model. The generated native tests exercise both selection paths, two distinct dates and the boundaries at millisecond precision. No claim of exhaustive testing of Foundation dates follows.

## Frozen differences at c96c3a19

At the exact start of the 48-hour window across the 2001 reference-epoch `2^30` second crossing in 2035 (`now = 2052048024005` ms, `session = 2052220824005` ms), the frozen native result is expired while the portable Swift clock passes. [Date conversion](../Bindings.swift#L45) constructs Foundation `Date(timeIntervalSinceReferenceDate:)` directly without 1970-epoch rounding, so both instants cross `2^30` seconds since 2001 accurately. The subtraction at [StoredSession.swift:12–15](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/Session/StoredSession.swift#L12) (`localDeadline.addingTimeInterval(-48 * 60 * 60)`) shifts the computed lower endpoint upward by one IEEE-754 ULP (`+1.192e-7` s), losing equality with `now`. Only the lower endpoint differs in this corpus.
