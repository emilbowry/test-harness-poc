package androidx.compose.ui.window

import androidx.compose.ui.unit.*

interface PopupPositionProvider {
    fun calculatePosition(anchorBounds: IntRect, windowSize: IntSize, layoutDirection: LayoutDirection,
                          popupContentSize: IntSize): IntOffset
}
class PopupProperties(focusable: Boolean)
fun Popup(popupPositionProvider: PopupPositionProvider, onDismissRequest: () -> Unit,
          properties: PopupProperties, body: () -> Unit) = body()
