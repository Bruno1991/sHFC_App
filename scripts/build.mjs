// Build web: `pnpm build` (tudo) ou `pnpm build trafo` (só um). Cada alvo sai inteiro e sozinho em dist/.
import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'vite';
import { alvo, casca, modulos, raiz } from './alvos.mjs';
import { isUnusedAsset } from './unused-assets.mjs';

const ids = process.argv.slice(2);
if (!ids.length) rmSync(`${raiz}dist`, { recursive: true, force: true });
for (const a of ids.length ? ids.map(alvo) : [casca, ...modulos]) {
  process.env.ALVO = a.id;
  const tmp = `${raiz}dist/.tmp/${a.id}`;
  await build({ configFile: `${raiz}vite.config.ts`, logLevel: 'warn', build: { outDir: tmp, emptyOutDir: true } });
  rmSync(`${raiz}${a.dist}`, { recursive: true, force: true });
  cpSync(tmp, `${raiz}${a.dist}`, { recursive: true, filter: (p) => !isUnusedAsset(p) });
  // O Android lê daqui a versão, o nome e a casca mínima do pacote.
  const { pasta: _pasta, dist: _dist, ...dados } = a;
  writeFileSync(`${raiz}${a.dist}/modulo.json`, JSON.stringify(dados));
  console.log(`${a.id} ${a.versao} -> ${a.dist}`);
}
rmSync(`${raiz}dist/.tmp`, { recursive: true, force: true });
writeFileSync(`${raiz}dist/index.html`, '<!doctype html><meta http-equiv="refresh" content="0;url=inicio/">');
