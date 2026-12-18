import { createHash } from "node:crypto";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { crc32, createDeflateRaw as nativeDeflate } from "node:zlib";
type TCollectionRun = {
    id: string; device: [string, string, string]; status: string;
    result: [true, string] | [false, string, string, string];
    startedAt: string; finishedAt: string | null; elapsedSeconds: number;
};
type TFixture = { root: string; relative: string; text: string; fail: boolean };
type TConfiguration = { files: TFixture[]; compressionFailure: boolean };
let fixture: TConfiguration = { files: [], compressionFailure: false };
let observe: (kind: string, id: string) => void = () => {};
const configure = (value: TConfiguration, observer: typeof observe) => {
    fixture = value; observe = observer;
};
const Date = class extends globalThis.Date {
    constructor(value?: string | number) { super(value ?? "2026-01-02T03:04:05.000Z"); }
    static now() { return globalThis.Date.parse("2026-01-02T03:04:05.000Z"); }
};
const filesIn = async function* (root: string): AsyncGenerator<string> {
    for (const file of fixture.files) if (file.root === root) yield file.relative;
};
const fileContents = async function* (filename: string): AsyncGenerator<Buffer> {
    const file = fixture.files.find(value => path.join(value.root, value.relative) === filename);
    if (!file) throw new Error("fixture-missing-file");
    yield Buffer.from(file.text, "utf8");
    if (file.fail) throw new Error("fixture-content-failure");
};
const createDeflateRaw = () => fixture.compressionFailure
    ? new Transform({ transform(_chunk, _encoding, callback) {
        callback(new Error("fixture-compression-failure"));
    } })
    : nativeDeflate();

const FLAGS = 0x0808; // UTF-8 + trailing data descriptor.
const VERSION = 45;
const MAX32 = 0xffffffff;
type TEntry = { name: string; contents: AsyncIterable<Buffer>; modified: Date; recorded: (bytes: number, hash: string) => void };
type TArchivedFile = { path: string; bytes: number; sha256: string };

