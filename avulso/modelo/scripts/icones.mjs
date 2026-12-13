// Ícones do APK (mipmap-*) a partir de design/icone.png: rode com `pnpm icons` depois de trocar o desenho.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = fileURLToPath(new URL('../', import.meta.url));
const res = `${raiz}android/app/src/main/res/`;

/** O desenho no meio de um quadrado de `size` px, ocupando `parte` do lado. */
async function desenho(size, parte, background) {
  const lado = Math.round(size * parte);
  const img = await sharp(`${raiz}design/icone.png`).trim().resize(lado, lado, { fit: 'contain', background: '#0000' }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input: img }]).png().toBuffer();
}
// Clássico (48dp, fundo branco) e a frente do adaptativo (108dp; 0.52: cabe no círculo seguro de 66dp).
for (const [nome, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const dir = `${res}mipmap-${nome}/`;
  mkdirSync(dir, { recursive: true });
  const classico = await desenho(48 * k, 0.8, '#ffffff');
  writeFileSync(`${dir}ic_launcher.png`, classico);
  writeFileSync(`${dir}ic_launcher_round.png`, classico);
  writeFileSync(`${dir}ic_launcher_foreground.png`, await desenho(108 * k, 0.52, '#00000000'));
}
const adaptativo = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
mkdirSync(`${res}mipmap-anydpi-v26/`, { recursive: true });
for (const n of ['ic_launcher', 'ic_launcher_round']) writeFileSync(`${res}mipmap-anydpi-v26/${n}.xml`, adaptativo);
console.log('Ícones gerados.');
