# Runtime configuration evidence

The [sign-in reference](../../../../../../forge/docs/internal/visaris/mobile-application/identity.md#what-the-app-restores) and [source record](../../../../../../forge/docs/internal/visaris/mobile-application/sources.md#what-identifies-the-source) describe the configuration used before account restoration at `c96c3a19`. These laws start with three strings. Loading a property list, detecting missing keys, obtaining credentials and opening a workspace belong to separate operations.

The first error is observable. The [pinned initializer](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/RuntimeConfiguration/RuntimeConfiguration.swift#L9) checks for empty values in pool, client and address order before inspecting the pool structure or resolving the address. Empty values identify the key. Other failures retain the exact offending input, including any trailing slashes.

## Distinguishing examples

- The pool `eu-west-2_` with a nonempty client and valid address must fail. It has no suffix. The pool `r__` has a one-character suffix and region `r`.
- A malformed pool, missing client value and unreadable address together produce the empty-client error.
- The path `/v1//api///` becomes `/v1//api`. The slash run inside the path remains intact.

The controls in `TEST.fst` check these types of expected decisions directly against the witness. All emitted expected values come from that witness.

## Environmental assumptions

The resolver supplies either a parse failure or a scheme, host and absolute address. Scheme and host may each be absent. The resolver normalises the ASCII scheme for comparison and the model requires a nonempty host. In `TEST.fst`, the deterministic ASCII resolver derives scheme, host and validity strictly from the trimmed encoded URL string, with no unencoded resolution facts outside the stimulus. For example, `https:/path` has no host, `https://[///` is unreadable after trimming, and valid example addresses retain their spelling after trimming. The native checks exercise the platform parser with the original strings. No service connection is needed.

The proof establishes consistency and uniqueness for each fixed resolver. The cases sample raw strings at the Swift boundary. They make no claim of exhaustive coverage of Unicode text, arbitrary URLs or platform-specific parser behaviour.

### A present but empty host

For the pinned initializer, a host is present whenever the resolver supplies a value. Foundation on the reference host returns the empty string for the host of `https://:123/example` and no value for `https:/path`. Both trigger 1.3.8. The pinned initializer accepts the empty authority and rejects uppercase HTTPS. The two historical differences are tracked against the frozen revision.

## Frozen differences at c96c3a19

The address with upper-case HTTPS is refused. The address with an empty authority is accepted. [RuntimeConfiguration.swift:45–58](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/RuntimeConfiguration/RuntimeConfiguration.swift#L45) compares the scheme literally and tests the parsed host for presence. A present empty host satisfies that check.
