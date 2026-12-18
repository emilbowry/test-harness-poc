package com.visaris.inspect

import android.content.Context
import androidx.activity.compose.LocalActivityResultRegistryOwner
import androidx.compose.runtime.disposeComposition
import java.io.File

// Drive the same request and composition entry points as the native host.
// Stop at the external activity boundary, before any image is returned.
fun main(args: Array<String>) {
    val app = Context(args.single().toBooleanStrict(), File("."))
    val capture = AndroidCapture(app) { _, _, _ -> }
    try {
        capture.request(1)
        capture.Bind()
        val registry = checkNotNull(LocalActivityResultRegistryOwner.current).activityResultRegistry
        registry.launched.forEach { println(it.action) }
    } finally {
        disposeComposition()
        capture.dispose()
    }
}
