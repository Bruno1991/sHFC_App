// Ícone da página (<pasta>/icone.png, padrão public/) a partir de design/icone.png: rode depois de trocar o desenho.
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { raiz } from './app.mjs';

const pasta = `${raiz}${process.argv[2] ?? 'public'}`;
mkdirSync(pasta, { recursive: true });
writeFileSync(`${pasta}/icone.png`, await sharp(`${raiz}design/icone.png`).resize(256, 256).png().toBuffer());
console.log(`${pasta}/icone.png gerado.`);
