// Ícones a partir de design/<id>.png (`pnpm icons`): o de cada página (public/icone.png) e os do APK (mipmap-*).
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { casca, modulos, raiz } from './alvos.mjs';

for (const a of [casca, ...modulos]) {
  mkdirSync(`${raiz}${a.pasta}/public`, { recursive: true });
  writeFileSync(`${raiz}${a.pasta}/public/icone.png`, await sharp(`${raiz}design/${a.id}.png`).resize(256, 256).png().toBuffer());
}

/** O desenho no meio de um quadrado de `size` px, ocupando `parte` do lado. */
async function desenho(size, parte, background) {
  const lado = Math.round(size * parte);
  const img = await sharp(`${raiz}design/casca.png`).trim().resize(lado, lado, { fit: 'contain', background: '#0000' }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input: img }]).png().toBuffer();
}
// Clássico (48dp, fundo branco) e a frente do adaptativo (108dp; 0.52: cabe no círculo seguro de 66dp).
for (const [nome, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const dir = `${raiz}android/app/src/main/res/mipmap-${nome}/`;
  const classico = await desenho(48 * k, 0.8, '#ffffff');
  writeFileSync(`${dir}ic_launcher.png`, classico);
  writeFileSync(`${dir}ic_launcher_round.png`, classico);
  writeFileSync(`${dir}ic_launcher_foreground.png`, await desenho(108 * k, 0.52, '#00000000'));
}
console.log('Ícones gerados.');
