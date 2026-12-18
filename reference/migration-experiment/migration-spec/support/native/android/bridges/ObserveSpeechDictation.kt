package com.visaris.inspect

// Record platform requests and the final callbacks delivered to the editor.
// The shared editor owns note assembly and preservation (15 through 15.3).
fun main() {
    val lines = BridgeProtocol.readLines()
    val available = lines.first() == "dictate"
    var offline = false
    var stopped = false
    val committed = mutableListOf<String>()
    var failure: String? = null
    val bridge = AndroidSpeechDictation(
        if (available) "available" else lines[1],
        { onDevice -> offline = onDevice },
        { stopped = true },
        { text -> committed.add(text) },
        { issue -> failure = issue },
    )
    bridge.start()
    if (available) {
        lines.drop(3).forEach { bridge.onPartial(it) }
        bridge.stop()
        bridge.onFinal(lines[1])
        if (lines[2].toBooleanStrict()) bridge.onFinal(lines[1])
    }
    val text = BridgeProtocol.stringArray(committed)
    val issue = BridgeProtocol.nullableString(failure)
    println("""{"requestedOffline":$offline,"stopRequested":$stopped,"committed":$text,"failure":$issue}""")
}
