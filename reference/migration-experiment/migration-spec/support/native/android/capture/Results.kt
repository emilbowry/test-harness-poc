package androidx.activity.result

import android.content.Intent

data class ActivityResult(val resultCode: Int, val data: Intent?)
class PickVisualMediaRequest(val mediaType: Any)
class ActivityResultLauncher<T>(private val send: (T) -> Unit) {
    fun launch(input: T) = send(input)
    fun unregister() {}
}
