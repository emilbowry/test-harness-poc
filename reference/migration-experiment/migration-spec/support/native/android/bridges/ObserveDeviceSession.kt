package com.visaris.inspect

/**
 * Conformance harness for Requirement 21 (AndroidDeviceSession).
 * Input lines on stdin:
 *   0: kind ("dictation" | "scan" | "drag")
 *   1: firstPayload
 *   2: latePayload
 *   3: reopen ("true" | "false")
 *   4: secondPayload
 */
fun main() {
    val lines = BridgeProtocol.readLines()
    val kind = lines[0]
    val firstPayload = lines[1]
    val latePayload = lines[2]
    val reopen = lines[3].toBooleanStrict()
    val secondPayload = lines[4]

    val accepted = mutableListOf<String>()
    val coordinator = AndroidDeviceSession { payload -> accepted.add(payload) }

    val firstToken = coordinator.begin(kind)
    coordinator.deliver(firstToken, kind, firstPayload)
    coordinator.cancel()
    coordinator.deliver(firstToken, kind, latePayload)
    if (reopen) {
        val secondToken = coordinator.begin(kind)
        coordinator.deliver(firstToken, kind, latePayload)
        coordinator.deliver(secondToken, kind, secondPayload)
    }
    val received = BridgeProtocol.stringArray(accepted)
    println("""{"acceptedPayloads":$received}""")
}
