// Fotoğraf işleme: arka planı silme, kırpma, siyah-beyaz, güneş gözlüğü.
// Her şey tarayıcıda olur; fotoğraf hiçbir yere gönderilmez.
import type { FilesetResolver as FR, ImageSegmenter as IS, FaceDetector as FD } from '@mediapipe/tasks-vision'
import type { FotoAyari, Gozluk } from '../tasarim'

const BASE = import.meta.env.BASE_URL
const tuval = (w: number, h: number) => {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c
}
const c2d = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!
const kis = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export interface Kaynak { tuval: HTMLCanvasElement; en: number; boy: number }
export interface Yuz { gozSag: { x: number; y: number }; gozSol: { x: number; y: number }; kutu: { x: number; y: number; w: number; h: number } }

/** Dosyayı okur; uzun kenarı en çok 2400 piksel olacak biçimde */
export async function fotoOku(dosya: Blob): Promise<Kaynak> {
  const bmp = await createImageBitmap(dosya, { imageOrientation: 'from-image' })
  const o = Math.min(1, 2400 / Math.max(bmp.width, bmp.height))
  const c = tuval(bmp.width * o, bmp.height * o), g = c2d(c)
  g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close()
  return { tuval: c, en: c.width, boy: c.height }
}

// ---------------- Yapay zekâ modelleri (yerel dosyalardan, ilk kullanımda) ----------------
let mp: Promise<{ seg: IS; yuz: FD }> | null = null
function modeller() {
  if (!mp) mp = (async () => {
    const { FilesetResolver, ImageSegmenter, FaceDetector } = await import('@mediapipe/tasks-vision')
    const fs = await (FilesetResolver as typeof FR).forVisionTasks(BASE + 'wasm')
    const seg = await (ImageSegmenter as typeof IS).createFromOptions(fs, {
      baseOptions: { modelAssetPath: BASE + 'modeller/selfie_segmenter.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false,
    })
    const yuz = await (FaceDetector as typeof FD).createFromOptions(fs, {
      baseOptions: { modelAssetPath: BASE + 'modeller/blaze_face_short_range.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE', minDetectionConfidence: 0.4,
    })
    return { seg, yuz }
  })().catch((e) => { mp = null; throw e })
  return mp
}

/** Yüzü ve iki gözü bulur (koordinatlar kaynak pikselinde) */
export async function yuzBul(k: Kaynak): Promise<Yuz | null> {
  const { yuz } = await modeller()
  // yüz modeli kısa mesafe için eğitildi: büyük fotoğrafta küçültülmüş kopyada aranır
  const o = Math.min(1, 1024 / Math.max(k.en, k.boy))
  const c = tuval(k.en * o, k.boy * o); c2d(c).drawImage(k.tuval, 0, 0, c.width, c.height)
  const d = yuz.detect(c).detections.sort((a, b) => (b.boundingBox?.width ?? 0) - (a.boundingBox?.width ?? 0))[0]
  if (!d?.boundingBox || d.keypoints.length < 2) return null
  const kp = d.keypoints, b = d.boundingBox
  return {
    gozSag: { x: kp[0].x * k.en, y: kp[0].y * k.boy },
    gozSol: { x: kp[1].x * k.en, y: kp[1].y * k.boy },
    kutu: { x: b.originX / o, y: b.originY / o, w: b.width / o, h: b.height / o },
  }
}

/** Kişiyi arka plandan ayırır; kenarlar fotoğrafa göre inceltilir (yönlendirmeli süzgeç) */
export async function maskeYZ(k: Kaynak): Promise<Float32Array> {
  const { seg } = await modeller()
  const o = Math.min(1, 1024 / Math.max(k.en, k.boy))
  const w = Math.round(k.en * o), h = Math.round(k.boy * o)
  const c = tuval(w, h), g = c2d(c); g.drawImage(k.tuval, 0, 0, w, h)
  const sonuc = seg.segment(c)
  const m = sonuc.confidenceMasks![0]
  let p: Float32Array = Float32Array.from(m.getAsFloat32Array())
  const mw = m.width, mh = m.height
  sonuc.close()
  if (mw !== w || mh !== h) p = olcekle(p, mw, mh, w, h)
  const veri = g.getImageData(0, 0, w, h).data
  const I = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) I[i] = (veri[i * 4] * 0.299 + veri[i * 4 + 1] * 0.587 + veri[i * 4 + 2] * 0.114) / 255
  const r = Math.max(4, Math.round(Math.max(w, h) / 120))
  let q: Float32Array = yonlendirmeli(I, p, w, h, r, 1e-3)
  for (let i = 0; i < q.length; i++) q[i] = kis((q[i] - 0.3) / 0.4)
  q = enBuyukParca(q, w, h)
  return olcekle(q, w, h, k.en, k.boy)
}

/** Düz renkli arka planı (kâğıt, duvar) kenarlardan başlayarak siler */
export function maskeRenk(k: Kaynak, tolerans: number): Float32Array {
  const o = Math.min(1, 1024 / Math.max(k.en, k.boy))
  const w = Math.round(k.en * o), h = Math.round(k.boy * o)
  const c = tuval(w, h), g = c2d(c); g.drawImage(k.tuval, 0, 0, w, h)
  const d = g.getImageData(0, 0, w, h).data
  // arka plan rengi: dört kenar şeridinin ortancası
  const ornek: number[][] = [[], [], []]
  const ekle = (x: number, y: number) => { const i = (y * w + x) * 4; for (let j = 0; j < 3; j++) ornek[j].push(d[i + j]) }
  for (let x = 0; x < w; x += 2) { ekle(x, 0); ekle(x, h - 1) }
  for (let y = 0; y < h; y += 2) { ekle(0, y); ekle(w - 1, y) }
  const ort = ornek.map((a) => a.sort((p, q) => p - q)[a.length >> 1])
  const esik = 12 + tolerans * 1.6
  const uzak = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4] - ort[0], b = d[i * 4 + 1] - ort[1], cc = d[i * 4 + 2] - ort[2]
    uzak[i] = Math.sqrt(a * a + b * b + cc * cc)
  }
  // kenara bağlı ve renge yakın her piksel arka plandır
  const arka = new Uint8Array(w * h), yigin: number[] = []
  const it = (i: number) => { if (!arka[i] && uzak[i] < esik) { arka[i] = 1; yigin.push(i) } }
  for (let x = 0; x < w; x++) { it(x); it((h - 1) * w + x) }
  for (let y = 0; y < h; y++) { it(y * w); it(y * w + w - 1) }
  while (yigin.length) {
    const i = yigin.pop()!, x = i % w
    if (x > 0) it(i - 1); if (x < w - 1) it(i + 1); if (i >= w) it(i - w); if (i < w * (h - 1)) it(i + w)
  }
  const p = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) p[i] = arka[i] ? 0 : 1
  const I = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) I[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255
  let q: Float32Array = yonlendirmeli(I, p, w, h, 2, 1e-4)
  for (let i = 0; i < q.length; i++) q[i] = kis((q[i] - 0.15) / 0.7)
  q = enBuyukParca(q, w, h)
  return olcekle(q, w, h, k.en, k.boy)
}

