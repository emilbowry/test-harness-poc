package com.visaris.inspect

import android.graphics.Bitmap
import android.graphics.Color
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.util.Base64
import javax.imageio.ImageIO
import kotlin.math.roundToInt

// Construct the incoming image and drive the markup controls in the configured Android model.
private fun solidJpeg(width: Int, height: Int, shade: Int): ByteArray {
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    bitmap.eraseColor(Color.rgb(shade, shade, shade))
    val out = ByteArrayOutputStream()
    check(bitmap.compress(Bitmap.CompressFormat.JPEG, 90, out) && out.size() > 0) {
        "Markup observer could not prepare source photograph"
    }
    return out.toByteArray()
}

private fun sampleLuminance(bytes: ByteArray, yFraction: Double): Int {
    val image = ImageIO.read(ByteArrayInputStream(bytes))
        ?: error("Unreadable returned photograph")
    val x = (image.width / 2).coerceIn(0, image.width - 1)
    val y = (image.height * yFraction).toInt().coerceIn(0, image.height - 1)
    val rgb = image.getRGB(x, y)
    val r = (rgb ushr 16) and 0xFF
    val g = (rgb ushr 8) and 0xFF
    val b = rgb and 0xFF
    return (0.299 * r + 0.587 * g + 0.114 * b).roundToInt()
}

fun main(args: Array<String>) {
    System.setProperty("java.awt.headless", "true")
    if (args.first() == "sample") {
        val bytes = Base64.getDecoder().decode(readLine()!!)
        val across = sampleLuminance(bytes, args[1].toDouble())
        val away = sampleLuminance(bytes, 0.1)
        println("""{"acrossMark":$across,"away":$away}""")
        return
    }
    check(args.size == 5) { "Expected: operation width height shade stroke" }
    val operation = args[0]
    val width = args[1].toInt()
    val height = args[2].toInt()
    val shade = args[3].toInt()
    val stroke = args[4].toDouble()

    val source = solidJpeg(width, height, shade)
    val markup = AndroidPhotoMarkup(source)
    val y = stroke.toFloat()
    val points = listOf(0.15f, 0.5f, 0.85f).map { x -> MarkupPoint(x, y) }
    markup.addStroke(points, Color.BLACK, 16f)

    val output: ByteArray? = when (operation) {
        "confirm" -> markup.confirm()
        "cancel" -> markup.cancel()
        else -> error("Unknown markup operation: $operation")
    }

    val encoder = Base64.getEncoder()
    val sourceB64 = encoder.encodeToString(source)
    val resultJson = if (output == null) "null" else "\"${encoder.encodeToString(output)}\""
    println("""{"source":"$sourceB64","result":$resultJson}""")
}
