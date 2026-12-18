# Runtime configuration

<requirements>
- 1.3. The runtime configuration shall report the highest priority connection error or supply the validated connection settings.
    - 1.3.1. If the pool identifier is empty, the runtime configuration shall reject the first empty key as COGNITO_USER_POOL_ID.
    - 1.3.2. If the client identifier is the first empty value, the runtime configuration shall reject the first empty key as COGNITO_APP_CLIENT_ID.
    - 1.3.3. If the API address is the first empty value, the runtime configuration shall reject the first empty key as API_BASE_URL.
    - 1.3.4. If the first underscore fails to separate two nonempty parts after the empty key checks, the runtime configuration shall report the original pool identifier as unstructured.
    - 1.3.5. When the supplied identifiers pass validation and the address is nonempty, the runtime configuration shall resolve the address with all trailing slashes excluded.
    - 1.3.6. If URL resolution fails, the runtime configuration shall report the original API address as unreadable.
    - 1.3.7. If the resolved scheme differs from HTTPS ignoring ASCII case, the runtime configuration shall report the original API address as unsuitable for HTTPS.
    - 1.3.8. If the resolved HTTPS address lacks a nonempty host, the runtime configuration shall report the original API address as unsuitable for HTTPS.
    - 1.3.9. When the resolved HTTPS address has a nonempty host, the runtime configuration shall expose the resolved API address.
    - 1.3.10. When validation succeeds, the runtime configuration shall retain the complete pool identifier.
    - 1.3.11. When validation succeeds, the runtime configuration shall retain the supplied client identifier.
    - 1.3.12. When validation succeeds, the runtime configuration shall expose the part before the first underscore as the region.
</requirements>
