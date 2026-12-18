# Offline runtime experiment

The [Android experiment](../../../../development/experimental/shared-swift-android/ANDROID-EXPERIMENT.md#step-1--prove-the-android-runtime-in-isolation) owns the architecture and engineering checks. [Worker histories](../../requirements/requirement-7/TRACES.json) describe the expected evidence, permissions, restart and delivery results. The host probe in [check.py](check.py) shares their fixture and selected observations. It does not execute the entire trace document.

Record the following independently for each host before using cross-host agreement as evidence.

- Identify the actual installed LocalData bundle by its SHA-256 digest. Set the account subject before evaluation. Exercise the eight synchronous storage capabilities for SQL batches, object put/get/contains, configuration document put/get and cached configuration get/put.
- Verify the linked SQLCipher version, a 32-byte database key, denial under wrong or missing keys, reopening under the original key, and isolation across subjects and tenants. Verify Android Keystore protection separately from injected test keys.
- Force a storage abort after writing and before commit. Confirm the fault was reached. Check the retained evidence on restart. Internal row and notification counts in the reference probe diagnose transaction behaviour. Its rollback-complete experiment deliberately aborts a write. It cannot establish that a valid worker decision has a failure verdict.
- In the shrunk Android release, correlate one real Kotlin action and its Swift update. Verify storage calls occurred with zero JNI crossings inside those calls. Measure cold start, package size per ABI, peak memory, edit latency and bridge traffic. Keep the measurements and environment with the receipt.

Use the same pinned sample, clock and authorised `opening` worker on each host. A locally inspected plan cannot prove peer admission or release of departure. Those observations require controlled delivery. Defer the live worker walkthrough until both new apps exist.
