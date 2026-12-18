package androidx.compose.ui.unit

val Int.dp get() = this
val Int.sp get() = this
class IntOffset(val x: Int, val y: Int)
class IntSize(val width: Int, val height: Int)
class IntRect(val center: IntOffset, val top: Int, val bottom: Int)
enum class LayoutDirection { Ltr, Rtl }
