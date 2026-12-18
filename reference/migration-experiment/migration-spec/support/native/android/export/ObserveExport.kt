package com.visaris.inspect

import java.io.File
import java.nio.charset.StandardCharsets
import java.util.Base64

// Observe the bytes and format at the actual launcher or renderer boundary.
private fun decodeText(encoded: String): String =
    String(Base64.getDecoder().decode(encoded), StandardCharsets.UTF_8)

private fun encodeText(value: String): String =
    Base64.getEncoder().encodeToString(value.toByteArray(StandardCharsets.UTF_8))

private data class RecordedShare(
    val format: String,
    val extension: String,
    val mimeType: String,
    val fileExists: Boolean,
    val byteLength: Int,
)

fun main(args: Array<String>) {
    require(args.size == 1) { "Expected output directory path" }
    val caseDir = File(args[0])
    val outputFile = File(caseDir, "output.bin")
    val lines = generateSequence(::readLine).iterator()

    fun next(): String {
        require(lines.hasNext()) { "Unexpected end of export fixture" }
        return lines.next()
    }

    next() // Mode is selected by the configured binding.
    val formatName = next()
    val shareOutcomeName = next()
    val unwritableDirectory = next().toBooleanStrict()
    val cancelBeforeShare = next().toBooleanStrict()
    val title = decodeText(next())
    val subtitle = decodeText(next())
    val phase = decodeText(next())
    val rowCount = next().toInt()

    val rows = List(rowCount) {
        val parts = next().split("\t")
        require(parts.size == 10) { "Malformed export row line" }
        val photoCount = parts[9].toInt()
        val photos = List(photoCount) { Base64.getDecoder().decode(next()) }
        WorkSurfaceExportRow(
            item = decodeText(parts[0]),
            quantity = parts[1].toDouble(),
            phase = decodeText(parts[2]),
            severity = decodeText(parts[3]),
            status = decodeText(parts[4]),
            location = decodeText(parts[5]),
            createdAt = decodeText(parts[6]),
            author = decodeText(parts[7]),
            note = decodeText(parts[8]),
            photos = photos,
        )
    }
    val snapshot = WorkSurfaceExportSnapshot(
        title = title,
        subtitle = subtitle,
        phase = phase,
        rows = rows,
    )

    val shareOutcome = when (shareOutcomeName) {
        "completed" -> WorkSurfaceExportResult.COMPLETED
        "cancelled" -> WorkSurfaceExportResult.CANCELLED
        "unavailable" -> WorkSurfaceExportResult.UNAVAILABLE
        else -> error("Unknown share outcome $shareOutcomeName")
    }

    val exportDir = if (unwritableDirectory) {
        File(caseDir, "blocked-export-dir").apply { writeText("not-a-directory") }
    } else {
        File(caseDir, "exports").apply { mkdirs() }
    }

    val shareCalls = mutableListOf<RecordedShare>()
    val launcher = object : WorkSurfaceShareLauncher {
        override suspend fun share(request: WorkSurfaceShareRequest): WorkSurfaceExportResult {
            val fileExists = request.file.isFile
            val payload = if (fileExists) request.file.readBytes() else byteArrayOf()
            if (payload.isNotEmpty()) outputFile.writeBytes(payload)
            shareCalls.add(
                RecordedShare(
                    format = when (request.format) {
                        WorkSurfaceExportFormat.PDF -> "pdf"
                        WorkSurfaceExportFormat.SPREADSHEET -> "spreadsheet"
                    },
                    extension = request.file.extension,
                    mimeType = request.mimeType,
                    fileExists = fileExists,
                    byteLength = payload.size,
                ),
            )
            return shareOutcome
        }
    }

    val exporter = AndroidWorkSurfaceExport(exportDir, launcher)
    val result = exportDocument(exporter, snapshot, formatName, cancelBeforeShare, outputFile)
    println("result\t$result")
    for (call in shareCalls) {
        println(
            listOf(
                "share",
                call.format,
                encodeText(call.extension),
                encodeText(call.mimeType),
                call.fileExists.toString(),
                call.byteLength.toString(),
            ).joinToString("\t"),
        )
    }
}
