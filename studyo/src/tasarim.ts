// Sayfada seçilen her şey bu tek nesnede durur; paket de yalnızca bundan üretilir.
export type Animasyon = 'daktilo' | 'kayma' | 'belirme' | 'yok'
export type ImlecBicimi = 'cizgi' | 'blok' | 'alt' | 'yok'
export type YaziTipi = 'anybody' | 'grotesk' | 'fraunces' | 'jetbrains'
export type Cerceve = 'kesik' | 'daire' | 'yuvarlak'
export type ArkaPlan = 'yz' | 'renk' | 'yok'

export interface Renkler {
  zemin: string   // ekranın tamamı
  yazi: string    // karşılama ve seçili menü satırı
  imlec: string
  vurgu: string   // seçili satırın kutusu, süre çubuğu
  menu: string    // seçili olmayan menü satırları, sistem mesajları
}

export interface Gozluk {
  var: boolean
  x: number       // fotoğraf içindeki yer (0-1)
  y: number
  en: number      // iki göz arası, fotoğraf eninin oranı
  aci: number     // derece
}

export interface FotoAyari {
  arkaplan: ArkaPlan
  tolerans: number        // düz renk silmede (0-100)
  cerceve: Cerceve
  yakinlik: number        // daire/yuvarlak kırpmada (1 = yüzün çevresi)
  kaydirX: number         // kırpma merkezini kaydırma (-1..1)
  kaydirY: number
  gri: boolean
  kagit: boolean          // kesik fotoğrafın çevresinde beyaz kâğıt payı
  boy: number             // ekrandaki yükseklik, 1080p'de piksel
  gozluk: Gozluk
}

export interface Ayarlar {
  surum: 1
  metin: { menu: string; acilis: string; kapanis: string }
  yaziTipi: YaziTipi
  boyut: number           // karşılama yazısının boyu, 1080p'de piksel
  animasyon: Animasyon
  hiz: number             // 0.5 - 2
  imlec: ImlecBicimi
  renk: Renkler
  foto: FotoAyari
}

export const YAZI_TIPLERI: Record<YaziTipi, { ad: string; aile: string; dosya: string; lisans: string; not: string }> = {
  anybody: { ad: 'Anybody', aile: 'Acilis Anybody', dosya: 'anybody', lisans: 'anybody-OFL.txt', not: 'Dik, sakin, geniş' },
  grotesk: { ad: 'Space Grotesk', aile: 'Acilis Grotesk', dosya: 'grotesk', lisans: 'spacegrotesk-OFL.txt', not: 'Geometrik, teknik' },
  fraunces: { ad: 'Fraunces', aile: 'Acilis Fraunces', dosya: 'fraunces', lisans: 'fraunces-OFL.txt', not: 'Tırnaklı, sıcak' },
  jetbrains: { ad: 'JetBrains Mono', aile: 'Acilis Jetbrains', dosya: 'jetbrains', lisans: 'jetbrainsmono-OFL.txt', not: 'Eş aralıklı, terminal' },
}

export const PALETLER: { ad: string; renk: Renkler }[] = [
  { ad: 'Çam ve kayısı', renk: { zemin: '#083430', yazi: '#ffc48a', imlec: '#589e92', vurgu: '#0f4a44', menu: '#8fbdb3' } },
  { ad: 'Gece mürekkebi', renk: { zemin: '#0d1526', yazi: '#e8edf7', imlec: '#6f8fd8', vurgu: '#1b2742', menu: '#8d9bb8' } },
  { ad: 'Kömür ve kehribar', renk: { zemin: '#16130f', yazi: '#f2b544', imlec: '#a9772a', vurgu: '#2a241b', menu: '#a39a8a' } },
  { ad: 'Bordo', renk: { zemin: '#2b0c14', yazi: '#f6d7c3', imlec: '#c7586d', vurgu: '#441623', menu: '#c49aa2' } },
  { ad: 'Kâğıt', renk: { zemin: '#ece7dc', yazi: '#1e1b16', imlec: '#b3412d', vurgu: '#d9d1c1', menu: '#6b6457' } },
  { ad: 'Terminal', renk: { zemin: '#0a0f0a', yazi: '#b6f2a0', imlec: '#5fbf4a', vurgu: '#16221a', menu: '#77917a' } },
]

