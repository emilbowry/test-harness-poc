package androidx.core.content

import android.content.Context
import android.net.Uri
import java.io.File

open class FileProvider {
    companion object {
        fun getUriForFile(app: Context, authority: String, input: File): Uri {
            check(input.isFile)
            return Uri("content", authority, input.name)
        }
    }
}
