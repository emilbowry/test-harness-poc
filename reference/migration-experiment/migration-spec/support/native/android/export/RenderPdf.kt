package com.visaris.inspect

import java.io.File

internal fun exportDocument(
    exporter: AndroidWorkSurfaceExport, snapshot: WorkSurfaceExportSnapshot, formatName: String,
    cancelBeforeShare: Boolean, output: File,
): String {
    val bytes = try {
        exporter.renderPdf(snapshot)
    } catch (cause: Exception) {
        // An image decoding refusal is a product outcome. A crash is not a refusal.
        if (cause.javaClass.simpleName in setOf("InvalidPhotoException", "InvalidImageException") ||
            (cause is IllegalArgumentException && Regex("(?i)photo|image|bitmap").containsMatchIn(cause.message.orEmpty()))) {
            return "invalidPhoto"
        }
        throw cause
    }
    output.writeBytes(bytes)
    return "completed"
}