// ---------------- yardımcılar ----------------
function olcekle(m: Float32Array, w: number, h: number, W: number, H: number) {
  const o = new Float32Array(W * H), sx = w / W, sy = h / H
  for (let y = 0; y < H; y++) {
    const fy = kis((y + 0.5) * sy - 0.5, 0, h - 1), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0
    for (let x = 0; x < W; x++) {
      const fx = kis((x + 0.5) * sx - 0.5, 0, w - 1), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0
      const a = m[y0 * w + x0] * (1 - tx) + m[y0 * w + x1] * tx, b = m[y1 * w + x0] * (1 - tx) + m[y1 * w + x1] * tx
      o[y * W + x] = a * (1 - ty) + b * ty
    }
  }
  return o
}
function kutuSuz(s: Float32Array, w: number, h: number, r: number) {
  // toplam tablosu ile kutu ortalaması
  const T = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let satir = 0
    for (let x = 0; x < w; x++) { satir += s[y * w + x]; T[(y + 1) * (w + 1) + x + 1] = T[y * (w + 1) + x + 1] + satir }
  }
  const o = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - r), b = Math.min(h, y + r + 1)
    for (let x = 0; x < w; x++) {
      const l = Math.max(0, x - r), rr = Math.min(w, x + r + 1)
      const t = T[b * (w + 1) + rr] - T[a * (w + 1) + rr] - T[b * (w + 1) + l] + T[a * (w + 1) + l]
      o[y * w + x] = t / ((b - a) * (rr - l))
    }
  }
  return o
}
function yonlendirmeli(I: Float32Array, p: Float32Array, w: number, h: number, r: number, eps: number) {
  const n = w * h, II = new Float32Array(n), Ip = new Float32Array(n)
  for (let i = 0; i < n; i++) { II[i] = I[i] * I[i]; Ip[i] = I[i] * p[i] }
  const mI = kutuSuz(I, w, h, r), mp = kutuSuz(p, w, h, r), mII = kutuSuz(II, w, h, r), mIp = kutuSuz(Ip, w, h, r)
  const a = new Float32Array(n), b = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const v = mII[i] - mI[i] * mI[i], c = mIp[i] - mI[i] * mp[i]
    a[i] = c / (v + eps); b[i] = mp[i] - a[i] * mI[i]
  }
  const ma = kutuSuz(a, w, h, r), mb = kutuSuz(b, w, h, r), q = new Float32Array(n)
  for (let i = 0; i < n; i++) q[i] = ma[i] * I[i] + mb[i]
  return q
}
/** yalnızca en büyük parçayı bırakır (arkadaki küçük lekeler gider) */
function enBuyukParca(m: Float32Array, w: number, h: number) {
  const et = new Int32Array(w * h), boyut: number[] = [0]
  let no = 0
  for (let s = 0; s < w * h; s++) {
    if (et[s] || m[s] < 0.5) continue
    no++; let say = 0; const y = [s]; et[s] = no
    while (y.length) {
      const i = y.pop()!, x = i % w; say++
      const kom = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]
      for (const j of kom) if (j >= 0 && j < w * h && !et[j] && m[j] >= 0.5) { et[j] = no; y.push(j) }
    }
    boyut.push(say)
  }
  if (no <= 1) return m
  const enb = boyut.indexOf(Math.max(...boyut.slice(1)))
  // en büyük parçaya yakın yumuşak kenarlar kalsın, uzaktaki parçalar silinsin
  const tut = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) tut[i] = et[i] === enb ? 1 : 0
  const yakin = kutuSuz(Float32Array.from(tut), w, h, 3)
  const o = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) o[i] = et[i] && et[i] !== enb ? 0 : m[i] * (yakin[i] > 0 ? 1 : 0)
  return o
}

