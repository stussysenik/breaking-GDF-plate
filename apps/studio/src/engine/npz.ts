// A minimal npz reader: a zip of .npy arrays, parsed in the page itself.
// Only the dtypes the take ships (float64, uint8, UTF-32 strings) are read;
// anything else is refused by name, never guessed.

export class NpzError extends Error {
  readonly field: string;

  constructor(field: string, detail: string) {
    super(`npz refused: ${field} ${detail}`);
    this.name = "NpzError";
    this.field = field;
  }
}

export type Npy = { descr: string; shape: number[]; data: Float64Array | Uint8Array | string[] };

const u16 = (b: Uint8Array, at: number) => b[at] | (b[at + 1] << 8);
const u32 = (b: Uint8Array, at: number) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;
const text = (b: Uint8Array, at: number, len: number) => new TextDecoder().decode(b.subarray(at, at + len));

const inflate = async (raw: Uint8Array): Promise<Uint8Array> => {
  const body = raw.slice().buffer as ArrayBuffer;
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

// The end-of-central-directory record sits in the last 64 KB; entries are read
// from the central directory, never from the local headers' guesswork.
export const readNpz = async (bytes: Uint8Array): Promise<Map<string, Uint8Array>> => {
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (u32(bytes, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new NpzError("archive", "has no end-of-central-directory record");
  const entries = u16(bytes, eocd + 10);
  let at = u32(bytes, eocd + 16);
  const out = new Map<string, Uint8Array>();
  for (let n = 0; n < entries; n++) {
    if (u32(bytes, at) !== 0x02014b50) throw new NpzError(`entry ${n}`, "has a bad central-directory signature");
    const method = u16(bytes, at + 10);
    const packed = u32(bytes, at + 20);
    const nameLen = u16(bytes, at + 28);
    const extraLen = u16(bytes, at + 30);
    const commentLen = u16(bytes, at + 32);
    const local = u32(bytes, at + 42);
    const name = text(bytes, at + 46, nameLen);
    const start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
    const raw = bytes.subarray(start, start + packed);
    if (method === 0) out.set(name, raw);
    else if (method === 8) out.set(name, await inflate(raw));
    else throw new NpzError(name, `uses compression method ${method}; only stored and deflate are read`);
    at += 46 + nameLen + extraLen + commentLen;
  }
  return out;
};

const shapeOf = (header: string): number[] => {
  const m = /'shape':\s*\(([^)]*)\)/.exec(header);
  if (!m) throw new NpzError("npy header", "has no shape");
  return m[1]
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .map(Number);
};

export const readNpy = (bytes: Uint8Array): Npy => {
  if (bytes.length < 10 || bytes[0] !== 0x93 || text(bytes, 1, 5) !== "NUMPY") throw new NpzError("npy", "has no NUMPY magic");
  const major = bytes[6];
  const headerLen = major === 1 ? u16(bytes, 8) : u32(bytes, 8);
  const headerAt = major === 1 ? 10 : 12;
  const header = text(bytes, headerAt, headerLen);
  const descr = /'descr':\s*'([^']+)'/.exec(header)?.[1];
  if (!descr) throw new NpzError("npy header", "has no descr");
  if (/'fortran_order':\s*True/.test(header)) throw new NpzError("npy header", "is Fortran-ordered; only C order is read");
  if (descr.startsWith(">")) throw new NpzError("npy descr", `${descr} is big-endian`);
  const shape = shapeOf(header);
  const count = shape.reduce((a, b) => a * b, 1);
  const payload = bytes.subarray(headerAt + headerLen);
  const aligned = (n: number): ArrayBuffer => {
    const copy = payload.slice(0, n).buffer as ArrayBuffer;
    return copy;
  };
  if (descr.endsWith("f8")) {
    if (payload.length < count * 8) throw new NpzError("npy payload", `has ${payload.length} bytes, needs ${count * 8}`);
    return { descr, shape, data: new Float64Array(aligned(count * 8)) };
  }
  if (descr.endsWith("u1") || descr === "|u1") {
    if (payload.length < count) throw new NpzError("npy payload", `has ${payload.length} bytes, needs ${count}`);
    return { descr, shape, data: payload.slice(0, count) };
  }
  if (descr.includes("U")) {
    const width = Number(descr.replace(/[^0-9]/g, ""));
    const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
    const chars: string[] = [];
    for (let i = 0; i < count; i++) {
      let s = "";
      for (let c = 0; c < width; c++) {
        const code = view.getUint32((i * width + c) * 4, true);
        if (code === 0) break;
        s += String.fromCodePoint(code);
      }
      chars.push(s);
    }
    return { descr, shape, data: chars };
  }
  throw new NpzError("npy descr", `${descr} is not read (float64, uint8 and UTF-32 only)`);
};
