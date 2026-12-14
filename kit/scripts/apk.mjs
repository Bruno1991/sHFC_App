// Monta o APK com o dist/ atual. O hub leva a tela inicial e os módulos embutidos; um app separado leva só ele mesmo.
// `--teste`: app ao lado do oficial (pacote .teste), que procura atualização em http://127.0.0.1:8787.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { arquivosDaRelease, ehHub, lerApp, raiz } from './app.mjs';
import { soNavegador } from './arquivos.mjs';
import { gradle, prepararAndroid } from './gradle.mjs';

const app = lerApp();
const tipo = process.argv.includes('--teste') ? 'debug' : 'release';
const ficha = `${raiz}dist/${ehHub(app) ? 'inicio/' : ''}modulo.json`;
if (!existsSync(ficha)) throw new Error('dist/ vazio: rode `pnpm build` antes.');

const android = await prepararAndroid();
const www = `${android}/app/src/main/assets/www`;
rmSync(www, { recursive: true, force: true });
cpSync(`${raiz}dist`, ehHub(app) ? www : `${www}/m/${app.id}`, { recursive: true, filter: (p) => !soNavegador(p) });
if (ehHub(app)) cpSync(`${raiz}apps.json`, `${www}/apps.json`);

// Saída limpa: sem isso, faltando a assinatura, o APK de um build anterior seria copiado com o nome novo.
const out = `${android}/app/build/outputs/apk/${tipo}`;
rmSync(out, { recursive: true, force: true });
const status = gradle([tipo === 'debug' ? 'assembleDebug' : 'assembleRelease']);
if (status !== 0) process.exit(status);
if (!existsSync(`${out}/app-${tipo}.apk`)) throw new Error(`APK sem assinatura: configure ${app.android.chave}_KEYSTORE_FILE/_PASSWORD e ${app.android.chave}_KEY_ALIAS/_PASSWORD no .env.`);
mkdirSync(`${raiz}release`, { recursive: true });
const { apk } = arquivosDaRelease(app);
const destino = `${raiz}release/${tipo === 'debug' ? apk.replace('.apk', '-teste.apk') : apk}`;
cpSync(`${out}/app-${tipo}.apk`, destino);
console.log(`APK pronto: ${destino}`);