export const VARSAYILAN: Ayarlar = {
  surum: 1,
  metin: {
    menu: 'Benim Bilgisayarım',
    acilis: 'Mekanıma hoş geldiniz',
    kapanis: 'Mekanımdan ayrılıyorsunuz..',
  },
  yaziTipi: 'anybody',
  boyut: 52,
  animasyon: 'daktilo',
  hiz: 1,
  imlec: 'cizgi',
  renk: { ...PALETLER[0].renk },
  foto: {
    arkaplan: 'yz', tolerans: 35, cerceve: 'kesik', yakinlik: 1, kaydirX: 0, kaydirY: 0,
    gri: false, kagit: false, boy: 420,
    gozluk: { var: false, x: 0.5, y: 0.35, en: 0.25, aci: 0 },
  },
}

/** Dışarıdan gelen ayarları güvenle varsayılanlarla birleştirir */
export function ayarlariOku(girdi: unknown): Ayarlar {
  const g = (girdi && typeof girdi === 'object' ? girdi : {}) as Partial<Ayarlar>
  const a: Ayarlar = structuredClone(VARSAYILAN)
  const metin = (v: unknown, d: string) => (typeof v === 'string' ? v.slice(0, 80) : d)
  const sayi = (v: unknown, d: number, alt: number, ust: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(ust, Math.max(alt, v)) : d
  const renk = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d)
  const sec = <T extends string>(v: unknown, d: T, liste: readonly T[]) => (liste.includes(v as T) ? (v as T) : d)
  if (g.metin) {
    a.metin.menu = metin(g.metin.menu, a.metin.menu)
    a.metin.acilis = metin(g.metin.acilis, a.metin.acilis)
    a.metin.kapanis = metin(g.metin.kapanis, a.metin.kapanis)
  }
  a.yaziTipi = sec(g.yaziTipi, a.yaziTipi, Object.keys(YAZI_TIPLERI) as YaziTipi[])
  a.boyut = sayi(g.boyut, a.boyut, 28, 96)
  a.animasyon = sec(g.animasyon, a.animasyon, ['daktilo', 'kayma', 'belirme', 'yok'] as const)
  a.hiz = sayi(g.hiz, a.hiz, 0.5, 2)
  a.imlec = sec(g.imlec, a.imlec, ['cizgi', 'blok', 'alt', 'yok'] as const)
  if (g.renk) for (const k of Object.keys(a.renk) as (keyof Renkler)[]) a.renk[k] = renk(g.renk[k], a.renk[k])
  const f = g.foto
  if (f) {
    a.foto.arkaplan = sec(f.arkaplan, a.foto.arkaplan, ['yz', 'renk', 'yok'] as const)
    a.foto.tolerans = sayi(f.tolerans, a.foto.tolerans, 0, 100)
    a.foto.cerceve = sec(f.cerceve, a.foto.cerceve, ['kesik', 'daire', 'yuvarlak'] as const)
    a.foto.yakinlik = sayi(f.yakinlik, a.foto.yakinlik, 0.5, 3)
    a.foto.kaydirX = sayi(f.kaydirX, 0, -1, 1)
    a.foto.kaydirY = sayi(f.kaydirY, 0, -1, 1)
    a.foto.gri = !!f.gri
    a.foto.kagit = !!f.kagit
    a.foto.boy = sayi(f.boy, a.foto.boy, 200, 600)
    if (f.gozluk) {
      a.foto.gozluk = {
        var: !!f.gozluk.var,
        x: sayi(f.gozluk.x, 0.5, 0, 1), y: sayi(f.gozluk.y, 0.35, 0, 1),
        en: sayi(f.gozluk.en, 0.25, 0.03, 1), aci: sayi(f.gozluk.aci, 0, -45, 45),
      }
    }
  }
  return a
}

/** Düz kesme işaretini Türkçe yazımdaki ’ işaretine çevirir */
export const duzelt = (s: string) => s.replace(/'/g, '’').replace(/\s+/g, ' ').trim()