// ---------------- kırpma ----------------
export interface Kirpim { x: number; y: number; w: number; h: number }  // kaynak pikselinde

export function kirpimBul(k: Kaynak, maske: Float32Array | null, yuz: Yuz | null, a: FotoAyari): Kirpim {
  if (a.cerceve === 'kesik') {
    if (!maske || a.arkaplan === 'yok') return { x: 0, y: 0, w: k.en, h: k.boy }
    let x0 = k.en, y0 = k.boy, x1 = 0, y1 = 0
    for (let y = 0; y < k.boy; y += 2) for (let x = 0; x < k.en; x += 2) {
      if (maske[y * k.en + x] > 0.04) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    }
    if (x1 <= x0) return { x: 0, y: 0, w: k.en, h: k.boy }
    const p = Math.round(Math.max(k.en, k.boy) * 0.01)
    x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(k.en, x1 + p + 2); y1 = Math.min(k.boy, y1 + p + 2)
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  }
  const oran = a.cerceve === 'daire' ? 1 : 0.8          // en / boy
  let cx = k.en / 2, cy = k.boy / 2, h = Math.min(k.boy, k.en / oran)
  if (yuz) { cx = yuz.kutu.x + yuz.kutu.w / 2; cy = yuz.kutu.y + yuz.kutu.h * 0.62; h = yuz.kutu.h * 2.7 }
  h = Math.min(h / a.yakinlik, Math.max(k.boy, k.en / oran) * 1.2)
  const w = h * oran
  cx += a.kaydirX * w * 0.5; cy += a.kaydirY * h * 0.5
  return { x: cx - w / 2, y: cy - h / 2, w, h }
}

