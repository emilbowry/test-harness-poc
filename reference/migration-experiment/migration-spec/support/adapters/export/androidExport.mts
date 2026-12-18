import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { defineAdapter } from "../../adapter.mts"
import {
  androidExport,
  sharedReport,
  type AndroidExportInput,
  type AndroidExportOutput,
  type PdfInspection,
  type ShareInvocation,
  type WorkbookInspection,
} from "../../contracts/androidExport.mts"
import { Blocked, BuildError, Failure, required } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { surfaceObserver } from "./filteredSurface.mts"
import { inspectWorkbook } from "./workbook.mts"

const harnessDir = resolve(import.meta.dirname, "../../native/android/export")

const encodeBase64 = (value: string) => Buffer.from(value, "utf8").toString("base64")
const decodeBase64 = (value: string) => Buffer.from(value, "base64").toString("utf8")

function compileAndroidExport(operations: Operations, stage: string) {
  const native = operations.nativeBindings()
  if (native.scope !== "Android") throw new BuildError("Android export adapter requires Android scope")

  const kotlinSources = new Set<string>()
  for (const { source, symbol } of native.commands) {
    if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(symbol)) throw new BuildError("Invalid platform binding " + symbol)
    const content = readFileSync(source, "utf8")
    if (!new RegExp("\\b" + symbol + "\\b").test(content)) {
      throw new Failure("Missing platform operation " + symbol)
    }
    if (source.endsWith(".swift")) continue
    if (!source.endsWith(".kt")) throw new BuildError("Unexpected Android export source " + source)
    kotlinSources.add(source)
  }
  if (kotlinSources.size === 0) throw new BuildError("No Android Kotlin export sources configured")

  const home = process.env.MIGRATION_KOTLIN_HOME
  if (!home) throw new Blocked("The migration Kotlin toolchain is unavailable")
  const coroutine = join(home, "lib/kotlinx-coroutines-core-jvm.jar")
  if (!existsSync(coroutine)) throw new Blocked("Kotlin coroutines are unavailable")

  const jar = join(stage, "export-observer.jar")
  const jvm = ["-J-Duser.home=" + stage, "-J-Djava.io.tmpdir=" + stage]
  const compile = spawnSync(
    join(home, "bin/kotlinc"),
    [...jvm, "-classpath", coroutine, ...kotlinSources,
      ...readdirSync(harnessDir).filter(file => file.endsWith(".kt") &&
        file !== (native.commands.some(op => op.alias === "renderPdf") ? "Share.kt" : "RenderPdf.kt"))
        .map(file => join(harnessDir, file)), "-d", jar],
    {
      cwd: stage,
      env: process.env,
      encoding: "utf8",
      timeout: 120_000,
      maxBuffer: 8 * 1024 * 1024,
    },
  )
  if (compile.error && "code" in compile.error && compile.error.code === "ENOENT") {
    throw new Blocked("Unavailable compiler kotlinc")
  }
  if (compile.error || compile.status !== 0) {
    throw new BuildError(compile.error?.message || compile.stderr.trim() || compile.stdout.trim())
  }
  const runner = existsSync(join(home, "bin/kotlinr")) ? "kotlinr" : "kotlin"
  return {
    tool: join(home, "bin", runner),
    args: [...jvm, "-classpath", jar + ":" + coroutine, "com.visaris.inspect.ObserveExportKt"],
  }
}

function serializeInput(input: AndroidExportInput): string {
  const { snapshot, mode } = input
  const lines: string[] = [
    mode.kind,
    mode.kind === "export" ? mode.format : mode.kind === "renderWorkbook" ? "spreadsheet" : "pdf",
    mode.kind === "export" ? mode.shareOutcome : "completed",
    mode.kind === "export" ? String(mode.unwritableDirectory) : "false",
    mode.kind === "export" ? String(mode.cancelBeforeShare) : "false",
    encodeBase64(snapshot.title),
    encodeBase64(snapshot.subtitle),
    encodeBase64(snapshot.phase),
    String(snapshot.rows.length),
  ]
  for (const row of snapshot.rows) {
    lines.push(
      [
        encodeBase64(row.item),
        String(row.quantity),
        encodeBase64(row.phase),
        encodeBase64(row.severity),
        encodeBase64(row.status),
        encodeBase64(row.location),
        encodeBase64(row.createdAt),
        encodeBase64(row.author),
        encodeBase64(row.note),
        String(row.photos.length),
      ].join("\t"),
    )
    for (const photo of row.photos) {
      lines.push(photo)
    }
  }
  return lines.join("\n") + "\n"
}

// Poppler decodes drawn images, including compressed objects. The fixtures use
// solid colours so a logo or a repeated image cannot stand in for another photo.
function imageColours(pdf: Buffer, directory: string): PdfInspection["imageColours"] {
  const extracted = spawnSync("pdfimages", ["-", join(directory, "image")], { input: pdf })
  if (extracted.error?.message.includes("ENOENT")) throw new Blocked("PDF image decoder is unavailable")
  if (extracted.error) throw extracted.error
  if (extracted.status !== 0) throw new Failure("Unreadable PDF images")
  const colours: PdfInspection["imageColours"] = []
  for (const file of readdirSync(directory).filter(name => /^image-\d+\.p[pg]m$/.test(name))) {
    const data = readFileSync(join(directory, file))
    const header = /^P([56])\s+(\d+)\s+(\d+)\s+255\s/.exec(data.subarray(0, 128).toString("latin1"))
    if (!header) throw new Failure("Invalid extracted image")
    const channels = header[1] === "5" ? 1 : 3
    const pixels = data.subarray(header[0].length)
    if (!pixels.length || pixels.length !== Number(header[2]) * Number(header[3]) * channels) {
      throw new Failure("Incomplete extracted image")
    }
    const first: [number, number, number] = [pixels[0]!, pixels[1 % channels]!, pixels[2 % channels]!]
    if (pixels.every((value, index) => Math.abs(value - first[index % channels]!) <= 8)) colours.push(first)
  }
  return colours
}

