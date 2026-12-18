package androidx.compose.ui.semantics

import androidx.compose.ui.Modifier

object Role { val DropdownList = Unit }
class Semantics {
    var paneTitle = ""
    var testTagsAsResourceId = false
    var selected = false
    fun dismiss(block: () -> Boolean) {}
}
fun Modifier.semantics(apply: Semantics.() -> Unit): Modifier { Semantics().apply(); return this }
