package androidx.compose.material3

import androidx.compose.ui.Modifier

val buttons = mutableMapOf<String, () -> Unit>()
fun DropdownMenuItem(text: () -> Unit, onClick: () -> Unit, modifier: Modifier, trailingIcon: () -> Unit) {
    buttons[modifier.tag] = onClick
}
fun DropdownMenu(expanded: Boolean, onDismissRequest: () -> Unit, modifier: Modifier, body: () -> Unit) {
    if (expanded) body()
}
fun Surface(modifier: Modifier, shape: Any, color: Int, shadowElevation: Int, body: () -> Unit) = body()
fun HorizontalDivider(modifier: Modifier, color: Int) {}
fun Text(label: String, fontSize: Int, color: Int, fontWeight: Int, maxLines: Int = 1) {}
fun Icon(icon: Unit, description: String?, modifier: Modifier, tint: Int) {}
