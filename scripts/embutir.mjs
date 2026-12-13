// Põe em dist/m/<id>/ a última versão publicada de cada app da lista (apps.json), para o hub já abrir com tudo sem
// internet. O código dos apps não fica aqui: vem da Release de cada um, conferido pela assinatura.
// `--local`: usa a pasta release/ de cada projeto vizinho (feita por `kit publicacao`), para testar antes de publicar.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { unzipSync } from 'fflate';
import { conferir, sha256 } from '../kit/scripts/assinatura.mjs';

const local = process.argv.includes('--local');
const apps = JSON.parse(readFileSync('apps.json', 'utf8'));

async function baixar(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: o GitHub respondeu ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

rmSync('dist/m', { recursive: true, force: true });
for (const { id, repo } of apps) {
  const pasta = `../${repo.split('/')[1]}/release/`;
  const p = conferir((local ? readFileSync(`${pasta}publicacao.json`) : await baixar(`https://github.com/${repo}/releases/latest/download/publicacao.json`)).toString('utf8'));
  if (p.id !== id || !p.modulo) throw new Error(`${repo}: a publicação não tem o módulo "${id}"`);
  const zip = local ? readFileSync(pasta + p.modulo.url.split('/').pop()) : await baixar(p.modulo.url);
  if (sha256(zip) !== p.modulo.sha256) throw new Error(`${id}: o módulo não é o da publicação`);
  for (const [nome, bytes] of Object.entries(unzipSync(zip))) {
    mkdirSync(dirname(`dist/m/${id}/${nome}`), { recursive: true });
    writeFileSync(`dist/m/${id}/${nome}`, bytes);
  }
  console.log(`${id} ${p.versao} (${local ? 'local' : 'Release'})`);
}
writeFileSync('dist/index.html', '<!doctype html><meta http-equiv="refresh" content="0;url=inicio/">');