/** Gözleri bulunmuş yüze göre gözlüğün yeri (kaynak oranlarında) */
export function gozlukYeri(k: Kaynak, yuz: Yuz): Omit<Gozluk, 'var'> {
  const { gozSag: a, gozSol: b } = yuz
  const dx = b.x - a.x, dy = b.y - a.y
  // görüntüde sağ göz solda kalır: dx pozitif olmalı
  const [sx, sy] = dx >= 0 ? [dx, dy] : [-dx, -dy]
  return {
    x: (a.x + b.x) / 2 / k.en, y: ((a.y + b.y) / 2 + Math.hypot(dx, dy) * 0.03) / k.boy,
    en: Math.hypot(dx, dy) / k.en, aci: (Math.atan2(sy, sx) * 180) / Math.PI,
  }
}

// ---------------- son görsel ----------------
export interface FotoSonuc { x1: HTMLCanvasElement; x2: HTMLCanvasElement; en: number; boy: number; kirpim: Kirpim; olcek: number; kucuk: boolean }

// maskelenmiş kaynak ve kırpılmış taban pahalıdır: gözlük sürüklenirken yeniden üretilmez
let maskeliOnbellek: { k: Kaynak; m: Float32Array | null; c: HTMLCanvasElement } | null = null
let tabanOnbellek: { anahtar: string; m: HTMLCanvasElement; c: HTMLCanvasElement } | null = null

