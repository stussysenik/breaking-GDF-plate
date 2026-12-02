function crc32(bytes) {
  let c = ~0 >>> 0;
  for (let i=0;i<bytes.length;i++) { c ^= bytes[i]; for (let k=0;k<8;k++) c = (c>>>1) ^ (0xedb88320 & -(c&1)); }
  return (~c) >>> 0;
}
function u16(n){ return [n&255,(n>>8)&255]; }
function u32(n){ return [n&255,(n>>8)&255,(n>>16)&255,(n>>24)&255]; }
function strBytes(s){ return [...s].map(c=>c.charCodeAt(0)); }

export async function buildZip(files) {
  // files: [{name, data: Uint8Array}]
  const local = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = strBytes(f.name);
    const data = f.data;
    const crc = crc32(data);
    const localHdr = [0x50,0x4b,0x03,0x04,20,0,0,0,0,0,0,0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...name];
    local.push(new Uint8Array(localHdr), data);
    const centralHdr = [0x50,0x4b,0x01,0x02,20,0,20,0,0,0,0,0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), 0,0,0,0, ...u32(0), ...u32(offset), ...name];
    central.push(new Uint8Array(centralHdr));
    offset += localHdr.length + data.length;
  }
  const centralSize = central.reduce((n,b)=>n+b.length,0);
  const end = new Uint8Array([0x50,0x4b,0x05,0x06,0,0,0,0,...u16(files.length),...u16(files.length),...u32(centralSize),...u32(offset),0,0]);
  const blob = new Blob([...local, ...central, end], { type: 'application/zip' });
  return blob;
}
