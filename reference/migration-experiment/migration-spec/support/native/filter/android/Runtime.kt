package androidx.compose.runtime

import kotlin.reflect.KProperty

annotation class Composable
class MutableState<T>(var value: T)
operator fun <T> MutableState<T>.getValue(receiver: Any?, property: KProperty<*>) = value
operator fun <T> MutableState<T>.setValue(receiver: Any?, property: KProperty<*>, next: T) { value = next }
fun <T> mutableStateOf(value: T) = MutableState(value)
fun <T> remember(vararg keys: Any?, block: () -> T) = block()
fun key(id: Any?, block: () -> Unit) = block()
fun LaunchedEffect(vararg keys: Any?, block: () -> Unit) = block()