export function fotoUret(k: Kaynak, maske: Float32Array | null, kirpim: Kirpim, a: FotoAyari): FotoSonuc {
  // 1) maskeyi uygula
  const kes = a.arkaplan !== 'yok' && maske
  const m = kes ? maske : null
  if (!maskeliOnbellek || maskeliOnbellek.k !== k || maskeliOnbellek.m !== m) {
    const tam = tuval(k.en, k.boy), gt = c2d(tam)
    gt.drawImage(k.tuval, 0, 0)
    if (m) {
      const n = k.en * k.boy, d = gt.getImageData(0, 0, k.en, k.boy)
      // kenar temizliği: yarı saydam kenar piksellerinde eski arka planın rengi kalır (mavi hale).
      // Onların rengini kişinin hemen içindeki renkle değiştir.
      const ic = new ImageData(new Uint8ClampedArray(d.data), k.en, k.boy)
      for (let i = 0; i < n; i++) ic.data[i * 4 + 3] = m[i] > 0.97 ? 255 : 0
      const icT = tuval(k.en, k.boy); c2d(icT).putImageData(ic, 0, 0)
      const yay = tuval(k.en, k.boy), gy = c2d(yay)
      const r = Math.max(2, Math.round(Math.max(k.en, k.boy) / 250))
      for (const b of [r, r * 3]) { gy.filter = `blur(${b}px)`; gy.drawImage(icT, 0, 0) }
      gy.filter = 'none'; gy.drawImage(icT, 0, 0)
      const F = gy.getImageData(0, 0, k.en, k.boy).data
      for (let i = 0; i < n; i++) {
        const a = m[i], j = i * 4
        if (a < 0.97 && a > 0.003 && F[j + 3] > 0) {
          const t = kis((a - 0.55) / 0.42)
          d.data[j] = F[j] * (1 - t) + d.data[j] * t
          d.data[j + 1] = F[j + 1] * (1 - t) + d.data[j + 1] * t
          d.data[j + 2] = F[j + 2] * (1 - t) + d.data[j + 2] * t
        }
        d.data[j + 3] = Math.round(d.data[j + 3] * a)
      }
      gt.putImageData(d, 0, 0)
    }
    maskeliOnbellek = { k, m, c: tam }
  }
  const tam = maskeliOnbellek.c
  // 2) kırp ve iki kat boya ölçekle
  const H = Math.round(a.boy * 2), olcek = H / kirpim.h
  let W = Math.round(kirpim.w * olcek); W += W % 2
  const anahtar = [kirpim.x, kirpim.y, kirpim.w, kirpim.h, W, H].join()
  if (!tabanOnbellek || tabanOnbellek.anahtar !== anahtar || tabanOnbellek.m !== tam) {
    const c = tuval(W, H), gc = c2d(c)
    gc.imageSmoothingEnabled = true; gc.imageSmoothingQuality = 'high'
    gc.drawImage(tam, kirpim.x, kirpim.y, kirpim.w, kirpim.h, 0, 0, W, H)
    tabanOnbellek = { anahtar, m: tam, c }
  }
  const x2 = tuval(W, H), g = c2d(x2)
  g.drawImage(tabanOnbellek.c, 0, 0)
  const d = g.getImageData(0, 0, W, H)
  // 3) siyah-beyaz
  if (a.gri) for (let i = 0; i < d.data.length; i += 4) {
    const l = d.data[i] * 0.299 + d.data[i + 1] * 0.587 + d.data[i + 2] * 0.114
    d.data[i] = d.data[i + 1] = d.data[i + 2] = l
  }
  // 4) gözlük
  if (a.gozluk.var) {
    const gz = a.gozluk
    gozlukIsle(d, {
      cx: (gz.x * k.en - kirpim.x) * olcek, cy: (gz.y * k.boy - kirpim.y) * olcek,
      goz: gz.en * k.en * olcek, aci: gz.aci,
    })
  }
  g.putImageData(d, 0, 0)
  // 5) çerçeve
  if (a.cerceve !== 'kesik') {
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath()
    if (a.cerceve === 'daire') g.arc(W / 2, H / 2, Math.min(W, H) / 2, 0, Math.PI * 2)
    else g.roundRect(0, 0, W, H, Math.round(W * 0.09))
    g.fill(); g.globalCompositeOperation = 'source-over'
  } else if (kes && a.kagit) {
    // kesilmiş fotoğraf gibi: çevresinde ince beyaz kâğıt payı
    const p = Math.max(3, H * 0.012), alt = tuval(W, H), ga = c2d(alt)
    const sil = tuval(W, H), gs = c2d(sil)
    gs.drawImage(x2, 0, 0); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = '#f7f5f0'; gs.fillRect(0, 0, W, H)
    for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2; ga.drawImage(sil, Math.cos(t) * p, Math.sin(t) * p) }
    ga.drawImage(x2, 0, 0)
    g.clearRect(0, 0, W, H); g.drawImage(alt, 0, 0)
  }
  const x1 = tuval(W / 2, H / 2), g1 = c2d(x1)
  g1.imageSmoothingQuality = 'high'; g1.drawImage(x2, 0, 0, W / 2, H / 2)
  return { x1, x2, en: W / 2, boy: H / 2, kirpim, olcek, kucuk: kirpim.h < a.boy * 0.95 }
}

// ---------------- güneş gözlüğü ----------------
// Gözlük fotoğrafın üstüne yapıştırılmaz: ışığı çarparak karartılır, fotoğrafın yumuşaklığı ve
// kumlanması verilir, altına değme gölgesi düşer. Camda parlama yok, cam gözü göstermez.
type P = [number, number]
const egri = (p: P[]) => {
  for (let n = 0; n < 5; n++) {
    const y: P[] = []
    p.forEach((c, i) => { const d = p[(i + 1) % p.length]; y.push([0.8 * c[0] + 0.2 * d[0], 0.8 * c[1] + 0.2 * d[1]], [0.2 * c[0] + 0.8 * d[0], 0.2 * c[1] + 0.8 * d[1]]) })
    p = y
  }
  return p
}
function sekiller() {
  const cer: P[][] = [], cam: P[][] = []
  for (const q of [-1, 1]) {
    const dis: P[] = [[q * 0.07, -0.25], [q * 0.98, -0.33], [q * 1.01, -0.19], [q * 0.91, 0.24], [q * 0.68, 0.38], [q * 0.37, 0.36], [q * 0.15, 0.15]]
    const mx = q * 0.54, my = 0.02
    cer.push(egri(dis)); cam.push(egri(dis.map(([c, d]) => [mx + (c - mx) * 0.85, my + (d - my) * 0.81] as P)))
  }
  cer.push(egri([[-0.17, -0.23], [0.17, -0.23], [0.17, -0.08], [0, -0.135], [-0.17, -0.08]]))
  return { cer, cam }
}
const SEKIL = sekiller()

