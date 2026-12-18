package com.visaris.inspect

// Only the device supplies frames. Observe calls made to the matching port
// before dismissal, during stale delivery and in the replacement session.
fun main() {
    val input = BridgeProtocol.readLines()
    val sections = mutableListOf(mutableListOf<List<String>>())
    for (line in input.drop(1)) {
        if (line == "---") sections.add(mutableListOf())
        else if (line.isNotEmpty()) sections.last().add(line.split('\t'))
    }
    val forwarded = mutableListOf<String>()
    val scanner = AndroidTextScanner(input.first()) { markings -> forwarded.addAll(markings) }
    val first = scanner.open()
    for (frame in sections[0]) scanner.onFrame(first, frame)
    scanner.dismiss()
    val before = BridgeProtocol.stringArray(forwarded)
    forwarded.clear()
    val next = scanner.open()
    for (frame in sections[1]) scanner.onFrame(first, frame)
    val late = BridgeProtocol.stringArray(forwarded)
    forwarded.clear()
    for (frame in sections[2]) scanner.onFrame(next, frame)
    val active = BridgeProtocol.stringArray(forwarded)
    println("""{"before":$before,"late":$late,"active":$active}""")
}
