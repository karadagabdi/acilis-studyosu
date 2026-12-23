import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ImagePlus, LoaderCircle, ScanFace, Trash2, Upload, RotateCcw } from 'lucide-react'
import { PALETLER, VARSAYILAN, YAZI_TIPLERI, ayarlariOku, type Ayarlar, type FotoAyari, type Renkler, type YaziTipi } from './tasarim'
import { fotoOku, fotoUret, gozlukYeri, kirpimBul, maskeRenk, maskeYZ, yuzBul, type Kaynak, type Yuz } from './uretim/foto'
import { yaziTipiYukle } from './uretim/yazi'
import { gorselleriCiz } from './uretim/tema'
import Onizleme, { type Sahne } from './bilesen/Onizleme'
import Indir from './bilesen/Indir'
import { Anahtar, Bolum, Dugme, Etiket, Kaydirici, MetinAlani, Secenekler } from './bilesen/Kontroller'

const DEPO = 'acilis-studyosu:ayarlar'
const REPO = 'https://github.com/karadagabdi/acilis-studyosu'

function ilkAyarlar(): Ayarlar {
  try { const s = localStorage.getItem(DEPO); if (s) return ayarlariOku(JSON.parse(s)) } catch { /* bozuk kayıt: varsayılan */ }
  return structuredClone(VARSAYILAN)
}

const RENK_ADLARI: { k: keyof Renkler; ad: string; not: string }[] = [
  { k: 'zemin', ad: 'Zemin', not: 'Ekranın tamamı' },
  { k: 'yazi', ad: 'Yazı', not: 'Karşılama ve seçili menü satırı' },
  { k: 'imlec', ad: 'İmleç', not: 'Yanıp sönen çizgi' },
  { k: 'vurgu', ad: 'Vurgu', not: 'Seçili satırın kutusu' },
  { k: 'menu', ad: 'Soluk yazı', not: 'Diğer menü satırları, sistem mesajları' },
]

