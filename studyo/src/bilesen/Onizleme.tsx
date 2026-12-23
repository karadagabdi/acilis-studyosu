// Canlı önizleme: pakete giren görsellerin aynısıyla, Plymouth betiğinin zamanlamasıyla çizer.
import { useEffect, useRef, useState } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import { RotateCcw, Move } from 'lucide-react'
import { YAZI_TIPLERI, type Ayarlar } from '../tasarim'
import { ARALIK, type Gorseller } from '../uretim/tema'

export type Sahne = 'menu' | 'acilis' | 'kapanis'
const EN = 1920, BOY = 1080, YANIP = 27

interface Ozellik {
  a: Ayarlar
  g: Gorseller | null
  sahne: Sahne
  sahneDegis: (s: Sahne) => void
  gozlukSurukle?: (dx: number, dy: number, bitti: boolean) => void   // 1080p pikselinde
  gozlukOlcekle?: (carpan: number) => void
}

function fotoKutusu(g: Gorseller) {
  if (!g.foto) return null
  const y = Math.round(BOY * 0.41 - g.foto.boy / 2)
  return { x: Math.round((EN - g.foto.en) / 2), y, w: g.foto.en, h: g.foto.boy }
}

function ciz(c: CanvasRenderingContext2D, a: Ayarlar, g: Gorseller, sahne: Sahne, tik: number) {
  const o = c.canvas.width / EN
  c.setTransform(o, 0, 0, o, 0, 0)
  c.imageSmoothingQuality = 'high'
  c.fillStyle = a.renk.zemin; c.fillRect(0, 0, EN, BOY)

  if (sahne === 'menu') {
    const m = g.menu
    c.drawImage(m.x2, Math.round(EN / 2 - m.en / 2), Math.round(BOY * 0.3), m.en, m.boy)
    const satirlar = ['Debian GNU/Linux', 'Gelişmiş seçenekler', 'Eski açılış (yedek)']
    const ust = Math.round(BOY * 0.46)
    c.font = `600 22px "${YAZI_TIPLERI[a.yaziTipi].aile}"`; c.textBaseline = 'middle'
    satirlar.forEach((s, i) => {
      const y = ust + i * 56
      if (i === 0) { c.fillStyle = a.renk.vurgu; c.beginPath(); c.roundRect(560, y - 12, 800, 60, 8); c.fill() }
      c.fillStyle = i === 0 ? a.renk.yazi : a.renk.menu
      c.fillText(s, 560 + 24, y + 18)
    })
    // GRUB'un geri sayım çubuğu: 5 saniyede dolar, sonra baştan
    const k = (tik % 300) / 300
    c.fillStyle = a.renk.vurgu; c.fillRect(EN / 2 - 380, Math.round(BOY * 0.86) + 12, 760, 4)
    c.fillStyle = a.renk.yazi; c.fillRect(EN / 2 - 380, Math.round(BOY * 0.86) + 12, Math.round(760 * (1 - k)), 4)
    return
  }

  const kapanis = sahne === 'kapanis'
  const s = kapanis ? g.kapanis : g.acilis
  const fk = fotoKutusu(g)
  const yx = Math.round((EN - s.en) / 2)
  const yy = fk ? fk.y + fk.h + ARALIK : Math.round((BOY - s.boy) / 2)
  if (fk && g.foto) {
    c.globalAlpha = kapanis ? 1 : Math.min(1, tik / 20)
    c.drawImage(g.foto.x2, fk.x, fk.y, fk.w, fk.h)
    c.globalAlpha = 1
  }
  const HARF = s.kes.length - 1
  let gorunen = s.en, imlecX = s.yer[HARF], sonTus = 0, saydam = 1, imlecSaydam = -1
  const anim = kapanis ? 'yok' : a.animasyon
  if (kapanis) imlecX = s.yer[HARF]
  else if (anim === 'daktilo') {
    let n = 0
    while (n < HARF && tik >= g.an[n + 1]) n++
    gorunen = n === HARF ? s.en : n === 0 ? 0 : s.kes[n]
    imlecX = s.yer[n]; sonTus = n === 0 ? 0 : g.an[n]
  } else if (anim === 'kayma' || anim === 'belirme') {
    const k = Math.min(1, Math.max(0, (tik - 22) / g.sure))
    if (k < 1) sonTus = tik
    else sonTus = 22 + g.sure
    if (anim === 'kayma') { const t = 1 - (1 - k) ** 3; gorunen = Math.floor(s.en * t); imlecX = s.yer[HARF] * t }
    else { saydam = k; if (k < 1) imlecSaydam = k }
  }
  if (gorunen > 0) {
    c.globalAlpha = saydam
    c.drawImage(s.x2, 0, 0, gorunen * 2, s.boy * 2, yx, yy, gorunen, s.boy)
    c.globalAlpha = 1
  }
  if (g.imlec) {
    const acik = imlecSaydam >= 0 ? imlecSaydam : Math.floor((tik - sonTus) / YANIP) % 2 === 0 ? 1 : 0
    if (acik > 0) {
      c.globalAlpha = acik
      c.drawImage(g.imlec.x2, yx + Math.round(imlecX), yy + g.imlec.y, g.imlec.en, g.imlec.boy)
      c.globalAlpha = 1
    }
  }
}