function gozlukIsle(d: ImageData, p: { cx: number; cy: number; goz: number; aci: number }) {
  const W = d.width, H = d.height, L = p.goz / 1.08, k = L / 72
  const t = (p.aci * Math.PI) / 180, ct = Math.cos(t), st = Math.sin(t)
  const maske = (yollar: P[][], bulanik: number, dy = 0) => {
    const c = tuval(W, H), g = c2d(c)
    if (bulanik > 0) g.filter = `blur(${bulanik}px)`
    g.fillStyle = '#fff'
    for (const yol of yollar) {
      g.beginPath()
      yol.forEach(([u, v], i) => {
        const x = p.cx + u * L * ct - v * L * st, y = p.cy + u * L * st + v * L * ct + dy
        if (i) g.lineTo(x, y); else g.moveTo(x, y)
      })
      g.closePath(); g.fill()
    }
    const v = g.getImageData(0, 0, W, H).data, o = new Float32Array(W * H)
    for (let i = 0; i < W * H; i++) o[i] = v[i * 4 + 3] / 255
    return o
  }
  const yumusak = Math.max(0.5, 0.75 * k)
  const C = maske(SEKIL.cer, yumusak), Ca = maske(SEKIL.cam, yumusak)
  const s1 = maske(SEKIL.cer, 2 * k, 2.5 * k), s2 = maske(SEKIL.cer, 7 * k, 8 * k)
  const v = d.data
  // fotoğrafın kendi kumlanması: koyu, düz bölgelerdeki ince oynamanın gücü
  let top = 0, say = 0
  for (let y = 1; y < H - 1; y += 3) for (let x = 1; x < W - 1; x += 3) {
    const i = (y * W + x) * 4
    if (v[i + 3] < 250) continue
    const l = v[i + 1], fark = l - (v[i + 1 - 4] + v[i + 1 + 4] + v[i + 1 - W * 4] + v[i + 1 + W * 4]) / 4
    if (Math.abs(fark) < 12) { top += fark * fark; say++ }
  }
  const tane = say ? Math.min(8, Math.sqrt(top / say) * 0.9) : 3
  let tohum = 5
  const rast = () => { tohum = (tohum * 1664525 + 1013904223) >>> 0; return tohum / 4294967296 }
  const gauss = () => Math.sqrt(-2 * Math.log(rast() + 1e-9)) * Math.cos(2 * Math.PI * rast())
  const kay = Math.max(1, Math.round(1.6 * k))
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = y * W + x, c = C[n], g1 = s1[n], g2 = s2[n]
    if (c <= 0 && g1 <= 0.002 && g2 <= 0.002) continue
    const i = n * 4
    const golge = 1 - (0.5 * g1 + 0.2 * g2) * (1 - c)
    const r = v[i] * golge, gg = v[i + 1] * golge, b = v[i + 2] * golge
    if (c <= 0) { v[i] = r; v[i + 1] = gg; v[i + 2] = b; continue }
    const dx = x - p.cx, dy = y - p.cy
    const U = (dx * ct + dy * st) / L, V = (-dx * st + dy * ct) / L
    const alt = r * 0.299 + gg * 0.587 + b * 0.114
    const camton = 13 + 0.025 * alt + 9 * kis((V + 0.25) / 0.6)
    const ust = y >= kay ? C[n - kay * W] : 0
    const kenar = V < 0 ? kis(c - ust) : 0
    const certon = 11 + 7 * kis(U) + 26 * kenar
    const a = Ca[n]
    const ton = Math.max(3, certon * (1 - a) + camton * a + gauss() * Math.max(tane, 3.5) * 0.5)
    v[i] = r * (1 - c) + ton * c; v[i + 1] = gg * (1 - c) + ton * c; v[i + 2] = b * (1 - c) + ton * c
    v[i + 3] = Math.max(v[i + 3], c * 255)
  }
}
