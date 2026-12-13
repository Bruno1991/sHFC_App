// Leva o kit para os apps: empacota kit/ e troca a versão em vendor/ de cada projeto vizinho (ou só dos pedidos).
// Cada app guarda a versão que usa: nada muda nele até este comando, e ele compila sem depender deste repositório.
// Uso: pnpm kit:enviar [id...]   (mudou o kit? suba a versão em kit/package.json antes)
import { execSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('kit/package.json', 'utf8'));
const arquivo = `kit-campo-${version}.tgz`;
execSync('pnpm pack --pack-destination ../release', { cwd: 'kit', stdio: 'inherit' });

const pedidos = process.argv.slice(2);
for (const { id, repo } of JSON.parse(readFileSync('apps.json', 'utf8'))) {
  if (pedidos.length && !pedidos.includes(id)) continue;
  const app = `../${repo.split('/')[1]}`;
  mkdirSync(`${app}/vendor`, { recursive: true });
  for (const f of readdirSync(`${app}/vendor`)) if (f.startsWith('kit-campo-')) rmSync(`${app}/vendor/${f}`);
  copyFileSync(`release/${arquivo}`, `${app}/vendor/${arquivo}`);
  const pkg = readFileSync(`${app}/package.json`, 'utf8');
  writeFileSync(`${app}/package.json`, pkg.replace(/"kit-campo": "[^"]*"/, `"kit-campo": "file:vendor/${arquivo}"`));
  // Reempacotado com a mesma versão (kit em desenvolvimento), o conteúdo mudou: a entrada antiga do lockfile não serve.
  execSync('pnpm install --no-frozen-lockfile --update-checksums', { cwd: app, stdio: 'inherit' });
  console.log(`${id}: kit ${version}`);
}
