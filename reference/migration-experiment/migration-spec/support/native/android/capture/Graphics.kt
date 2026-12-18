package android.graphics

import android.content.ContentResolver
import android.net.Uri
import java.io.OutputStream

// AndroidCapture.kt also defines image compression. No pixels are returned by
// the launch recorder, so decoding or re-encoding is outside this observation.
private fun noImage(): Nothing = error("No activity result supplied")

class Bitmap {
    enum class CompressFormat { JPEG }
    val width: Int get() = noImage()
    val height: Int get() = noImage()
    fun compress(format: CompressFormat, quality: Int, out: OutputStream): Boolean = noImage()
    fun recycle(): Unit = noImage()
    companion object {
        fun createScaledBitmap(input: Bitmap, width: Int, height: Int, filter: Boolean): Bitmap = noImage()
    }
}
class ImageDecoder {
    class Size(val width: Int, val height: Int)
    class Info(val size: Size)
    var allocator = 0
    fun setTargetSize(width: Int, height: Int): Unit = noImage()
    companion object {
        const val ALLOCATOR_SOFTWARE = 1
        fun createSource(resolver: ContentResolver, uri: Uri): Any = noImage()
        fun decodeBitmap(source: Any, onHeader: (ImageDecoder, Info, Any) -> Unit): Bitmap = noImage()
    }
}
