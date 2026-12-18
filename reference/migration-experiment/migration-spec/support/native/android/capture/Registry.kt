package androidx.activity.compose

import android.content.Intent
import androidx.activity.result.ActivityResult
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult

object LocalActivityResultRegistryOwner {
    val current: Owner? = Owner()
}
class Owner {
    val activityResultRegistry = Registry()
}
class Registry {
    val launched = mutableListOf<Intent>()
    fun register(key: String, contract: StartActivityForResult, callback: (ActivityResult) -> Unit) =
        ActivityResultLauncher<Intent> { launched.add(it) }
}
