import fs from "node:fs";
import zlib from "node:zlib";

/**
 * Random access into a zip that stays on disk.
 *
 * The template pack is 600 MB and 6,000 entries. Extracting it takes minutes, and a person who pressed
 * a button and watched a bar crawl at six files a second closes the app. So the pack is never extracted:
 * the zip is read where it sits. The central directory at the end of the file says where every entry
 * lives, and one entry costs one small read plus an inflate, which is what a page needs to show a photo.
 *
 * Only what a normal zip carries is handled: no ZIP64, no encryption. The pack is built by our own
 * script, so that is a property of the file, not a guess.
 */

export type ZipEntry = {
  name: string;
  method: number;
  compressedSize: number;
  size: number;
  localOffset: number;
};

const EOCD = 0x06054b50;
const CEN = 0x02014b50;
const LOC = 0x04034b50;

export class ZipFile {
  private constructor(
    private readonly fd: number,
    private readonly entries: Map<string, ZipEntry>,
  ) {}

  /** Reads the central directory. One open, one scan, and the archive is ready to answer for entries. */
  static open(file: string): ZipFile {
    const fd = fs.openSync(file, "r");
    try {
      const stat = fs.fstatSync(fd);
      const tailLength = Math.min(stat.size, 66_000);
      const tail = Buffer.alloc(tailLength);
      fs.readSync(fd, tail, 0, tailLength, stat.size - tailLength);
      let eocd = -1;
      for (let i = tail.length - 22; i >= 0; i--) {
        if (tail.readUInt32LE(i) === EOCD) {
          eocd = i;
          break;
        }
      }
      if (eocd < 0) throw new Error("that zip has no central directory");
      const count = tail.readUInt16LE(eocd + 10);
      const cdSize = tail.readUInt32LE(eocd + 12);
      const cdOffset = tail.readUInt32LE(eocd + 16);
      if (count === 0xffff || cdOffset === 0xffffffff) throw new Error("this zip needs ZIP64, which the pack never produces");
      const cd = Buffer.alloc(cdSize);
      fs.readSync(fd, cd, 0, cdSize, cdOffset);
      const entries = new Map<string, ZipEntry>();
      let at = 0;
      for (let i = 0; i < count; i++) {
        if (cd.readUInt32LE(at) !== CEN) break;
        const method = cd.readUInt16LE(at + 10);
        const compressedSize = cd.readUInt32LE(at + 20);
        const size = cd.readUInt32LE(at + 24);
        const nameLength = cd.readUInt16LE(at + 28);
        const extraLength = cd.readUInt16LE(at + 30);
        const commentLength = cd.readUInt16LE(at + 32);
        const localOffset = cd.readUInt32LE(at + 42);
        const name = cd.toString("utf8", at + 46, at + 46 + nameLength);
        entries.set(name, { name, method, compressedSize, size, localOffset });
        at += 46 + nameLength + extraLength + commentLength;
      }
      return new ZipFile(fd, entries);
    } catch (error) {
      fs.closeSync(fd);
      throw error;
    }
  }

  has(name: string): boolean {
    return this.entries.has(name);
  }

  entry(name: string): ZipEntry | null {
    return this.entries.get(name) ?? null;
  }

  names(): string[] {
    return [...this.entries.keys()];
  }

  /** One entry's bytes, inflated. The local header is read first because the central directory does
   *  not carry the length of the local header's own name and extra fields. */
  read(name: string): Buffer {
    const entry = this.entries.get(name);
    if (!entry) throw new Error(`no entry ${name} in the pack`);
    const header = Buffer.alloc(30);
    fs.readSync(this.fd, header, 0, 30, entry.localOffset);
    if (header.readUInt32LE(0) !== LOC) throw new Error(`entry ${name} does not point at a local header`);
    const nameLength = header.readUInt16LE(26);
    const extraLength = header.readUInt16LE(28);
    const start = entry.localOffset + 30 + nameLength + extraLength;
    const raw = Buffer.alloc(entry.compressedSize);
    if (entry.compressedSize > 0) fs.readSync(this.fd, raw, 0, entry.compressedSize, start);
    if (entry.method === 0) return raw;
    if (entry.method === 8) return zlib.inflateRawSync(raw);
    throw new Error(`entry ${name} uses compression method ${entry.method}, which the pack never produces`);
  }

  close(): void {
    fs.closeSync(this.fd);
  }
}
