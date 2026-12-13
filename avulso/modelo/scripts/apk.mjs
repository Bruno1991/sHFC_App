// Monta o APK offline: copia o build web (dist/m/__ID__/) para dentro do app Android e roda o Gradle.
// Uso: `pnpm apk` (faz o `vite build` antes). Saída: release/__APK__-<versão>.apk, assinado com a
// chave de C:\dev\.secrets (variáveis __ENV___* em C:\dev\.env).
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gradle } from './gradle.mjs';
import { isUnusedAsset } from './unused-assets.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = `${root}dist/m/__ID__`;
const www = `${root}android/app/src/main/assets/www`;
const version = JSON.parse(readFileSync(`${root}package.json`, 'utf8')).version;

if (!existsSync(`${dist}/index.html`)) throw new Error('dist/ vazio: rode `pnpm build` antes (ou use `pnpm apk`).');

rmSync(www, { recursive: true, force: true });
cpSync(dist, www, { recursive: true, filter: (path) => !isUnusedAsset(path) });

// Saída limpa: sem isso, faltando a assinatura, um app-release.apk de um build anterior seria copiado com o nome novo.
const out = `${root}android/app/build/outputs/apk/release`;
rmSync(out, { recursive: true, force: true });

const status = gradle(['assembleRelease']);
if (status !== 0) process.exit(status);

if (!existsSync(`${out}/app-release.apk`)) {
  throw new Error(
    'APK sem assinatura: configure __ENV___KEYSTORE_FILE/_PASSWORD e __ENV___KEY_ALIAS/_KEY_PASSWORD no C:/dev/.env (veja "APK" no README).',
  );
}
mkdirSync(`${root}release`, { recursive: true });
const target = `${root}release/__APK__-${version}.apk`;
cpSync(`${out}/app-release.apk`, target);
console.log(`APK pronto: ${target}`);
