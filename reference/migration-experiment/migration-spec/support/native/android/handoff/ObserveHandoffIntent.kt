package com.visaris.inspect

import android.content.Intent
import java.nio.charset.StandardCharsets
import java.util.Base64

private fun decodeText(encoded: String): String =
    String(Base64.getDecoder().decode(encoded), StandardCharsets.UTF_8)

fun main() {
    val lines = generateSequence(::readLine).toList()
    require(lines.isNotEmpty()) { "Missing handoff intent input" }
    val intent: Intent? = if (lines.first() == "null") {
        null
    } else {
        Intent("com.visaris.inspect.HANDOFF").apply {
            for (line in lines.drop(1)) {
                if (line.isEmpty()) continue
                val parts = line.split("\t")
                require(parts.size == 3) { "Malformed extra line" }
                val key = decodeText(parts[0])
                when (parts[1]) {
                    "string" -> putExtra(key, decodeText(parts[2]))
                    "int" -> putExtra(key, decodeText(parts[2]).toInt())
                    else -> error("Unsupported extra type ${parts[1]}")
                }
            }
        }
    }

    // A notification requests handling. Role-switch consent is a separate Worker event.
    val forwarded = mutableListOf<String>()
    openHandoffIntent(intent) { destination ->
        val project = BridgeProtocol.escape(destination.projectId)
        val workflow = BridgeProtocol.escape(destination.workflowId)
        forwarded += """{"project":$project,"workflow":$workflow,"stage":${destination.targetRole}}"""
    }
    println("""{"forwarded":${forwarded.joinToString(prefix = "[", postfix = "]")}}""")
}
