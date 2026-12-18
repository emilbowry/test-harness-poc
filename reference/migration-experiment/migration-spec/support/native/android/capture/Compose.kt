package androidx.compose.runtime

import kotlinx.coroutines.flow.StateFlow

annotation class Composable
fun <T> StateFlow<T>.collectAsState() = this

// One composition, mounted after the request. No recomposition or activity result.
private var cleanup: (() -> Unit)? = null
class DisposableEffectScope {
    fun onDispose(block: () -> Unit) { cleanup = block }
}
fun DisposableEffect(key1: Any?, key2: Any?, effect: DisposableEffectScope.() -> Unit) {
    DisposableEffectScope().effect()
}
fun disposeComposition() { cleanup?.invoke(); cleanup = null }
