package com.visaris.inspect

import java.io.BufferedReader
import java.io.InputStreamReader

internal object BridgeProtocol {
    fun readLines(): List<String> =
        BufferedReader(InputStreamReader(System.`in`, Charsets.UTF_8)).readLines()

    fun escape(value: String): String = buildString {
        append('"')
        for (ch in value) {
            when (ch) {
                '\\' -> append("\\\\")
                '"' -> append("\\\"")
                '\n' -> append("\\n")
                '\r' -> append("\\r")
                '\t' -> append("\\t")
                else -> append(ch)
            }
        }
        append('"')
    }

    fun stringArray(values: List<String>): String =
        values.joinToString(prefix = "[", postfix = "]") { escape(it) }

    fun nullableString(value: String?): String =
        if (value == null) "null" else escape(value)

    fun nullableLong(value: Long?): String =
        value?.toString() ?: "null"

    fun point3(x: Double, y: Double, z: Double): String = "[$x,$y,$z]"
}
