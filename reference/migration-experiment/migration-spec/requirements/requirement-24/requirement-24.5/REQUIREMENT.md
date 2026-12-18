# Observation retry backoff

<requirements>
- 24.5. When reconnecting after a failed observation, the Worker shall retain retry backoff through a transport acknowledgement or an invalid frame and reset the delay only after committing a valid frame locally.
</requirements>
