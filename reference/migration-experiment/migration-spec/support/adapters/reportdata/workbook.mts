import { unzipSync } from "fflate"
import { posix } from "node:path"
import { Failure } from "../../interfaces.mts"

const unescapeXml = (value: string) => value
  .replace(/&#x([0-9a-fA-F]+);/g, (_, digits: string) => String.fromCodePoint(Number.parseInt(digits, 16)))
  .replace(/&#([0-9]+);/g, (_, digits: string) => String.fromCodePoint(Number(digits)))
  .replaceAll("&apos;", "'").replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">")
  .replaceAll("&amp;", "&").replace(/_x([0-9a-fA-F]{4})_/g,
    (_, digits: string) => String.fromCharCode(Number.parseInt(digits, 16)))
const text = (value: string) => Array.from(value.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g),
  match => unescapeXml(match[1]!)).join("")
function attribute(tag: string, name: string) {
  const raw = new RegExp("\\s" + name + "=[\"']([^\"']*)[\"']").exec(tag)?.[1]
  return raw === undefined ? undefined : unescapeXml(raw)
}

// Only values referenced by the worksheet count. A stray label elsewhere
// in the workbook's shared string table is not evidence of a visible cell.
export function workbook(bytes: Uint8Array) {
  let files: ReturnType<typeof unzipSync>
  try {
    files = unzipSync(bytes)
  } catch (cause) {
    throw new Failure("Export is not a readable workbook", { cause })
  }
  const read = (name: string) => {
    const file = files[name]
    if (!file) throw new Failure("Workbook missing " + name)
    return new TextDecoder().decode(file)
  }
  const dictionary = files["xl/sharedStrings.xml"]
    ? Array.from(read("xl/sharedStrings.xml").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g), match => text(match[1]!))
    : []
  const paths = new Map<string, string>()
  for (const [tag] of read("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)) {
    const id = attribute(tag, "Id")
    const path = attribute(tag, "Target")
    if (id && path) paths.set(id, posix.resolve("/xl", path).slice(1))
  }
  return Array.from(read("xl/workbook.xml").matchAll(/<sheet\b[^>]*>/g), ([tag]) => {
    const name = attribute(tag, "name")
    const path = paths.get(attribute(tag, "r:id") ?? "")
    if (!name || !path) throw new Failure("Unresolved worksheet in workbook")
    const sheet = read(path)
    const cells = []
    for (const match of sheet.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const fields = match[1]!
      const body = match[2] ?? ""
      const type = attribute(fields, "t")
      const reference = attribute(fields, "r") ?? ""
      const raw = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1] ?? ""
      const value = type === "s" ? dictionary[Number(raw)] : type === "inlineStr" ? text(body) : unescapeXml(raw)
      if (value === undefined) throw new Failure("Cell " + reference + " uses an unknown shared string")
      const formula = /<f\b/.test(body)
      const numeric = !formula && (type === "n" || type === undefined) && raw !== "" && Number.isFinite(Number(raw))
      cells.push({ text: value, reference, formula, numeric, textCell: !formula && (type === "s" || type === "inlineStr" || type === "str") })
    }
    return { name, cells }
  })
}
