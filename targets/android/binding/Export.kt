import pocket.Entry
import java.util.Base64

fun main(args: Array<String>) {
    for (arg in args) {
        val result = Entry(String(Base64.getDecoder().decode(arg), Charsets.UTF_8))
        println("${result.eligible}:${Base64.getEncoder().encodeToString(result.text.toByteArray())}")
    }
}
