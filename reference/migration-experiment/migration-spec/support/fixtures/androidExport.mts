import type {
  AndroidExportInput,
  ExportRow,
  ExportSnapshot,
  ShareOutcome,
} from "../contracts/androidExport.mts"
import { populated } from "./placement.mts"
import { png } from "./media.mts"

function row(overrides: Partial<ExportRow> = {}): ExportRow {
  return {
    item: "Door seal",
    quantity: 1,
    phase: "Initial inspection",
    severity: "High",
    status: "Saved",
    location: "Grid 3",
    createdAt: "2026-09-18T14:35:00Z",
    author: "A. Patel",
    note: "Crack along lower edge",
    photos: [],
    ...overrides,
  }
}

function baseSnapshot(rows: ExportRow[], overrides: Partial<ExportSnapshot> = {}): ExportSnapshot {
  return {
    title: "Fleet 41 · Unit 02145 · Car C41",
    subtitle: "Side: Inside · Area: Interior - Saloon",
    phase: "Verification",
    rows,
    ...overrides,
  }
}

export function* unfilteredExports() {
  for (const format of ["pdf", "spreadsheet"] as const) {
    const scene = populated()
    const visible = scene.findings[0]!.id
    const pending = scene.findings[1]!.id
    yield { input: { scene, visible, pending, submittedAt: "2026-11-15T09:06:00Z", format } }
  }
}

export function* pdfDocuments(): Generator<{
  input: AndroidExportInput
  expectEmptyNotice: boolean
  expectMultiplePages: boolean
}> {
  // Standard multi-row snapshot with integer and decimal quantities
  yield {
    expectEmptyNotice: false,
    expectMultiplePages: false,
    input: {
      snapshot: baseSnapshot([
        row({
          item: "Coupler guard plate",
          quantity: 2,
          phase: "Initial inspection",
          severity: "High",
          status: "Saved",
          location: "Grid 2",
          createdAt: "2026-09-18T08:20:00Z",
          author: "N. Brooks",
          note: "Bent corner flange requires straightening",
        }),
        row({
          item: "Floor tread strip",
          quantity: 1.5,
          phase: "Remediation",
          severity: "Medium",
          status: "Pending",
          location: "Grid 7",
          createdAt: "2026-09-18T13:45:00Z",
          author: "K. Novak",
          note: "Lifting seam near vestibule doorway",
        }),
      ]),
      mode: { kind: "renderPdf" },
    },
  }

  // Empty workflow snapshot
  yield {
    expectEmptyNotice: true,
    expectMultiplePages: false,
    input: {
      snapshot: baseSnapshot([], {
        title: "Fleet 41 · Unit 02145 · Car C86",
        subtitle: "Side: Outside · Area: Underframe",
        phase: "Initial inspection",
      }),
      mode: { kind: "renderPdf" },
    },
  }

  // Long list requiring pagination across multiple pages
  const manyRows: ExportRow[] = Array.from({ length: 28 }, (_, index) =>
    row({
      item: `Pagination finding ${index + 1}`,
      quantity: index + 1,
      phase: index % 2 === 0 ? "Initial inspection" : "Verification",
      severity: index % 3 === 0 ? "High" : index % 3 === 1 ? "Medium" : "Low",
      status: index % 4 === 0 ? "Pending" : "Saved",
      location: `Grid ${(index % 8) + 1}`,
      createdAt: `2026-09-18T10:${String(index).padStart(2, "0")}:00Z`,
      author: `Inspector ${index + 1}`,
      note: `Detailed multi-line inspection note for item ${index + 1} recorded during full-car walkthrough verification.`,
    }),
  )
  yield {
    expectEmptyNotice: false,
    expectMultiplePages: true,
    input: {
      snapshot: baseSnapshot(manyRows, {
        title: "Fleet 90 · Unit 09012 · Car C03",
        subtitle: "Side: Inside · Area: Full Saloon",
        phase: "Final verification",
      }),
      mode: { kind: "renderPdf" },
    },
  }
}

