// Minimal ZIP writer: stored (uncompressed) entries, no ZIP64, no encryption.
// Images are already compressed, so storing them costs nothing in size.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Fixed-size little-endian record: fields = [[offset, size, value], ...].
function record(length, fields) {
  const view = new DataView(new ArrayBuffer(length));
  for (const [offset, size, value] of fields) {
    if (size === 2) view.setUint16(offset, value, true); else view.setUint32(offset, value, true);
  }
  return new Uint8Array(view.buffer);
}

// entries: [{ name: string, blob: Blob }] -> Blob (application/zip)
async function createZip(entries) {
  if (entries.length > 0xffff) throw new Error('Too many files for a ZIP (maximum 65535).');
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const UTF8_NAMES = 0x0800;

  const parts = [];
  const directory = [];
  let offset = 0;
  for (const { name, blob } of entries) {
    // Bytes are read only for the CRC and released after each entry. The Blob
    // itself goes into the archive, so no second copy is kept in memory.
    const crc = crc32(new Uint8Array(await blob.arrayBuffer()));
    const size = blob.size;
    const nameBytes = encoder.encode(name);
    parts.push(
      record(30, [
        [0, 4, 0x04034b50], [4, 2, 20], [6, 2, UTF8_NAMES], [8, 2, 0], [10, 2, dosTime], [12, 2, dosDate],
        [14, 4, crc], [18, 4, size], [22, 4, size], [26, 2, nameBytes.length],
      ]),
      nameBytes,
      blob,
    );
    directory.push(
      record(46, [
        [0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, UTF8_NAMES], [10, 2, 0], [12, 2, dosTime], [14, 2, dosDate],
        [16, 4, crc], [20, 4, size], [24, 4, size], [28, 2, nameBytes.length], [42, 4, offset],
      ]),
      nameBytes,
    );
    offset += 30 + nameBytes.length + size;
    if (offset > 0xffffffff) throw new Error('ZIP would exceed 4 GB (ZIP64 is not supported).');
  }

  const directorySize = directory.reduce((sum, part) => sum + part.length, 0);
  const end = record(22, [
    [0, 4, 0x06054b50], [8, 2, entries.length], [10, 2, entries.length], [12, 4, directorySize], [16, 4, offset],
  ]);
  return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}
