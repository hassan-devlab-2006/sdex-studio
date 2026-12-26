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
const MAX_CENTRAL_DIRECTORY_BYTES = 64_000_000;
const MAX_ZIP_ENTRIES = 200_000;
const MAX_ENTRY_BYTES = 256_000_000;
const MAX_COMPRESSED_ENTRY_BYTES = 270_000_000;

function readExactly(fd: number, buffer: Buffer, position: number): void {
  let read = 0;
  while (read < buffer.length) {
    const count = fs.readSync(fd, buffer, read, buffer.length - read, position + read);
    if (count === 0) throw new Error("the zip ended before its directory or member data did");
    read += count;
  }
}

export class ZipFile {
  private constructor(
    private readonly fd: number,
    private readonly entries: Map<string, ZipEntry>,
    private readonly fileSize: number,
    private readonly centralDirectoryOffset: number,
  ) {}

  /** Reads the central directory. One open, one scan, and the archive is ready to answer for entries. */
  static open(file: string): ZipFile {
    const fd = fs.openSync(file, "r");
    try {
      const stat = fs.fstatSync(fd);
      const tailLength = Math.min(stat.size, 66_000);
      const tail = Buffer.alloc(tailLength);
      if (tailLength) readExactly(fd, tail, stat.size - tailLength);
      let eocd = -1;
      for (let i = tail.length - 22; i >= 0; i--) {
        if (tail.readUInt32LE(i) === EOCD && i + 22 + tail.readUInt16LE(i + 20) === tail.length) {
          eocd = i;
          break;
        }
      }
      if (eocd < 0) throw new Error("that zip has no central directory");
      const disk = tail.readUInt16LE(eocd + 4);
      const directoryDisk = tail.readUInt16LE(eocd + 6);
      const diskCount = tail.readUInt16LE(eocd + 8);
      const count = tail.readUInt16LE(eocd + 10);
      const cdSize = tail.readUInt32LE(eocd + 12);
      const cdOffset = tail.readUInt32LE(eocd + 16);
      const eocdOffset = stat.size - tailLength + eocd;
      if (disk !== 0 || directoryDisk !== 0 || diskCount !== count) throw new Error("multi-disk zips are not supported");
      if (count === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) throw new Error("this zip needs ZIP64, which the pack never produces");
      if (count > MAX_ZIP_ENTRIES || cdSize > MAX_CENTRAL_DIRECTORY_BYTES) throw new Error("the zip directory exceeds its limit");
      if (cdOffset > stat.size || cdSize > stat.size - cdOffset || cdOffset + cdSize > eocdOffset) {
        throw new Error("the central directory points outside the zip file");
      }
      const cd = Buffer.alloc(cdSize);
      if (cdSize) readExactly(fd, cd, cdOffset);
      const entries = new Map<string, ZipEntry>();
      let at = 0;
      for (let i = 0; i < count; i++) {
        if (at + 46 > cd.length || cd.readUInt32LE(at) !== CEN) throw new Error("the central directory contains a malformed entry");
        const method = cd.readUInt16LE(at + 10);
        const compressedSize = cd.readUInt32LE(at + 20);
        const size = cd.readUInt32LE(at + 24);
        const nameLength = cd.readUInt16LE(at + 28);
        const extraLength = cd.readUInt16LE(at + 30);
        const commentLength = cd.readUInt16LE(at + 32);
        const diskStart = cd.readUInt16LE(at + 34);
        const localOffset = cd.readUInt32LE(at + 42);
        const end = at + 46 + nameLength + extraLength + commentLength;
        if (end > cd.length) throw new Error("a central-directory entry extends beyond the directory");
        if (compressedSize === 0xffffffff || size === 0xffffffff || localOffset === 0xffffffff || diskStart !== 0) {
          throw new Error("this zip needs ZIP64 or multiple disks, which the pack never produces");
        }
        if (size > MAX_ENTRY_BYTES || compressedSize > MAX_COMPRESSED_ENTRY_BYTES) throw new Error("a zip member exceeds its size limit");
        if (localOffset + 30 > cdOffset) throw new Error("a local header points outside the member-data area");
        const name = cd.toString("utf8", at + 46, at + 46 + nameLength);
        if (!name || entries.has(name)) throw new Error("the zip contains an empty or duplicate member name");
        entries.set(name, { name, method, compressedSize, size, localOffset });
        at = end;
      }
      if (at !== cd.length) throw new Error("the central directory has unexpected trailing data");
      return new ZipFile(fd, entries, stat.size, cdOffset);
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
    if (entry.size > MAX_ENTRY_BYTES || entry.compressedSize > MAX_COMPRESSED_ENTRY_BYTES) throw new Error(`entry ${name} exceeds its size limit`);
    if (entry.localOffset + 30 > this.centralDirectoryOffset) throw new Error(`entry ${name} has an invalid local-header offset`);
    const header = Buffer.alloc(30);
    readExactly(this.fd, header, entry.localOffset);
    if (header.readUInt32LE(0) !== LOC) throw new Error(`entry ${name} does not point at a local header`);
    if (header.readUInt16LE(8) !== entry.method) throw new Error(`entry ${name} has different compression methods in its headers`);
    const nameLength = header.readUInt16LE(26);
    const extraLength = header.readUInt16LE(28);
    const start = entry.localOffset + 30 + nameLength + extraLength;
    if (start > this.centralDirectoryOffset || entry.compressedSize > this.centralDirectoryOffset - start || start + entry.compressedSize > this.fileSize) {
      throw new Error(`entry ${name} extends beyond the member-data area`);
    }
    const raw = Buffer.alloc(entry.compressedSize);
    if (entry.compressedSize > 0) readExactly(this.fd, raw, start);
    let output: Buffer;
    if (entry.method === 0) output = raw;
    else if (entry.method === 8) output = zlib.inflateRawSync(raw, { maxOutputLength: Math.max(1, entry.size) });
    else throw new Error(`entry ${name} uses compression method ${entry.method}, which the pack never produces`);
    if (output.length !== entry.size) throw new Error(`entry ${name} does not match its declared uncompressed size`);
    return output;
  }

  close(): void {
    fs.closeSync(this.fd);
  }
}