export function* pdfPhotographs(): Generator<{
  input: AndroidExportInput
  valid: boolean
  expectedColours: [number, number, number][]
}> {
  const validRed = png(220, 40, 40)[1]
  const validBlue = png(30, 80, 210)[1]
  const validGrey = png(128)[1]
  const corruptText = Buffer.from("definitely-not-a-png-or-jpeg-image", "utf8").toString("base64")
  const truncatedPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString("base64")

  // Single valid PNG photograph
  yield {
    valid: true,
    expectedColours: [[220, 40, 40]],
    input: {
      snapshot: baseSnapshot([
        row({ item: "Window gasket", photos: [validRed], note: "Photo evidence attached" }),
      ]),
      mode: { kind: "renderPdf" },
    },
  }

  // Multiple valid photographs across rows
  yield {
    valid: true,
    expectedColours: [[220, 40, 40], [30, 80, 210], [128, 128, 128]],
    input: {
      snapshot: baseSnapshot([
        row({ item: "Pantograph insulator", photos: [validRed, validBlue], note: "Two angles captured" }),
        row({ item: "Horn cover", photos: [validGrey], note: "Single angle captured" }),
      ]),
      mode: { kind: "renderPdf" },
    },
  }

  // Corrupt text bytes in photograph
  yield {
    valid: false,
    expectedColours: [],
    input: {
      snapshot: baseSnapshot([
        row({ item: "Corrupt photo item", photos: [corruptText], note: "Contains unreadable image bytes" }),
      ]),
      mode: { kind: "renderPdf" },
    },
  }

  // Valid photo mixed with truncated invalid PNG header
  yield {
    valid: false,
    expectedColours: [],
    input: {
      snapshot: baseSnapshot([
        row({ item: "Mixed photo item", photos: [validRed, truncatedPng], note: "Second photo is truncated" }),
      ]),
      mode: { kind: "renderPdf" },
    },
  }
}

export function* workbookExports(): Generator<{
  input: AndroidExportInput
  formulaTexts: readonly string[]
}> {
  const formulaTexts = [
    "=SUM(A1:A5)",
    "+cmd|' /C calc'!A0",
    "-2+3+cmd|' /C calc'!A0",
    "@SUM(1+1)*cmd|' /C calc'!A0",
  ] as const

  yield {
    formulaTexts,
    input: {
      snapshot: baseSnapshot(
        [
          row({
            item: formulaTexts[0],
            quantity: 2,
            phase: "Defect discovery",
            severity: "High",
            status: "Saved",
            location: "Grid 2",
            createdAt: "2026-09-18T08:00:00Z",
            author: "L. Diaz",
            note: formulaTexts[1],
          }),
          row({
            item: "Handrail bracket",
            quantity: 4,
            phase: "Depot rectification",
            severity: "Medium",
            status: "Pending",
            location: "Grid 5",
            createdAt: "2026-09-18T09:30:00Z",
            author: formulaTexts[2],
            note: formulaTexts[3],
          }),
          row({
            item: "Cab wiper blade",
            quantity: 1,
            phase: "Sign-off audit",
            severity: "Low",
            status: "Saved",
            location: "Grid 8",
            createdAt: "2026-09-18T11:15:00Z",
            author: "T. Hughes",
            note: "Replaced and checked cleanly",
          }),
        ],
        {
          title: "Fleet 41 · Unit 02145 · Car C41",
          subtitle: "Side: Inside · Area: Cab",
          phase: "Sign-off audit",
        },
      ),
      mode: { kind: "renderWorkbook" },
    },
  }
}

export function* shareOutcomes(): Generator<{
  input: AndroidExportInput
  expectedResult: "completed" | "cancelled" | "unavailable" | "coroutineCancelled"
  expectShareLaunch: boolean
}> {
  const snapshot = baseSnapshot([
    row({ item: "Seat armrest", note: "Export bridge outcome verification" }),
  ])

  for (const format of ["pdf", "spreadsheet"] as const) {
    for (const shareOutcome of ["completed", "cancelled", "unavailable"] as ShareOutcome[]) {
      yield {
        expectedResult: shareOutcome,
        expectShareLaunch: true,
        input: {
          snapshot,
          mode: {
            kind: "export",
            format,
            shareOutcome,
            unwritableDirectory: false,
            cancelBeforeShare: false,
          },
        },
      }
    }

    // Cannot write exported file -> unavailable, never launches share
    yield {
      expectedResult: "unavailable",
      expectShareLaunch: false,
      input: {
        snapshot,
        mode: {
          kind: "export",
          format,
          shareOutcome: "completed",
          unwritableDirectory: true,
          cancelBeforeShare: false,
        },
      },
    }

    // Coroutine cancelled before launching share -> honours cancellation, never launches share
    yield {
      expectedResult: "coroutineCancelled",
      expectShareLaunch: false,
      input: {
        snapshot,
        mode: {
          kind: "export",
          format,
          shareOutcome: "completed",
          unwritableDirectory: false,
          cancelBeforeShare: true,
        },
      },
    }
  }
}
