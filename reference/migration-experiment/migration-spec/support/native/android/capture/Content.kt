package android.content

import android.content.pm.PackageManager
import android.net.Uri
import java.io.File

class Context(camera: Boolean, val cacheDir: File) {
    val applicationContext get() = this
    val packageManager = PackageManager(camera)
    val packageName = "com.visaris.inspect"
    val contentResolver = ContentResolver()
    fun revokeUriPermission(uri: Uri, flags: Int) {}
}

class ContentResolver {
    companion object { const val SCHEME_CONTENT = "content" }
}
class ActivityNotFoundException : RuntimeException()
class ClipData {
    companion object { fun newRawUri(label: String, uri: Uri) = ClipData() }
}
class Intent(val action: String) {
    companion object {
        const val FLAG_GRANT_READ_URI_PERMISSION = 1
        const val FLAG_GRANT_WRITE_URI_PERMISSION = 2
    }
    var clipData: ClipData? = null
    fun putExtra(key: String, value: Uri) = this
    fun addFlags(flags: Int) = this
}
