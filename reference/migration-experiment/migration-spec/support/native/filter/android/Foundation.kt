package androidx.compose.foundation

import androidx.compose.ui.Modifier

// One mounted menu and one tap per invocation. Open the enabled trigger
// during composition so that its popup registers all its click callbacks.
fun Modifier.clickable(enabled: Boolean, role: Any, onClick: () -> Unit): Modifier {
    if (enabled) onClick()
    return this
}
fun Modifier.horizontalScroll(state: Unit) = this
fun Modifier.verticalScroll(state: Unit) = this
fun rememberScrollState() = Unit
fun Modifier.border(width: Int, color: Int, shape: Any) = this
fun Modifier.background(color: Int, shape: Any) = this
