// Yazı görselleri: harf harf yazma efekti için tek görsel + her harfin bittiği yer.
import { YAZI_TIPLERI, type ImlecBicimi, type YaziTipi } from '../tasarim'

const yuklenen = new Map<YaziTipi, Promise<void>>()
export function yaziTipiYukle(t: YaziTipi): Promise<void> {
  let p = yuklenen.get(t)
  if (!p) {
    const y = YAZI_TIPLERI[t]
    const ff = new FontFace(y.aile, `url(${import.meta.env.BASE_URL}fontlar/${y.dosya}.ttf)`, { weight: '600' })
    p = ff.load().then((f) => { document.fonts.add(f) })
    yuklenen.set(t, p)
  }
  return p
}

export interface Satir {
  x1: HTMLCanvasElement   // 1080p ölçüsü
  x2: HTMLCanvasElement   // iki kat
  en: number; boy: number // 1x ölçü
  kes: number[]           // i harf yazılmışken görünen en (1x)
  yer: number[]           // i harf yazılmışken imlecin x'i (1x)
  taban: number           // satır tabanının y'si (1x)
  punto: number
}

const tuval = (w: number, h: number) => {
  const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c
}

/** metni px boyunda (1080p ölçüsünde) çizer; 2x çizip 1x'i ondan küçültür */
export function satirCiz(metin: string, tip: YaziTipi, px: number, renk: string): Satir {
  const S = 2, aile = YAZI_TIPLERI[tip].aile
  const font = `600 ${px * S}px "${aile}"`
  const olc = tuval(8, 8).getContext('2d')!
  olc.font = font
  const harfler = Array.from(metin || ' ')
  const tum = olc.measureText(harfler.join(''))
  const ilk = olc.measureText(harfler[0])
  const sol = ilk.actualBoundingBoxLeft            // ilk harfin mürekkebi tam sol kenara otursun
  const ust = Math.max(tum.fontBoundingBoxAscent ?? px * S * 0.95, tum.actualBoundingBoxAscent)
  const alt = Math.max(tum.fontBoundingBoxDescent ?? px * S * 0.25, tum.actualBoundingBoxDescent)
  const pay = Math.round(px * S * 0.04)
  const taban2 = Math.ceil(ust) + pay
  let H2 = taban2 + Math.ceil(alt) + pay; H2 += H2 % 2
  const sag2: number[] = [0], yer2: number[] = [0]
  let enSag = 0
  for (let i = 1; i <= harfler.length; i++) {
    const on = harfler.slice(0, i).join('')
    const m = olc.measureText(on)
    enSag = Math.max(enSag, sol + m.actualBoundingBoxRight)
    sag2.push(enSag)
    yer2.push(sol + m.width + px * S * 0.05)
  }
  let W2 = Math.ceil(enSag) + 2; W2 += W2 % 2
  const x2 = tuval(W2, H2), c2 = x2.getContext('2d')!
  c2.font = font; c2.fillStyle = renk; c2.textBaseline = 'alphabetic'
  c2.fillText(harfler.join(''), sol, taban2)
  const x1 = tuval(W2 / S, H2 / S), c1 = x1.getContext('2d')!
  c1.imageSmoothingEnabled = true; c1.imageSmoothingQuality = 'high'
  c1.drawImage(x2, 0, 0, W2 / S, H2 / S)
  const en = W2 / S
  return {
    x1, x2, en, boy: H2 / S,
    kes: sag2.map((v) => Math.min(en, Math.ceil(v / S) + 1)),
    yer: yer2.map((v) => Math.round(v / S)),
    taban: taban2 / S, punto: px,
  }
}

/** İmleç görseli ve satır içindeki dikey yeri (1x) */
export function imlecCiz(bicim: ImlecBicimi, punto: number, taban: number, renk: string) {
  if (bicim === 'yok') return null
  let w = Math.max(3, Math.round(punto * 0.07)), h = Math.round(punto * 0.98), y = Math.round(taban - punto * 0.84)
  if (bicim === 'blok') w = Math.round(punto * 0.55)
  if (bicim === 'alt') { w = Math.round(punto * 0.55); h = Math.max(3, Math.round(punto * 0.08)); y = Math.round(taban + punto * 0.07) }
  const yap = (s: number) => { const c = tuval(w * s, h * s), g = c.getContext('2d')!; g.fillStyle = renk; g.fillRect(0, 0, w * s, h * s); return c }
  return { x1: yap(1), x2: yap(2), en: w, boy: h, y }
}

// Yazma temposu (1/50 sn): insan eli gibi hafif düzensiz ama her açılışta aynı
const TEMPO = [4, 3, 5, 3, 4, 2, 5, 4]
export function yazmaAnlari(metin: string, hiz: number): number[] {
  const h = Array.from(metin)
  let t = 22; const an = [0]
  h.forEach((ch, i) => {
    t += TEMPO[(i * 3) % 8] / hiz
    if (i && h[i - 1] === ' ') t += 3 / hiz
    if (ch === '’') t += 2 / hiz
    an.push(Math.round(t))
  })
  return an
}
/** kayma ve belirme süresi (1/50 sn) */
export const animasyonSuresi = (metin: string, hiz: number) => Math.max(20, Math.round((Array.from(metin).length * 3.4 + 10) / hiz))
