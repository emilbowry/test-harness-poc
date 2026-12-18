package android.graphics

import java.awt.AlphaComposite
import java.awt.BasicStroke
import java.awt.Color as AwtColor
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Ellipse2D
import java.awt.geom.Line2D
import java.awt.geom.Path2D
import java.awt.geom.Rectangle2D
import java.awt.image.BufferedImage
import java.io.ByteArrayInputStream
import java.io.OutputStream
import javax.imageio.IIOImage
import javax.imageio.ImageIO
import javax.imageio.ImageWriteParam

// Headless JVM backing for the Android graphics primitives used by
// AndroidPhotoMarkup.kt when verifying photo markup outside an emulator.
object Color {
    const val BLACK: Int = -0x1000000
    const val WHITE: Int = -0x1
    const val RED: Int = -0x10000
    const val YELLOW: Int = -0x100
    const val TRANSPARENT: Int = 0

    fun argb(alpha: Int, red: Int, green: Int, blue: Int): Int =
        ((alpha and 0xFF) shl 24) or ((red and 0xFF) shl 16) or ((green and 0xFF) shl 8) or (blue and 0xFF)

    fun rgb(red: Int, green: Int, blue: Int): Int = argb(0xFF, red, green, blue)
    fun alpha(color: Int): Int = (color ushr 24) and 0xFF
    fun red(color: Int): Int = (color ushr 16) and 0xFF
    fun green(color: Int): Int = (color ushr 8) and 0xFF
    fun blue(color: Int): Int = color and 0xFF
}

class Bitmap internal constructor(
    internal val image: BufferedImage,
    val isMutable: Boolean = true,
) {
    enum class Config { ARGB_8888, RGB_565 }
    enum class CompressFormat { JPEG, PNG }

    val width: Int get() = image.width
    val height: Int get() = image.height

    fun getPixel(x: Int, y: Int): Int = image.getRGB(x, y)

    fun setPixel(x: Int, y: Int, color: Int) {
        image.setRGB(x, y, color)
    }

    fun eraseColor(color: Int) {
        val g = image.createGraphics()
        try {
            g.composite = AlphaComposite.Src
            g.color = AwtColor(color, true)
            g.fillRect(0, 0, width, height)
        } finally {
            g.dispose()
        }
    }

    fun copy(config: Config, isMutable: Boolean): Bitmap {
        val type = if (config == Config.RGB_565) BufferedImage.TYPE_INT_RGB else BufferedImage.TYPE_INT_ARGB
        val target = BufferedImage(width, height, type)
        val g = target.createGraphics()
        try {
            g.drawImage(image, 0, 0, null)
        } finally {
            g.dispose()
        }
        return Bitmap(target, isMutable)
    }

    fun compress(format: CompressFormat, quality: Int, out: OutputStream): Boolean {
        if (format == CompressFormat.PNG) {
            return ImageIO.write(image, "png", out)
        }
        // JDK JPEG encoders require an opaque RGB buffer without an alpha channel.
        val rgb = BufferedImage(width, height, BufferedImage.TYPE_INT_RGB)
        val g = rgb.createGraphics()
        try {
            g.color = AwtColor.WHITE
            g.fillRect(0, 0, width, height)
            g.drawImage(image, 0, 0, null)
        } finally {
            g.dispose()
        }
        val writers = ImageIO.getImageWritersByFormatName("jpeg")
        if (!writers.hasNext()) return ImageIO.write(rgb, "jpg", out)
        val writer = writers.next()
        val ios = ImageIO.createImageOutputStream(out) ?: return false
        try {
            writer.output = ios
            val param = writer.defaultWriteParam
            if (param.canWriteCompressed()) {
                param.compressionMode = ImageWriteParam.MODE_EXPLICIT
                param.compressionQuality = quality.coerceIn(1, 100) / 100f
            }
            writer.write(null, IIOImage(rgb, null, null), param)
            ios.flush()
            return true
        } finally {
            writer.dispose()
            ios.close()
        }
    }

    fun recycle() {}

    companion object {
        fun createBitmap(width: Int, height: Int, config: Config): Bitmap {
            val type = if (config == Config.RGB_565) BufferedImage.TYPE_INT_RGB else BufferedImage.TYPE_INT_ARGB
            return Bitmap(BufferedImage(width, height, type), isMutable = true)
        }

        fun createScaledBitmap(input: Bitmap, width: Int, height: Int, filter: Boolean): Bitmap {
            val target = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)
            val g = target.createGraphics()
            try {
                if (filter) {
                    g.setRenderingHint(
                        RenderingHints.KEY_INTERPOLATION,
                        RenderingHints.VALUE_INTERPOLATION_BILINEAR,
                    )
                }
                g.drawImage(input.image, 0, 0, width, height, null)
            } finally {
                g.dispose()
            }
            return Bitmap(target, isMutable = true)
        }
    }
}

object BitmapFactory {
    class Options {
        var inMutable: Boolean = false
    }

