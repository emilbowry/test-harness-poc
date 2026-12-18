import { createHash } from "node:crypto"
import { crc32, deflateSync } from "node:zlib"

export const digest = (value: string | Buffer) => createHash("sha256").update(value).digest("hex")

// Small, distinct, valid image files make swapped evidence observable.
export function png(...pixels: [number] | [number, number, number]) {
  function integer(n: number) {
    const buffer = Buffer.alloc(4)
    buffer.writeUInt32BE(n)
    return buffer
  }
  function chunk(kind: string, data: Buffer) {
    const body = Buffer.concat([Buffer.from(kind), data])
    return Buffer.concat([integer(data.length), body, integer(crc32(body))])
  }
  const header = Buffer.concat([integer(1), integer(1), Buffer.from([8, pixels.length === 1 ? 0 : 2, 0, 0, 0])])
  const bytes = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.from([0, ...pixels]))), chunk("IEND", Buffer.alloc(0))])
  return [digest(bytes), bytes.toString("base64")] as const
}

export const photo = (grey: number) => png(grey)[1]
