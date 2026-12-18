package com.visaris.inspect

import java.io.File
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking

internal fun exportDocument(
    exporter: AndroidWorkSurfaceExport, snapshot: WorkSurfaceExportSnapshot, formatName: String,
    cancelBeforeShare: Boolean, output: File,
): String {
    val format = when (formatName) {
        "pdf" -> WorkSurfaceExportFormat.PDF
        "spreadsheet" -> WorkSurfaceExportFormat.SPREADSHEET
        else -> error("Unknown export format $formatName")
    }
    return try {
        runBlocking {
            if (cancelBeforeShare) coroutineContext.cancel()
            when (exporter.exportWorkSurface(snapshot, format)) {
                WorkSurfaceExportResult.COMPLETED -> "completed"
                WorkSurfaceExportResult.CANCELLED -> "cancelled"
                WorkSurfaceExportResult.UNAVAILABLE -> "unavailable"
            }
        }
    } catch (cancelled: CancellationException) {
        if (!cancelBeforeShare) throw cancelled
        "coroutineCancelled"
    }
}
