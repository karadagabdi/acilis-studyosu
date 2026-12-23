// Tarayıcıda arşiv: Linux için tar.gz (çalıştırma izinleri korunur), Windows için zip.
export interface Dosya { yol: string; veri: Uint8Array; calisir?: boolean }

const yaz = new TextEncoder()
function alan(b: Uint8Array, at: number, uz: number, s: string) { b.set(yaz.encode(s).subarray(0, uz), at) }
function sekizli(b: Uint8Array, at: number, uz: number, n: number) { alan(b, at, uz, n.toString(8).padStart(uz - 1, '0') + '\0') }

/** ustar biçiminde tar; gzip ile sıkıştırılmış Blob döner */
export async function tarGz(dosyalar: Dosya[], kok: string): Promise<Blob> {
  const parcalar: Uint8Array[] = []
  const zaman = Math.floor(Date.now() / 1000)
  const klasorler = new Set<string>()
  for (const d of dosyalar) {
    const p = d.yol.split('/'); for (let i = 1; i < p.length; i++) klasorler.add(p.slice(0, i).join('/'))
  }
  const kayit = (ad: string, veri: Uint8Array | null, kip: number) => {
    const h = new Uint8Array(512)
    let isim = `${kok}/${ad}`, onek = ''
    if (yaz.encode(isim).length > 100) { const i = isim.lastIndexOf('/', 154); onek = isim.slice(0, i); isim = isim.slice(i + 1) }
    alan(h, 0, 100, isim); sekizli(h, 100, 8, kip); sekizli(h, 108, 8, 0); sekizli(h, 116, 8, 0)
    sekizli(h, 124, 12, veri ? veri.length : 0); sekizli(h, 136, 12, zaman)
    h.fill(32, 148, 156); h[156] = veri ? 48 : 53       // '0' dosya, '5' klasör
    alan(h, 257, 6, 'ustar\0'); alan(h, 263, 2, '00'); alan(h, 345, 155, onek)
    let t = 0; for (const x of h) t += x
    alan(h, 148, 8, t.toString(8).padStart(6, '0') + '\0 ')
    parcalar.push(h)
    if (veri) { parcalar.push(veri); const art = (512 - (veri.length % 512)) % 512; if (art) parcalar.push(new Uint8Array(art)) }
  }
  kayit('', null, 0o755)
  for (const k of [...klasorler].sort()) kayit(k + '/', null, 0o755)
  for (const d of dosyalar) kayit(d.yol, d.veri, d.calisir ? 0o755 : 0o644)
  parcalar.push(new Uint8Array(1024))
  const akis = new Blob(parcalar as BlobPart[]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Response(akis).blob().then((b) => new Blob([b], { type: 'application/gzip' }))
}

const CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 }
  return t
})()
function crc32(b: Uint8Array) { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }

/** Sıkıştırmasız zip (Windows'un kendi açıcısı da açar) */
export function zip(dosyalar: Dosya[], kok: string): Blob {
  const parcalar: Uint8Array[] = [], merkez: Uint8Array[] = []
  let at = 0
  const t = new Date(), dt = ((t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1)), dd = (((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate())
  for (const d of dosyalar) {
    const ad = yaz.encode(`${kok}/${d.yol}`), crc = crc32(d.veri), n = d.veri.length
    const y = new DataView(new ArrayBuffer(30))
    y.setUint32(0, 0x04034b50, true); y.setUint16(4, 20, true); y.setUint16(6, 0x0800, true); y.setUint16(8, 0, true)
    y.setUint16(10, dt, true); y.setUint16(12, dd, true); y.setUint32(14, crc, true); y.setUint32(18, n, true); y.setUint32(22, n, true)
    y.setUint16(26, ad.length, true); y.setUint16(28, 0, true)
    parcalar.push(new Uint8Array(y.buffer), ad, d.veri)
    const m = new DataView(new ArrayBuffer(46))
    m.setUint32(0, 0x02014b50, true); m.setUint16(4, 20, true); m.setUint16(6, 20, true); m.setUint16(8, 0x0800, true); m.setUint16(10, 0, true)
    m.setUint16(12, dt, true); m.setUint16(14, dd, true); m.setUint32(16, crc, true); m.setUint32(20, n, true); m.setUint32(24, n, true)
    m.setUint16(28, ad.length, true); m.setUint32(42, at, true)
    merkez.push(new Uint8Array(m.buffer), ad)
    at += 30 + ad.length + n
  }
  const boy = merkez.reduce((s, x) => s + x.length, 0)
  const s = new DataView(new ArrayBuffer(22))
  s.setUint32(0, 0x06054b50, true); s.setUint16(8, dosyalar.length, true); s.setUint16(10, dosyalar.length, true)
  s.setUint32(12, boy, true); s.setUint32(16, at, true)
  return new Blob([...parcalar, ...merkez, new Uint8Array(s.buffer)] as BlobPart[], { type: 'application/zip' })
}
