// Os arquivos da Release para quem atualiza: o módulo do hub (<id>-X.Y.Z.zip, do dist/) e o publicacao.json assinado, que
// descreve o módulo e o APK. Roda depois de `pnpm apk`.
// --teste <pasta>: sem o APK, com os endereços e as pastas de um GitHub de mentira em http://127.0.0.1:8787.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { zipSync } from 'fflate';
import { arquivosDaRelease, ficha, lerApp, raiz } from './app.mjs';
import { soNavegador } from './arquivos.mjs';
import { assinar, sha256 } from './assinatura.mjs';

const app = lerApp();
const i = process.argv.indexOf('--teste');
const teste = i > 0 ? process.argv[i + 1] : null;
if (i > 0 && !teste) throw new Error('Uso: kit publicacao --teste <pasta servida em 127.0.0.1:8787>');
const tag = `v${app.versao}`;

function empacotar() {
  const dist = `${raiz}dist`;
  const pronto = JSON.parse(readFileSync(`${dist}/modulo.json`, 'utf8'));
  if (pronto.versao !== app.versao) throw new Error(`dist/ está na versão ${pronto.versao}: rode \`pnpm build\`.`);
  const arquivos = {};
  for (const f of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    const caminho = `${f.parentPath}/${f.name}`.replaceAll('\\', '/');
    if (f.isFile() && !soNavegador(caminho)) arquivos[caminho.slice(dist.length + 1)] = readFileSync(caminho);
  }
  return Buffer.from(zipSync(arquivos, { level: 9, mtime: new Date(2026, 0, 1) })); // mesma entrada, mesmo arquivo
}

const gravar = (caminho, conteudo) => {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, conteudo);
};
const site = `${teste ? 'http://127.0.0.1:8787' : 'https://github.com'}/${app.repo}/releases/download/${tag}/`;
const destino = teste ? `${teste}/${app.repo}/releases/download/${tag}/` : `${raiz}release/`;
const item = (nome, bytes) => ({ url: `${site}${nome}`, tamanho: bytes.length, sha256: sha256(bytes) });

// Validade assinada: uma publicação velha não pode ser servida de novo para sempre. Longa porque o app pode ficar
// sem Release; passado o prazo, o hub para de oferecer o app até a próxima Release (Catalogo.kt).
const VALIDADE = 2 * 365 * 24 * 3600 * 1000;
const dados = { ...ficha(app), validoAte: Date.now() + VALIDADE };
const { apk, modulo, publicacao } = arquivosDaRelease(app);
if (!modulo) dados.apps = JSON.parse(readFileSync(`${raiz}apps.json`, 'utf8'));
else {
  const zip = empacotar();
  gravar(`${destino}${modulo}`, zip);
  dados.modulo = item(modulo, zip);
}
if (!teste) {
  if (!existsSync(`${raiz}release/${apk}`)) throw new Error(`Falta release/${apk}: rode \`pnpm apk\`.`);
  dados.apk = item(apk, readFileSync(`${raiz}release/${apk}`));
}
gravar(teste ? `${teste}/${app.repo}/releases/latest/download/${publicacao}` : `${destino}${publicacao}`, assinar(dados));
console.log(`${app.id} ${app.versao}: publicacao.json assinado${dados.modulo ? `, módulo de ${Math.ceil(dados.modulo.tamanho / 1024)} KB` : ''}.`);
