package androidx.compose.foundation.layout

import androidx.compose.ui.Modifier

object Arrangement { fun spacedBy(amount: Int) = Unit }
fun Row(modifier: Modifier, verticalAlignment: Unit, horizontalArrangement: Unit, body: () -> Unit) = body()
fun Box(modifier: Modifier = Modifier, contentAlignment: Unit = Unit, body: () -> Unit) = body()
fun Column(modifier: Modifier, body: () -> Unit) = body()
fun Modifier.fillMaxWidth() = this
fun Modifier.heightIn(min: Int) = this
fun Modifier.padding(all: Int = 0, start: Int = 0, end: Int = 0, bottom: Int = 0,
                     vertical: Int = 0, horizontal: Int = 0) = this
fun Modifier.height(size: Int) = this
fun Modifier.width(size: Int) = this
fun Modifier.size(size: Int) = this