export function inspectPdf(bytes: Buffer, directory: string): PdfInspection {
  const validHeader = bytes.subarray(0, 5).toString("ascii") === "%PDF-"
  if (!validHeader) {
    throw new Failure("Android PDF export does not begin with a valid %PDF- header")
  }
  const extracted = spawnSync("pdftotext", ["-raw", "-enc", "UTF-8", "-", "-"], {
    input: bytes,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  })
  if (extracted.error?.message.includes("ENOENT")) {
    throw new Blocked("PDF text extraction is unavailable")
  }
  if (extracted.error) throw extracted.error
  if (extracted.status !== 0) {
    throw new Failure("Unreadable Android export PDF — " + extracted.stderr)
  }
  const trimmed = extracted.stdout.replace(/\f\s*$/, "")
  const pages =
    trimmed.length === 0
      ? []
      : trimmed.split("\f").map(page => page.replace(/\s+/gu, " ").trim())
  return {
    validHeader,
    pageCount: pages.length,
    pages,
    text: pages.join(" ").replace(/\s+/gu, " ").trim(),
    imageColours: imageColours(bytes, directory),
  }
}

const allowedResults = new Set<AndroidExportOutput["result"]>([
  "completed",
  "cancelled",
  "unavailable",
  "invalidPhoto",
  "coroutineCancelled",
])

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const stage = mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "android-export-"))
  try {
    const { tool, args } = compileAndroidExport(operations, stage)
    function render(input: AndroidExportInput): AndroidExportOutput {
      const caseDir = mkdtempSync(join(stage, "case-"))
      const run = spawnSync(tool, [...args, caseDir], {
        cwd: caseDir,
        env: { ...process.env, HOME: caseDir, TMPDIR: caseDir, TZ: "UTC" },
        input: serializeInput(input),
        encoding: "utf8",
        timeout: 30_000,
        maxBuffer: 16 * 1024 * 1024,
      })
      if (run.error) throw run.error
      if (run.status !== 0) {
        const message = run.stderr.trim() || run.stdout.trim() || "Android export observer stopped"
        if (message.includes("kotlin.NotImplementedError")) throw new Failure(message)
        throw new Error(message)
      }

      const lines = run.stdout.trim().split(/\r?\n/).filter(Boolean)
      let resultValue: AndroidExportOutput["result"] | undefined
      let errorMessage: string | undefined
      const shareCalls: ShareInvocation[] = []

      for (const line of lines) {
        const parts = line.split("\t")
        if (parts[0] === "result") {
          const candidate = parts[1] as AndroidExportOutput["result"] | undefined
          if (!candidate || !allowedResults.has(candidate)) {
            throw new Failure("Unexpected export result: " + line)
          }
          resultValue = candidate
          if (parts[2] !== undefined) errorMessage = decodeBase64(parts[2])
        } else if (parts[0] === "share") {
          const format = parts[1]
          if (format !== "pdf" && format !== "spreadsheet") {
            throw new Failure("Unexpected share format: " + line)
          }
          shareCalls.push({
            format,
            extension: decodeBase64(parts[2] ?? ""),
            mimeType: decodeBase64(parts[3] ?? ""),
            fileExists: parts[4] === "true",
            byteLength: Number(parts[5] ?? "0"),
          })
        }
      }

      if (resultValue === undefined) {
        throw new Failure("Android export observer produced no result")
      }

      const outputPath = join(caseDir, "output.bin")
      let pdf: PdfInspection | undefined
      let workbook: WorkbookInspection | undefined
      if (existsSync(outputPath)) {
        const bytes = readFileSync(outputPath)
        if (input.mode.kind === "renderPdf" || (input.mode.kind === "export" && input.mode.format === "pdf")) {
          pdf = inspectPdf(bytes, caseDir)
        } else if (
          input.mode.kind === "renderWorkbook" ||
          (input.mode.kind === "export" && input.mode.format === "spreadsheet")
        ) {
          workbook = inspectWorkbook(bytes)
        }
      }

      return {
        result: resultValue,
        ...(errorMessage !== undefined ? { errorMessage } : {}),
        shareCalls,
        ...(pdf !== undefined ? { pdf } : {}),
        ...(workbook !== undefined ? { workbook } : {}),
      }
    }
    if (name === sharedReport.name) {
      const observeSurface = surfaceObserver(operations)
      return await defineAdapter(sharedReport, input => {
        const surface = observeSurface(input)
        const report = render({ snapshot: surface.snapshot, mode: {
          kind: "export", format: surface.format, shareOutcome: "completed",
          unwritableDirectory: false, cancelBeforeShare: false,
        } })
        return { ...report, surface }
      })(name, inputs, operations)
    }
    return await defineAdapter(androidExport, render)(name, inputs, operations)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}
