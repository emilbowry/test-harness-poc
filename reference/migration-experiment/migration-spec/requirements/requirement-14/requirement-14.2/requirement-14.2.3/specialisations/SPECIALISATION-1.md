# Shared Worker grant requests

<requirements>
- 14.2.3. When acquiring grants through the shared HTTP transport, the Worker shall allow the normal account request duration after sign-in and first-password completion. On restoration without cached grants it shall apply a shorter, finite wait.
</requirements>

The shared runtime sends the request deadline to the transport. Its account acquisition path has no separately configurable restoration timer or enclosing cancellation deadline. Observe the effective deadline on each grant request and compare it with an ordinary account request. Where no deadline is supplied, iOS retains the default of a fresh URLRequest and Android uses the same 60-second default.
