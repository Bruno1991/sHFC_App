// Monta o APK (casca + a versão atual de cada módulo): copia o dist/ para os assets e roda o Gradle.
// `pnpm apk` = o oficial, em release/; `node scripts/apk.mjs --teste` = o app de teste (debug, catálogo do computador).
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { casca, modulos, raiz } from './alvos.mjs';
import { gradle } from './gradle.mjs';

const teste = process.argv.includes('--teste');
for (const a of [casca, ...modulos]) if (!existsSync(`${raiz}${a.dist}/modulo.json`)) throw new Error(`Falta ${a.dist}: rode \`pnpm build\` antes.`);
const www = `${raiz}android/app/src/main/assets/www`;
rmSync(www, { recursive: true, force: true });
cpSync(`${raiz}dist`, www, { recursive: true });

const tipo = teste ? 'debug' : 'release';
// Saída limpa: sem isso, faltando a assinatura, o APK de um build anterior seria copiado com o nome novo.
const out = `${raiz}android/app/build/outputs/apk/${tipo}`;
rmSync(out, { recursive: true, force: true });
const status = gradle([teste ? 'assembleDebug' : 'assembleRelease']);
if (status !== 0) process.exit(status);
if (!existsSync(`${out}/app-${tipo}.apk`)) throw new Error('APK sem assinatura: configure as variáveis FERRAMENTAS_KEYSTORE_* e FERRAMENTAS_KEY_* no C:/dev/.env.');
mkdirSync(`${raiz}release`, { recursive: true });
const destino = `${raiz}release/FerramentasDeCampo-${casca.versao}${teste ? '-teste' : ''}.apk`;
cpSync(`${out}/app-${tipo}.apk`, destino);
console.log(`APK pronto: ${destino}`);
