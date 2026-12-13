// Os ícones do APK, a partir de um desenho só (feitos em cada `kit apk`).
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

/** O desenho no meio de um quadrado de `size` px, ocupando `parte` do lado. */
async function desenho(origem, size, parte, background) {
  const lado = Math.round(size * parte);
  const img = await sharp(origem).trim().resize(lado, lado, { fit: 'contain', background: '#0000' }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input: img }]).png().toBuffer();
}

/** Clássico (48dp, fundo branco) e a frente do adaptativo (108dp; 0.52: cabe no círculo seguro de 66dp). */
export async function gerarMipmaps(origem, res) {
  for (const [nome, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    const dir = `${res}/mipmap-${nome}/`;
    mkdirSync(dir, { recursive: true });
    const classico = await desenho(origem, 48 * k, 0.8, '#ffffff');
    writeFileSync(`${dir}ic_launcher.png`, classico);
    writeFileSync(`${dir}ic_launcher_round.png`, classico);
    writeFileSync(`${dir}ic_launcher_foreground.png`, await desenho(origem, 108 * k, 0.52, '#00000000'));
  }
}
