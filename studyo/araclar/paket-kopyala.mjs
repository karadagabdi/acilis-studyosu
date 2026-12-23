// ../paket klasörünü public/paket altına kopyalar ve dosya listesini (izinleriyle) yazar.
// Sayfa, indirilen paketi bu dosyalardan ve tarayıcıda üretilen temadan birleştirir.
import { cpSync, rmSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
const kok = fileURLToPath(new URL('..', import.meta.url))
const kaynak = join(kok, '../paket'), hedef = join(kok, 'public/paket')
rmSync(hedef, { recursive: true, force: true })
cpSync(kaynak, hedef, { recursive: true })
const liste = []
const gez = (d) => {
  for (const ad of readdirSync(d).sort()) {
    const y = join(d, ad), s = statSync(y)
    if (s.isDirectory()) gez(y)
    else liste.push({ yol: relative(hedef, y), calisir: (s.mode & 0o111) !== 0 })
  }
}
gez(hedef)
writeFileSync(join(hedef, 'liste.json'), JSON.stringify(liste, null, 1))
// MediaPipe'ın wasm dosyaları da sayfayla birlikte sunulur: dışarıya istek gitmez
const wasm = join(kok, 'public/wasm'); mkdirSync(wasm, { recursive: true })
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'])
  cpSync(join(kok, 'node_modules/@mediapipe/tasks-vision/wasm', f), join(wasm, f))
console.log(`paket: ${liste.length} dosya`)