export default function App() {
  const [a, setA] = useState<Ayarlar>(ilkAyarlar)
  const [sahne, setSahne] = useState<Sahne>('acilis')
  const [fontlar, setFontlar] = useState<Partial<Record<YaziTipi, true>>>({})
  const [kaynak, setKaynak] = useState<Kaynak | null>(null)
  const [maskeYz, setMaskeYz] = useState<Float32Array | null>(null)
  const [maskeR, setMaskeR] = useState<Float32Array | null>(null)
  const [yuz, setYuz] = useState<Yuz | null | undefined>(undefined)   // undefined: henüz aranmadı
  const [mesgul, setMesgul] = useState('')
  const [uyari, setUyari] = useState('')
  const [surukleniyor, setSurukleniyor] = useState(false)
  const dosyaGir = useRef<HTMLInputElement>(null)
  const ayarGir = useRef<HTMLInputElement>(null)

  useEffect(() => { localStorage.setItem(DEPO, JSON.stringify(a)) }, [a])
  useEffect(() => {
    for (const t of Object.keys(YAZI_TIPLERI) as YaziTipi[])
      yaziTipiYukle(t).then(() => setFontlar((f) => ({ ...f, [t]: true }))).catch(() => setUyari('Yazı tipi yüklenemedi. Sayfayı yenile.'))
  }, [])

  const degis = useCallback((f: (x: Ayarlar) => void) => setA((o) => { const y = structuredClone(o); f(y); return y }), [])
  const foto = useCallback((f: (x: FotoAyari) => void) => degis((x) => f(x.foto)), [degis])

  // ---------- fotoğraf ----------
  const fotoAl = async (dosya: File | undefined) => {
    if (!dosya) return
    if (!dosya.type.startsWith('image/')) { setUyari('Bu bir görsel dosyası değil. JPG, PNG ya da WEBP seç.'); return }
    setUyari(''); setMesgul('Fotoğraf okunuyor…')
    try {
      const k = await fotoOku(dosya)
      setMaskeYz(null); setMaskeR(null); setYuz(undefined); setKaynak(k)
      foto((f) => { f.gozluk.var = false; f.kaydirX = 0; f.kaydirY = 0; f.yakinlik = 1 })
    } catch { setUyari('Fotoğraf açılamadı. Başka bir dosya dene.') }
    setMesgul('')
  }
  // yapay zekâ: yüz ve kişi maskesi (yalnızca fotoğraf seçilince, yerel modellerle)
  useEffect(() => {
    if (!kaynak) return
    let iptal = false
    ;(async () => {
      try {
        if (yuz === undefined) { setMesgul('Yüz aranıyor…'); const y = await yuzBul(kaynak); if (!iptal) setYuz(y) }
        if (a.foto.arkaplan === 'yz' && !maskeYz) { setMesgul('Arka plan siliniyor…'); const m = await maskeYZ(kaynak); if (!iptal) setMaskeYz(m) }
      } catch (e) {
        console.error(e)
        if (!iptal) { setUyari('Yapay zekâ modeli çalışmadı. “Düz rengi sil” ya da “Silme” seçeneğini dene.'); if (yuz === undefined) setYuz(null) }
      }
      if (!iptal) setMesgul('')
    })()
    return () => { iptal = true }
  }, [kaynak, a.foto.arkaplan, maskeYz, yuz])
  // düz renk silme: tolerans değişince kısa bir gecikmeyle
  useEffect(() => {
    if (!kaynak || a.foto.arkaplan !== 'renk') return
    const t = setTimeout(() => setMaskeR(maskeRenk(kaynak, a.foto.tolerans)), 120)
    return () => clearTimeout(t)
  }, [kaynak, a.foto.arkaplan, a.foto.tolerans])

  const maske = a.foto.arkaplan === 'yz' ? maskeYz : a.foto.arkaplan === 'renk' ? maskeR : null
  const maskeBekleniyor = !!kaynak && a.foto.arkaplan !== 'yok' && !maske
  const kirpim = useMemo(() => (kaynak && !maskeBekleniyor ? kirpimBul(kaynak, maske, yuz ?? null, a.foto) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kaynak, maske, yuz, maskeBekleniyor, a.foto.cerceve, a.foto.arkaplan, a.foto.yakinlik, a.foto.kaydirX, a.foto.kaydirY])
  const fotoSonuc = useMemo(() => (kaynak && kirpim ? fotoUret(kaynak, maske, kirpim, a.foto) : null), [kaynak, maske, kirpim, a.foto])

  const gozlukAc = (ac: boolean) => {
    if (!ac || !kaynak) { foto((f) => { f.gozluk.var = ac }); return }
    if (yuz) { const y = gozlukYeri(kaynak, yuz); foto((f) => { f.gozluk = { var: true, ...y } }); setUyari('') }
    else {
      const k = kirpim ?? { x: 0, y: 0, w: kaynak.en, h: kaynak.boy }
      foto((f) => { f.gozluk = { var: true, x: (k.x + k.w / 2) / kaynak.en, y: (k.y + k.h * 0.3) / kaynak.boy, en: (k.w * 0.22) / kaynak.en, aci: 0 } })
      setUyari('Yüz bulunamadı. Gözlüğü önizlemede sürükleyerek gözlerin üstüne getir.')
    }
  }
  const gozlukSurukle = useCallback((dx: number, dy: number) => {
    if (!kaynak || !fotoSonuc) return
    const o = fotoSonuc.olcek / 2   // 1080p pikseli -> kaynak pikseli
    foto((f) => {
      f.gozluk.x = Math.min(1, Math.max(0, f.gozluk.x + dx / o / kaynak.en))
      f.gozluk.y = Math.min(1, Math.max(0, f.gozluk.y + dy / o / kaynak.boy))
    })
  }, [kaynak, fotoSonuc, foto])
  const gozlukOlcekle = useCallback((c: number) => foto((f) => { f.gozluk.en = Math.min(1, Math.max(0.03, f.gozluk.en * c)) }), [foto])

  // ---------- yazı görselleri ----------
  const fontHazir = !!fontlar[a.yaziTipi]
  const g = useMemo(() => (fontHazir ? gorselleriCiz(a, fotoSonuc) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fontHazir, a.metin, a.yaziTipi, a.boyut, a.renk, a.imlec, a.hiz, a.animasyon, fotoSonuc])
  const metinlerTamam = a.metin.menu.trim() && a.metin.acilis.trim() && a.metin.kapanis.trim()
  const hazir = !!g && !!metinlerTamam && !maskeBekleniyor && !mesgul

  const ayarYukle = async (d: File | undefined) => {
    if (!d) return
    try { setA(ayarlariOku(JSON.parse(await d.text()))); setUyari('') } catch { setUyari('Bu dosya bir ayarlar.json değil.') }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 py-6">
        <a href="./" className="flex items-center gap-3" aria-label="Açılış Stüdyosu ana sayfa">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={34} height={36} className="h-9 w-auto" />
          <span className="text-[15px] font-bold uppercase leading-[1.05] tracking-[0.06em]">
            <span className="block">Açılış</span>
            <span className="block text-marka">Stüdyosu</span>
          </span>
        </a>
        <nav className="-mx-3 flex flex-wrap items-center gap-1 text-sm sm:mx-0">
          <input ref={ayarGir} type="file" accept="application/json,.json" hidden onChange={(e) => { ayarYukle(e.target.files?.[0]); e.target.value = '' }} />
          <Dugme tur="sade" onClick={() => ayarGir.current?.click()} title="Daha önce indirdiğin paketteki ayarlar.json dosyası">
            <Upload size={15} aria-hidden /> Ayarları yükle
          </Dugme>
          <Dugme tur="sade" onClick={() => { setA(structuredClone(VARSAYILAN)); setUyari('') }}><RotateCcw size={15} aria-hidden /> Sıfırla</Dugme>
          <a href={REPO} className="inline-flex min-h-10 items-center rounded-k px-3 font-medium text-soluk hover:bg-yuzey-2 hover:text-murekkep">GitHub</a>
        </nav>
      </header>

      <main className="grid grid-cols-1 gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(360px,1fr)]">
        <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <h1 className="max-w-[22ch] text-[clamp(1.9rem,3.4vw,3rem)] font-bold leading-[1.04] tracking-[-0.03em]">
            Bilgisayarın açılırken seni karşılasın.
          </h1>
          <p className="mb-7 mt-3 max-w-[60ch] text-soluk">
            Fotoğrafını koy, yazıları değiştir, renkleri ve animasyonu seç. Önizlemede gördüğün, kurulum paketine aynen girer.
            Fotoğrafın bilgisayarından çıkmaz: her şey bu sayfada işlenir.
          </p>
          <Onizleme a={a} g={g} sahne={sahne} sahneDegis={setSahne}
            gozlukSurukle={fotoSonuc ? gozlukSurukle : undefined} gozlukOlcekle={fotoSonuc ? gozlukOlcekle : undefined} />
          <AnimatePresence>
            {(mesgul || uyari) && (
              <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
                role="status" className={`mt-3 flex items-center gap-2 text-sm ${uyari && !mesgul ? 'text-hata' : 'text-soluk'}`}>
                {mesgul && <LoaderCircle size={15} className="animate-spin" aria-hidden />}{mesgul || uyari}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className="min-w-0 rounded-b bg-yuzey/60 px-5 py-2 sm:px-7 lg:bg-transparent lg:px-0">
          <Bolum baslik="Fotoğraf" aciklama="İstersen. Fotoğraf olmadan yalnızca yazı görünür.">
            <input ref={dosyaGir} type="file" accept="image/*" hidden onChange={(e) => { fotoAl(e.target.files?.[0]); e.target.value = '' }} />
            {!kaynak ? (
              <div onDragOver={(e) => { e.preventDefault(); setSurukleniyor(true) }} onDragLeave={() => setSurukleniyor(false)}
                onDrop={(e) => { e.preventDefault(); setSurukleniyor(false); fotoAl(e.dataTransfer.files[0]) }}
                className={`flex flex-col items-start gap-3 rounded-k border px-4 py-5 transition-colors ${surukleniyor ? 'border-murekkep bg-yuzey-2' : 'border-cizgi bg-yuzey'}`}>
                <Dugme onClick={() => dosyaGir.current?.click()}><ImagePlus size={16} aria-hidden /> Fotoğraf seç</Dugme>
                <p className="text-2xs text-soluk">ya da buraya sürükle. Yüzün net göründüğü, iyi ışıklı bir fotoğraf en iyi sonucu verir.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <img src={kaynak.tuval.toDataURL('image/jpeg', 0.6)} alt="Seçilen fotoğraf" className="size-14 rounded-k object-cover" />
                  <div className="flex flex-wrap gap-2">
                    <Dugme onClick={() => dosyaGir.current?.click()}>Değiştir</Dugme>
                    <Dugme tur="sade" onClick={() => { setKaynak(null); setMaskeYz(null); setMaskeR(null); setYuz(undefined); foto((f) => { f.gozluk.var = false }) }}>
                      <Trash2 size={15} aria-hidden /> Kaldır
                    </Dugme>
                  </div>
                </div>
                {fotoSonuc?.kucuk && <p className="text-2xs text-hata">Fotoğraf bu boyut için küçük; ekranda bulanık görünebilir. Daha büyük bir fotoğraf ya da daha küçük boy seç.</p>}
                <Secenekler etiket="Arka plan" deger={a.foto.arkaplan} degis={(v) => foto((f) => { f.arkaplan = v })}
                  secenekler={[{ deger: 'yz', ad: 'Yapay zekâ ile sil' }, { deger: 'renk', ad: 'Düz rengi sil', ipucu: 'Duvar, kâğıt gibi tek renkli arka planlar için' }, { deger: 'yok', ad: 'Silme' }]} />
                {a.foto.arkaplan === 'renk' && <Kaydirici etiket="Renk toleransı" deger={a.foto.tolerans} min={0} max={100} degis={(v) => foto((f) => { f.tolerans = v })} />}
                <Secenekler etiket="Biçim" deger={a.foto.cerceve} degis={(v) => foto((f) => { f.cerceve = v })}
                  secenekler={[{ deger: 'kesik', ad: 'Kesik' }, { deger: 'daire', ad: 'Daire' }, { deger: 'yuvarlak', ad: 'Yuvarlak köşe' }]} />
                {a.foto.cerceve !== 'kesik' && (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Kaydirici etiket="Yakınlık" deger={a.foto.yakinlik} min={0.5} max={3} adim={0.05} degis={(v) => foto((f) => { f.yakinlik = v })} goster={(v) => v.toFixed(2) + '×'} />
                    <Kaydirici etiket="Yatay" deger={a.foto.kaydirX} min={-1} max={1} adim={0.02} degis={(v) => foto((f) => { f.kaydirX = v })} goster={(v) => v.toFixed(2)} />
                    <Kaydirici etiket="Dikey" deger={a.foto.kaydirY} min={-1} max={1} adim={0.02} degis={(v) => foto((f) => { f.kaydirY = v })} goster={(v) => v.toFixed(2)} />
                  </div>
                )}
                <Kaydirici etiket="Boy" deger={a.foto.boy} min={200} max={600} adim={10} degis={(v) => foto((f) => { f.boy = v })} goster={(v) => `${v} px`} />
                <Anahtar etiket="Siyah-beyaz" acik={a.foto.gri} degis={(v) => foto((f) => { f.gri = v })} />
                <Anahtar etiket="Kâğıt kenarı" aciklama="Kesilmiş fotoğraf gibi ince beyaz pay" acik={a.foto.kagit}
                  kapali={a.foto.cerceve !== 'kesik' || a.foto.arkaplan === 'yok'} degis={(v) => foto((f) => { f.kagit = v })} />
                <div className="rounded-k border border-cizgi bg-yuzey p-4">
                  <Anahtar etiket="Güneş gözlüğü" aciklama="Yüze kendiliğinden yerleşir; camı parlamasız ve koyu" acik={a.foto.gozluk.var} degis={gozlukAc} />
                  {a.foto.gozluk.var && (
                    <div className="mt-4 space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Kaydirici etiket="Gözlük boyu" deger={Math.round(a.foto.gozluk.en * 1000)} min={30} max={600} degis={(v) => foto((f) => { f.gozluk.en = v / 1000 })} goster={() => ''} />
                        <Kaydirici etiket="Eğim" deger={a.foto.gozluk.aci} min={-30} max={30} adim={0.5} degis={(v) => foto((f) => { f.gozluk.aci = v })} goster={(v) => `${v.toFixed(1)}°`} />
                      </div>
                      {yuz && <Dugme tur="sade" onClick={() => gozlukAc(true)}><ScanFace size={15} aria-hidden /> Yüze yeniden yerleştir</Dugme>}
                    </div>
                  )}
                </div>
              </>
            )}
          </Bolum>

          <Bolum baslik="Yazılar">
            <MetinAlani etiket="Açılışta" deger={a.metin.acilis} degis={(v) => degis((x) => { x.metin.acilis = v })} ipucu="Sistem yüklenirken fotoğrafın altında belirir." />
            <MetinAlani etiket="Kapanışta" deger={a.metin.kapanis} degis={(v) => degis((x) => { x.metin.kapanis = v })} />
            <MetinAlani etiket="GRUB menüsünde" deger={a.metin.menu} degis={(v) => degis((x) => { x.metin.menu = v })} ipucu="Yalnızca Linux: açılıştaki sistem seçme menüsünün başlığı." />
          </Bolum>

          <Bolum baslik="Yazı tipi">
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Yazı tipi">
              {(Object.keys(YAZI_TIPLERI) as YaziTipi[]).map((t) => {
                const y = YAZI_TIPLERI[t], secili = a.yaziTipi === t
                return (
                  <button key={t} type="button" role="radio" aria-checked={secili} onClick={() => degis((x) => { x.yaziTipi = t })}
                    className={`rounded-k border px-3 py-3 text-left transition-colors ${secili ? 'border-murekkep bg-yuzey shadow-[inset_0_0_0_1px_var(--color-murekkep)]' : 'border-cizgi bg-yuzey/70 hover:border-soluk'}`}>
                    <span className="block truncate text-[22px] leading-tight" style={{ fontFamily: `"${y.aile}"`, fontWeight: 600 }}>Hoş geldiniz</span>
                    <span className="mt-1 block text-2xs text-soluk">{y.ad} · {y.not}</span>
                  </button>
                )
              })}
            </div>
            <Kaydirici etiket="Yazı boyu" deger={a.boyut} min={28} max={96} degis={(v) => degis((x) => { x.boyut = v })} goster={(v) => `${v} px`} />
          </Bolum>

          <Bolum baslik="Animasyon">
            <Secenekler etiket="Yazı nasıl gelsin" deger={a.animasyon} degis={(v) => { degis((x) => { x.animasyon = v }); setSahne('acilis') }}
              secenekler={[{ deger: 'daktilo', ad: 'Daktilo', ipucu: 'Harf harf yazılır' }, { deger: 'kayma', ad: 'Kayma', ipucu: 'Soldan sağa açılır' }, { deger: 'belirme', ad: 'Belirme', ipucu: 'Yavaşça belirir' }, { deger: 'yok', ad: 'Hazır' }]} />
            <Kaydirici etiket="Hız" deger={a.hiz} min={0.5} max={2} adim={0.1} degis={(v) => degis((x) => { x.hiz = v })} goster={(v) => `${v.toFixed(1)}×`} />
            <Secenekler etiket="İmleç" deger={a.imlec} degis={(v) => degis((x) => { x.imlec = v })}
              secenekler={[{ deger: 'cizgi', ad: 'Çizgi' }, { deger: 'blok', ad: 'Blok' }, { deger: 'alt', ad: 'Alt çizgi' }, { deger: 'yok', ad: 'Yok' }]} />
          </Bolum>

          <Bolum baslik="Renkler">
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Hazır renkler">
              {PALETLER.map((p) => {
                const secili = (Object.keys(p.renk) as (keyof Renkler)[]).every((k) => p.renk[k] === a.renk[k])
                return (
                  <button key={p.ad} type="button" role="radio" aria-checked={secili} onClick={() => degis((x) => { x.renk = { ...p.renk } })}
                    className={`group rounded-k border p-1.5 text-left transition-colors ${secili ? 'border-murekkep shadow-[inset_0_0_0_1px_var(--color-murekkep)]' : 'border-cizgi hover:border-soluk'}`}>
                    <span className="flex h-10 items-center gap-1 rounded-[4px] px-2" style={{ background: p.renk.zemin }}>
                      <span className="h-1.5 w-8 rounded-full" style={{ background: p.renk.yazi }} />
                      <span className="h-4 w-[3px]" style={{ background: p.renk.imlec }} />
                    </span>
                    <span className="mt-1 block truncate px-0.5 text-2xs text-soluk group-hover:text-murekkep">{p.ad}</span>
                  </button>
                )
              })}
            </div>
            <div>
              <Etiket>Kendi renklerin</Etiket>
              <ul className="divide-y divide-cizgi rounded-k border border-cizgi bg-yuzey">
                {RENK_ADLARI.map(({ k, ad, not }) => (
                  <li key={k} className="flex items-center gap-3 px-3 py-2">
                    <input type="color" value={a.renk[k]} onChange={(e) => degis((x) => { x.renk[k] = e.target.value })} aria-label={`${ad} rengi`} className="size-8 shrink-0" />
                    <span className="min-w-0 flex-1 text-sm"><span className="font-medium">{ad}</span><span className="block truncate text-2xs text-soluk">{not}</span></span>
                    <code className="font-mono text-2xs uppercase text-soluk">{a.renk[k]}</code>
                  </li>
                ))}
              </ul>
            </div>
          </Bolum>

          <Bolum baslik="Kur" aciklama="Paketi indir, komutları uçbirime yapıştır.">
            <Indir a={a} g={g} hazir={hazir} />
            {!metinlerTamam && <p className="text-2xs text-hata">Üç yazıyı da doldur.</p>}
          </Bolum>
        </div>
      </main>

      <footer className="mt-12 flex flex-wrap justify-between gap-3 border-t border-cizgi pt-6 text-2xs text-soluk">
        <span>Açılış Stüdyosu · MIT lisansı · yazı tipleri SIL Open Font License</span>
        <a href={REPO} className="hover:text-murekkep">Kaynak kodu ve sorun bildirme</a>
      </footer>
    </div>
  )
}