const zipDate = (date: Date) => {
    const year = Math.max(1980, Math.min(2107, date.getUTCFullYear()));
    return [(date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1),
        ((year - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate()] as const;
};

const zip = async function* (entries: AsyncIterable<TEntry>): AsyncGenerator<Buffer> {
    let offset = 0n;
    const directory: Buffer[] = [];
    for await (const entry of entries) {
        const name = Buffer.from(entry.name, "utf8");
        if (name.length > 65535) throw new Error("Archive filename is too long");
        const [time, date] = zipDate(entry.modified);
        const local = Buffer.alloc(30 + name.length + 20);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(VERSION, 4);
        local.writeUInt16LE(FLAGS, 6);
        local.writeUInt16LE(8, 8);
        local.writeUInt16LE(time, 10);
        local.writeUInt16LE(date, 12);
        local.writeUInt32LE(MAX32, 18);
        local.writeUInt32LE(MAX32, 22);
        local.writeUInt16LE(name.length, 26);
        local.writeUInt16LE(20, 28);
        name.copy(local, 30);
        local.writeUInt16LE(1, 30 + name.length);
        local.writeUInt16LE(16, 32 + name.length);
        const localOffset = offset;
        yield local;
        offset += BigInt(local.length);
        let checksum = 0;
        let bytes = 0n;
        let compressedBytes = 0n;
        const hash = createHash("sha256");
        const measured = async function* () {
            for await (const chunk of entry.contents) {
                bytes += BigInt(chunk.length);
                checksum = crc32(chunk, checksum);
                hash.update(chunk);
                yield chunk;
            }
        };
        const compressed = Readable.from(measured(), { objectMode: false }).compose(createDeflateRaw());
        for await (const chunk of compressed) {
            const buffer = Buffer.from(chunk);
            compressedBytes += BigInt(buffer.length);
            offset += BigInt(buffer.length);
            yield buffer;
        }
        observe("compression-complete", entry.name);
        entry.recorded(Number(bytes), hash.digest("hex"));
        const descriptor = Buffer.alloc(24);
        descriptor.writeUInt32LE(0x08074b50, 0);
        descriptor.writeUInt32LE(checksum, 4);
        descriptor.writeBigUInt64LE(compressedBytes, 8);
        descriptor.writeBigUInt64LE(bytes, 16);
        yield descriptor;
        offset += 24n;
        const central = Buffer.alloc(46 + name.length + 28);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(VERSION, 4);
        central.writeUInt16LE(VERSION, 6);
        central.writeUInt16LE(FLAGS, 8);
        central.writeUInt16LE(8, 10);
        central.writeUInt16LE(time, 12);
        central.writeUInt16LE(date, 14);
        central.writeUInt32LE(checksum, 16);
        central.writeUInt32LE(MAX32, 20);
        central.writeUInt32LE(MAX32, 24);
        central.writeUInt16LE(name.length, 28);
        central.writeUInt16LE(28, 30);
        central.writeUInt32LE(MAX32, 42);
        name.copy(central, 46);
        central.writeUInt16LE(1, 46 + name.length);
        central.writeUInt16LE(24, 48 + name.length);
        central.writeBigUInt64LE(bytes, 50 + name.length);
        central.writeBigUInt64LE(compressedBytes, 58 + name.length);
        central.writeBigUInt64LE(localOffset, 66 + name.length);
        directory.push(central);
        observe("central-built", entry.name);
    }
    const directoryOffset = offset;
    for (const record of directory) {
        yield record;
        offset += BigInt(record.length);
    }
    const end = Buffer.alloc(98);
    end.writeUInt32LE(0x06064b50, 0);
    end.writeBigUInt64LE(44n, 4);
    end.writeUInt16LE(VERSION, 12);
    end.writeUInt16LE(VERSION, 14);
    end.writeBigUInt64LE(BigInt(directory.length), 24);
    end.writeBigUInt64LE(BigInt(directory.length), 32);
    end.writeBigUInt64LE(offset - directoryOffset, 40);
    end.writeBigUInt64LE(directoryOffset, 48);
    end.writeUInt32LE(0x07064b50, 56);
    end.writeBigUInt64LE(offset, 64);
    end.writeUInt32LE(1, 72);
    end.writeUInt32LE(0x06054b50, 76);
    end.writeUInt16LE(65535, 84);
    end.writeUInt16LE(65535, 86);
    end.writeUInt32LE(MAX32, 88);
    end.writeUInt32LE(MAX32, 92);
    yield end;
};

const archiveEntries = async function* (runs: TCollectionRun[]): AsyncGenerator<TEntry> {
    const collections = [];
    for (const run of runs) {
        const files: TArchivedFile[] = [];
        if (run.status === "success" && run.result?.[0]) {
            const root = run.result[1];
            const title = run.device[1].replace(/[^a-zA-Z0-9_-]+/g, "_") || "device";
            for await (const relative of filesIn(root)) {
                // Backslashes are path separators to Windows ZIP readers.
                if (relative.includes("\\")) throw new Error("Collection contains a non-portable filename");
                const name = `${title}_${run.id}/logs/${relative}`;
                yield {
                    name, modified: new Date(run.finishedAt ?? Date.now()),
                    contents: fileContents(path.join(root, relative)),
                    recorded: (bytes, sha256) => files.push({ path: name, bytes, sha256 }),
                };
            }
        }
        collections.push({
            id: run.id, device: run.device[1], protocol: run.device[2],
            status: run.status, startedAt: run.startedAt, finishedAt: run.finishedAt,
            elapsedSeconds: run.elapsedSeconds,
            error: run.result?.[0] === false ? run.result[3] : null, files,
        });
    }
    const manifest = Buffer.from(JSON.stringify({
        schema: "swr.collection-export/1", createdAt: new Date().toISOString(),
        hashAlgorithm: "sha256", collections,
    }, null, 2) + "\n");
    yield { name: "manifest.json", modified: new Date(),
        contents: (async function* () { yield manifest; })(), recorded: () => {} };
};

export { configure, zip, archiveEntries };
