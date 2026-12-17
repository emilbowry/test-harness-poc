package pocket

fun sanitise(raw: String): String = raw.trim(' ')

class Entry(raw: String) {
    val text = sanitise(raw)
    val count = text.codePointCount(0, text.length)
    val eligible = count in 1..5
}
