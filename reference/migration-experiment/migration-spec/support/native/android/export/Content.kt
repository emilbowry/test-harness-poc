package android.content

import android.net.Uri
import java.io.File

class Context(val cacheDir: File) {
    val applicationContext get() = this
    val packageName = "com.visaris.inspect"
    fun revokeUriPermission(uri: Uri, flags: Int) {}
}

class ActivityNotFoundException : RuntimeException()

class ClipData {
    companion object {
        fun newRawUri(label: String, uri: Uri) = ClipData()
    }
}

class Intent(val action: String? = null) {
    companion object {
        const val ACTION_SEND = "android.intent.action.SEND"
        const val EXTRA_STREAM = "android.intent.extra.STREAM"
        const val EXTRA_SUBJECT = "android.intent.extra.SUBJECT"
        const val FLAG_GRANT_READ_URI_PERMISSION = 1
        const val FLAG_GRANT_WRITE_URI_PERMISSION = 2
        fun createChooser(target: Intent, title: CharSequence?): Intent = target
    }

    var type: String? = null
    var clipData: ClipData? = null
    private val extras = linkedMapOf<String, Any?>()

    fun putExtra(key: String, value: Uri): Intent {
        extras[key] = value
        return this
    }

    fun putExtra(key: String, value: String): Intent {
        extras[key] = value
        return this
    }

    fun addFlags(flags: Int): Intent = this
}
