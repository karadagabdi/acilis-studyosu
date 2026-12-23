// Küçük, tek biçimli kontroller (Radix temelli)
import * as Slider from '@radix-ui/react-slider'
import * as Switch from '@radix-ui/react-switch'
import * as ToggleGroup from '@radix-ui/react-toggle-group'
import { useId, type ReactNode } from 'react'

export function Bolum({ baslik, aciklama, children, sag }: { baslik: string; aciklama?: string; children: ReactNode; sag?: ReactNode }) {
  return (
    <section className="border-t border-cizgi py-7 first:border-t-0 first:pt-2">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.01em]">{baslik}</h2>
          {aciklama && <p className="mt-0.5 text-sm text-soluk">{aciklama}</p>}
        </div>
        {sag}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  )
}

export function Etiket({ children, htmlFor, ek }: { children: ReactNode; htmlFor?: string; ek?: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
      <label htmlFor={htmlFor} className="font-medium">{children}</label>
      {ek && <span className="text-2xs tabular-nums text-soluk">{ek}</span>}
    </div>
  )
}

export function Kaydirici({ etiket, deger, min, max, adim = 1, degis, goster }: {
  etiket: string; deger: number; min: number; max: number; adim?: number; degis: (v: number) => void; goster?: (v: number) => string
}) {
  const id = useId()
  return (
    <div>
      <Etiket htmlFor={id} ek={goster ? goster(deger) : deger}>{etiket}</Etiket>
      <Slider.Root id={id} className="relative flex h-6 w-full touch-none select-none items-center" value={[deger]} min={min} max={max} step={adim}
        onValueChange={([v]) => degis(v)} aria-label={etiket}>
        <Slider.Track className="relative h-1 grow rounded-full bg-cizgi">
          <Slider.Range className="absolute h-full rounded-full bg-murekkep" />
        </Slider.Track>
        <Slider.Thumb className="block size-5 rounded-full border-2 border-murekkep bg-yuzey shadow-[0_1px_2px_oklch(0_0_0/0.2)] transition-transform duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-odak active:scale-95" />
      </Slider.Root>
    </div>
  )
}

export function Anahtar({ etiket, aciklama, acik, degis, kapali }: { etiket: string; aciklama?: string; acik: boolean; degis: (v: boolean) => void; kapali?: boolean }) {
  const id = useId()
  return (
    <div className={`flex items-center justify-between gap-4 ${kapali ? 'opacity-45' : ''}`}>
      <label htmlFor={id} className="text-sm">
        <span className="font-medium">{etiket}</span>
        {aciklama && <span className="block text-2xs text-soluk">{aciklama}</span>}
      </label>
      <Switch.Root id={id} checked={acik} onCheckedChange={degis} disabled={kapali}
        className="relative h-6 w-11 shrink-0 cursor-pointer rounded-full bg-cizgi transition-colors duration-200 data-[state=checked]:bg-murekkep disabled:cursor-not-allowed">
        <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-yuzey shadow-sm transition-transform duration-200 ease-cik data-[state=checked]:translate-x-[22px]" />
      </Switch.Root>
    </div>
  )
}

export function Secenekler<T extends string>({ etiket, deger, degis, secenekler }: {
  etiket: string; deger: T; degis: (v: T) => void; secenekler: { deger: T; ad: string; ipucu?: string }[]
}) {
  return (
    <div>
      <Etiket>{etiket}</Etiket>
      <ToggleGroup.Root type="single" value={deger} onValueChange={(v) => v && degis(v as T)} aria-label={etiket}
        className="grid gap-1 rounded-k bg-yuzey-2 p-1" style={{ gridTemplateColumns: `repeat(${secenekler.length}, minmax(0, 1fr))` }}>
        {secenekler.map((s) => (
          <ToggleGroup.Item key={s.deger} value={s.deger} title={s.ipucu}
            className="min-h-9 rounded-[4px] px-2 text-sm font-medium text-soluk transition-colors duration-150 hover:text-murekkep data-[state=on]:bg-yuzey data-[state=on]:text-murekkep data-[state=on]:shadow-[0_1px_2px_oklch(0_0_0/0.12)]">
            {s.ad}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  )
}

export function MetinAlani({ etiket, ipucu, deger, degis, enCok = 60 }: { etiket: string; ipucu?: string; deger: string; degis: (v: string) => void; enCok?: number }) {
  const id = useId()
  const bos = deger.trim() === ''
  return (
    <div>
      <Etiket htmlFor={id} ek={`${deger.length}/${enCok}`}>{etiket}</Etiket>
      <input id={id} value={deger} maxLength={enCok} onChange={(e) => degis(e.target.value)} spellCheck={false}
        aria-invalid={bos} aria-describedby={ipucu ? id + 'i' : undefined}
        className="h-11 w-full rounded-k border border-cizgi bg-yuzey px-3 text-base transition-colors hover:border-soluk focus:border-murekkep focus:outline-none aria-[invalid=true]:border-hata" />
      {bos ? <p className="mt-1 text-2xs text-hata">Boş bırakılamaz.</p> : ipucu && <p id={id + 'i'} className="mt-1 text-2xs text-soluk">{ipucu}</p>}
    </div>
  )
}

export function Dugme({ children, onClick, tur = 'ikincil', disabled, className = '', title, style }: {
  children: ReactNode; onClick?: () => void; tur?: 'birincil' | 'ikincil' | 'sade'; disabled?: boolean; className?: string; title?: string; style?: React.CSSProperties
}) {
  const t = {
    birincil: 'border border-murekkep/80 font-semibold shadow-[0_1px_0_oklch(0_0_0/0.25)] hover:brightness-110 active:translate-y-px',
    ikincil: 'border border-cizgi bg-yuzey font-medium hover:border-soluk active:bg-yuzey-2',
    sade: 'font-medium text-soluk hover:text-murekkep hover:bg-yuzey-2',
  }[tur]
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title} style={style}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-k px-4 text-sm transition-[filter,background-color,border-color,color,transform] duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${t} ${className}`}>
      {children}
    </button>
  )
}
