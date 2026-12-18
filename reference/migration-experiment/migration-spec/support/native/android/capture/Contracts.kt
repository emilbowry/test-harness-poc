package androidx.activity.result.contract

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.result.PickVisualMediaRequest

object ActivityResultContracts {
    class StartActivityForResult
    class PickVisualMedia {
        object ImageOnly
        fun createIntent(app: Context, request: PickVisualMediaRequest) = Intent("android.provider.action.PICK_IMAGES")
        fun parseResult(code: Int, data: Intent?): Uri? = error("No activity result supplied")
    }
}