    fun decodeByteArray(data: ByteArray, offset: Int, length: Int, opts: Options? = null): Bitmap? {
        val decoded = ImageIO.read(ByteArrayInputStream(data, offset, length)) ?: return null
        val argb = BufferedImage(decoded.width, decoded.height, BufferedImage.TYPE_INT_ARGB)
        val g = argb.createGraphics()
        try {
            g.drawImage(decoded, 0, 0, null)
        } finally {
            g.dispose()
        }
        return Bitmap(argb, isMutable = opts?.inMutable ?: false)
    }
}

class Paint(flags: Int = 0) {
    enum class Style { FILL, STROKE, FILL_AND_STROKE }
    enum class Cap { BUTT, ROUND, SQUARE }
    enum class Join { MITER, ROUND, BEVEL }

    var color: Int = Color.BLACK
    var strokeWidth: Float = 1f
    var style: Style = Style.FILL
    var strokeCap: Cap = Cap.BUTT
    var strokeJoin: Join = Join.MITER
    var isAntiAlias: Boolean = (flags and ANTI_ALIAS_FLAG) != 0

    var alpha: Int
        get() = Color.alpha(color)
        set(value) {
            color = (color and 0x00FFFFFF) or ((value and 0xFF) shl 24)
        }

    companion object {
        const val ANTI_ALIAS_FLAG: Int = 1
    }
}

class Path {
    internal val shape = Path2D.Float()

    fun moveTo(x: Float, y: Float) {
        shape.moveTo(x.toDouble(), y.toDouble())
    }

    fun lineTo(x: Float, y: Float) {
        shape.lineTo(x.toDouble(), y.toDouble())
    }

    fun quadTo(x1: Float, y1: Float, x2: Float, y2: Float) {
        shape.quadTo(x1.toDouble(), y1.toDouble(), x2.toDouble(), y2.toDouble())
    }

    fun close() {
        shape.closePath()
    }

    fun reset() {
        shape.reset()
    }
}

class Canvas(private val bitmap: Bitmap) {
    private inline fun withGraphics(paint: Paint?, block: (Graphics2D) -> Unit) {
        val g = bitmap.image.createGraphics()
        try {
            if (paint != null) {
                g.setRenderingHint(
                    RenderingHints.KEY_ANTIALIASING,
                    if (paint.isAntiAlias) RenderingHints.VALUE_ANTIALIAS_ON else RenderingHints.VALUE_ANTIALIAS_OFF,
                )
                g.color = AwtColor(paint.color, true)
                val cap = when (paint.strokeCap) {
                    Paint.Cap.BUTT -> BasicStroke.CAP_BUTT
                    Paint.Cap.ROUND -> BasicStroke.CAP_ROUND
                    Paint.Cap.SQUARE -> BasicStroke.CAP_SQUARE
                }
                val join = when (paint.strokeJoin) {
                    Paint.Join.MITER -> BasicStroke.JOIN_MITER
                    Paint.Join.ROUND -> BasicStroke.JOIN_ROUND
                    Paint.Join.BEVEL -> BasicStroke.JOIN_BEVEL
                }
                g.stroke = BasicStroke(paint.strokeWidth.coerceAtLeast(1f), cap, join)
            }
            block(g)
        } finally {
            g.dispose()
        }
    }

    fun drawColor(color: Int) {
        bitmap.eraseColor(color)
    }

    fun drawLine(startX: Float, startY: Float, stopX: Float, stopY: Float, paint: Paint) {
        withGraphics(paint) { g ->
            g.draw(Line2D.Float(startX, startY, stopX, stopY))
        }
    }

    fun drawPath(path: Path, paint: Paint) {
        withGraphics(paint) { g ->
            when (paint.style) {
                Paint.Style.FILL -> g.fill(path.shape)
                Paint.Style.STROKE -> g.draw(path.shape)
                Paint.Style.FILL_AND_STROKE -> {
                    g.fill(path.shape)
                    g.draw(path.shape)
                }
            }
        }
    }

    fun drawCircle(cx: Float, cy: Float, radius: Float, paint: Paint) {
        val oval = Ellipse2D.Float(cx - radius, cy - radius, radius * 2f, radius * 2f)
        withGraphics(paint) { g ->
            when (paint.style) {
                Paint.Style.FILL -> g.fill(oval)
                Paint.Style.STROKE -> g.draw(oval)
                Paint.Style.FILL_AND_STROKE -> {
                    g.fill(oval)
                    g.draw(oval)
                }
            }
        }
    }

    fun drawRect(left: Float, top: Float, right: Float, bottom: Float, paint: Paint) {
        val rect = Rectangle2D.Float(left, top, right - left, bottom - top)
        withGraphics(paint) { g ->
            when (paint.style) {
                Paint.Style.FILL -> g.fill(rect)
                Paint.Style.STROKE -> g.draw(rect)
                Paint.Style.FILL_AND_STROKE -> {
                    g.fill(rect)
                    g.draw(rect)
                }
            }
        }
    }

    fun drawBitmap(source: Bitmap, left: Float, top: Float, paint: Paint?) {
        withGraphics(paint) { g ->
            g.drawImage(source.image, left.toInt(), top.toInt(), null)
        }
    }
}