export default function Onizleme({ a, g, sahne, sahneDegis, gozlukSurukle, gozlukOlcekle }: Ozellik) {
  const tuval = useRef<HTMLCanvasElement>(null)
  const kap = useRef<HTMLDivElement>(null)
  const bas = useRef(performance.now())
  const veri = useRef({ a, g, sahne })
  veri.current = { a, g, sahne }
  const [surukle, setSurukle] = useState<{ x: number; y: number } | null>(null)
  const hareketsiz = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

  const yenidenOynat = () => { bas.current = performance.now() }
  // açılış ayarları değişince animasyon baştan oynasın
  useEffect(yenidenOynat, [sahne, a.animasyon, a.hiz, a.metin.acilis, a.imlec])

  useEffect(() => {
    let kare = 0
    const dongu = () => {
      const c = tuval.current, k = kap.current
      if (c && k) {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const w = Math.round(k.clientWidth * dpr), h = Math.round((w * BOY) / EN)
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
        const { a, g, sahne } = veri.current
        const ctx = c.getContext('2d')!
        if (g) ciz(ctx, a, g, sahne, hareketsiz && sahne === 'acilis' ? 10000 : ((performance.now() - bas.current) / 20) | 0)
        else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = a.renk.zemin; ctx.fillRect(0, 0, w, h) }
      }
      kare = requestAnimationFrame(dongu)
    }
    kare = requestAnimationFrame(dongu)
    return () => cancelAnimationFrame(kare)
  }, [hareketsiz])

  // gözlüğü fotoğrafın üstünde sürükleyerek taşıma
  const fk = g && sahne !== 'menu' && a.foto.gozluk.var ? fotoKutusu(g) : null
  const olcek = () => (kap.current ? kap.current.clientWidth / EN : 1)
  const fareNokta = (e: React.PointerEvent) => {
    const r = kap.current!.getBoundingClientRect(); const o = olcek()
    return { x: (e.clientX - r.left) / o, y: (e.clientY - r.top) / o }
  }
  const icinde = (p: { x: number; y: number }) => !!fk && p.x >= fk.x && p.x <= fk.x + fk.w && p.y >= fk.y && p.y <= fk.y + fk.h
  // tekerlek: sayfa kaymasın diye pasif olmayan dinleyici
  const tekerlek = useRef<(e: WheelEvent) => void>(() => {})
  tekerlek.current = (e: WheelEvent) => {
    if (!fk || !gozlukOlcekle || !kap.current) return
    const r = kap.current.getBoundingClientRect(), o = olcek()
    if (!icinde({ x: (e.clientX - r.left) / o, y: (e.clientY - r.top) / o })) return
    e.preventDefault(); gozlukOlcekle(e.deltaY < 0 ? 1.03 : 1 / 1.03)
  }
  useEffect(() => {
    const k = kap.current; if (!k) return
    const f = (e: WheelEvent) => tekerlek.current(e)
    k.addEventListener('wheel', f, { passive: false })
    return () => k.removeEventListener('wheel', f)
  }, [])

  return (
    <div>
      <div className="rounded-b bg-ekran p-2.5 shadow-[0_24px_48px_-24px_oklch(0.2_0.02_170/0.55)] sm:p-3.5">
        <div ref={kap} className={`relative overflow-hidden rounded-[6px] ${fk ? (surukle ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
          style={{ aspectRatio: '16 / 9' }}
          onPointerDown={(e) => {
            if (!fk || !gozlukSurukle) return
            const p = fareNokta(e); if (!icinde(p)) return
            e.currentTarget.setPointerCapture(e.pointerId); setSurukle(p)
          }}
          onPointerMove={(e) => {
            if (!surukle || !gozlukSurukle) return
            const p = fareNokta(e); gozlukSurukle(p.x - surukle.x, p.y - surukle.y, false); setSurukle(p)
          }}
          onPointerUp={() => { if (surukle) { gozlukSurukle?.(0, 0, true); setSurukle(null) } }}
          >
          <canvas ref={tuval} className="absolute inset-0 block h-full w-full" role="img"
            aria-label={sahne === 'menu' ? 'GRUB menüsü önizlemesi' : sahne === 'acilis' ? 'Açılış ekranı önizlemesi' : 'Kapanış ekranı önizlemesi'} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs.Root value={sahne} onValueChange={(v) => sahneDegis(v as Sahne)}>
          <Tabs.List aria-label="Hangi ekran" className="inline-flex gap-1 rounded-k bg-yuzey-2 p-1">
            {([['menu', 'Menü'], ['acilis', 'Açılış'], ['kapanis', 'Kapanış']] as const).map(([d, ad]) => (
              <Tabs.Trigger key={d} value={d}
                className="min-h-9 rounded-[4px] px-4 text-sm font-medium text-soluk transition-colors hover:text-murekkep data-[state=active]:bg-yuzey data-[state=active]:text-murekkep data-[state=active]:shadow-[0_1px_2px_oklch(0_0_0/0.12)]">
                {ad}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs.Root>
        <div className="flex items-center gap-4">
          {fk && <span className="inline-flex items-center gap-1.5 text-2xs text-soluk"><Move size={14} aria-hidden /> Gözlüğü sürükle, tekerlekle büyüt</span>}
          {sahne === 'acilis' && (
            <button type="button" onClick={yenidenOynat} className="inline-flex min-h-9 items-center gap-1.5 rounded-k px-3 text-sm font-medium text-soluk hover:bg-yuzey-2 hover:text-murekkep">
              <RotateCcw size={15} aria-hidden /> Yeniden oynat
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-2xs text-soluk">
        {sahne === 'menu' && 'Linux’ta açılışın ilk saniyeleri: GRUB menüsü. Windows’ta bu ekran yoktur.'}
        {sahne === 'acilis' && 'Linux’ta sistem yüklenirken, Windows’ta oturum açılınca görünür.'}
        {sahne === 'kapanis' && 'Linux’ta kapanırken ve yeniden başlarken, Windows’ta “Kapat” kısayoluyla görünür.'}
      </p>
    </div>
  )
}
