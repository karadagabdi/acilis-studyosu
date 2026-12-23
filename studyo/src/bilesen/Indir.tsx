// Paketi indirme ve kurulum komutları
import { useState } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import { Check, Copy, Download, LoaderCircle } from 'lucide-react'
import type { Ayarlar } from '../tasarim'
import { paketUret, type Gorseller } from '../uretim/tema'
import { Dugme } from './Kontroller'

function Komut({ baslik, satirlar }: { baslik: string; satirlar: string[] }) {
  const [kopyalandi, setKopyalandi] = useState(false)
  const metin = satirlar.join('\n')
  return (
    <figure className="overflow-hidden rounded-k border border-cizgi bg-yuzey">
      <figcaption className="flex items-center justify-between border-b border-cizgi py-1 pl-3 pr-1 text-2xs text-soluk">
        {baslik}
        <button type="button" aria-label={`${baslik}: kopyala`}
          onClick={() => navigator.clipboard.writeText(metin).then(() => { setKopyalandi(true); setTimeout(() => setKopyalandi(false), 1600) })}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-[4px] px-2 font-medium hover:bg-yuzey-2 hover:text-murekkep">
          {kopyalandi ? <><Check size={14} aria-hidden /> Kopyalandı</> : <><Copy size={14} aria-hidden /> Kopyala</>}
        </button>
      </figcaption>
      <pre className="overflow-x-auto px-3 py-2.5 font-mono text-[13px] leading-relaxed"><code>{metin}</code></pre>
    </figure>
  )
}

const LINUX = [
  'cd "$(xdg-user-dir DOWNLOAD 2>/dev/null || echo ~/Downloads)"',
  'tar xzf acilis-studyosu-linux.tar.gz',
  'cd acilis-studyosu-linux',
  'sudo ./kur.sh',
]
const WINDOWS = [
  'cd "$env:USERPROFILE\\Downloads"',
  'Expand-Archive .\\acilis-studyosu-windows.zip -DestinationPath . -Force',
  'cd .\\acilis-studyosu-windows',
  'powershell -NoProfile -ExecutionPolicy Bypass -File .\\kur.ps1',
]

export default function Indir({ a, g, hazir }: { a: Ayarlar; g: Gorseller | null; hazir: boolean }) {
  const [sistem, setSistem] = useState<'linux' | 'windows'>(() => (navigator.userAgent.includes('Windows') ? 'windows' : 'linux'))
  const [durum, setDurum] = useState<'bos' | 'uretiliyor' | 'indi' | 'hata'>('bos')
  const [hata, setHata] = useState('')

  const indir = async () => {
    if (!g) return
    setDurum('uretiliyor'); setHata('')
    try {
      const { blob, ad } = await paketUret(a, g, sistem)
      const url = URL.createObjectURL(blob)
      const el = document.createElement('a'); el.href = url; el.download = ad; el.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      setDurum('indi')
    } catch (e) {
      setHata(e instanceof Error ? e.message : String(e)); setDurum('hata')
    }
  }

  return (
    <Tabs.Root value={sistem} onValueChange={(v) => { setSistem(v as 'linux' | 'windows'); setDurum('bos') }}>
      <Tabs.List aria-label="İşletim sistemi" className="mb-5 grid grid-cols-2 gap-1 rounded-k bg-yuzey-2 p-1">
        {(['linux', 'windows'] as const).map((s) => (
          <Tabs.Trigger key={s} value={s}
            className="min-h-10 rounded-[4px] text-sm font-medium text-soluk transition-colors hover:text-murekkep data-[state=active]:bg-yuzey data-[state=active]:text-murekkep data-[state=active]:shadow-[0_1px_2px_oklch(0_0_0/0.12)]">
            {s === 'linux' ? 'Linux' : 'Windows'}
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      <Dugme tur="birincil" onClick={indir} disabled={!hazir || durum === 'uretiliyor'} className="w-full min-h-12 text-base"
        style={{ background: a.renk.zemin, color: a.renk.yazi }}>
        {durum === 'uretiliyor' ? <LoaderCircle size={18} className="animate-spin" aria-hidden /> : <Download size={18} aria-hidden />}
        {durum === 'uretiliyor' ? 'Paket hazırlanıyor…' : sistem === 'linux' ? 'Linux paketini indir' : 'Windows paketini indir'}
      </Dugme>
      <p className="mt-2 text-2xs text-soluk" aria-live="polite">
        {durum === 'indi' && 'İndirildi. Şimdi aşağıdaki komutları sırayla çalıştır.'}
        {durum === 'hata' && <span className="text-hata">Paket üretilemedi: {hata}</span>}
        {durum === 'bos' && (sistem === 'linux' ? 'acilis-studyosu-linux.tar.gz iner. Debian tabanlı dağıtımlarda (Debian, Ubuntu, Mint, MX, Pop!_OS, Zorin) GRUB ile çalışır.' : 'acilis-studyosu-windows.zip iner. Windows 10 ve 11’de, yönetici izni olmadan çalışır.')}
      </p>

      <Tabs.Content value="linux" className="mt-5 space-y-4">
        <Komut baslik="Uçbirimde (Ctrl+Alt+T)" satirlar={LINUX} />
        <ul className="space-y-1.5 text-sm text-soluk">
          <li>Kurulum önce yedek alır; bir adım bile hata verirse yaptığı her şeyi geri alır.</li>
          <li>Yeni açılış yarıda kalırsa bir sonraki açılışta eski açılış kendiliğinden gelir. Menüde “Eski açılış (yedek)” satırı da hep durur.</li>
          <li>Temayı değiştirmek için yeni paket indirip aynı komutları çalıştır: yalnızca görünüm değişir.</li>
        </ul>
        <Komut baslik="Durum ve geri alma" satirlar={['acilis durum', 'sudo acilis geri-al   # her şeyi ilk hâline döndürür']} />
      </Tabs.Content>
      <Tabs.Content value="windows" className="mt-5 space-y-4">
        <p className="text-sm">En kolayı: zip’i aç, içindeki <b className="font-semibold">Kur.cmd</b> dosyasına çift tıkla. Ya da PowerShell’de:</p>
        <Komut baslik="PowerShell" satirlar={WINDOWS} />
        <ul className="space-y-1.5 text-sm text-soluk">
          <li>Windows kendi açılış logosunun değiştirilmesine izin vermez. Bu paket, oturum açılınca karşılama animasyonunu tam ekran oynatır.</li>
          <li>Masaüstüne gelen “Kapat” kısayolu veda yazısını gösterip bilgisayarı kapatır.</li>
          <li>Sistem dosyalarına dokunmaz, yönetici izni istemez.</li>
        </ul>
        <Komut baslik="Kaldırma" satirlar={['powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\\AcilisStudyosu\\kaldir.ps1"']} />
      </Tabs.Content>
    </Tabs.Root>
  )
}
