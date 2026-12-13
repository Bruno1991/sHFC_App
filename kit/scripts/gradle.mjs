// O projeto Android de cada app é gerado em android/ (fora do git) a partir do kit: muda só o que está em app.json.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { ehHub, kit, lerApp, raiz } from './app.mjs';
import { gerarMipmaps } from './mipmaps.mjs';

const android = `${raiz}android`;
const GERADO = /[\\/](build|\.gradle|\.kotlin|local\.properties)$/;

export async function prepararAndroid() {
  const app = lerApp();
  const { pacote, rotulo, apk, chave, gps = false, icone = 'design/icone.png' } = app.android;
  rmSync(`${android}/app/src`, { recursive: true, force: true }); // o que saiu do kit não fica para trás
  cpSync(`${kit}android`, android, { recursive: true, filter: (p) => !GERADO.test(p) });
  const inicio = ehHub(app) ? 'inicio/index.html' : `m/${app.id}/index.html`;
  const dados = { id: app.id, pacote, rotulo, apk, chave, inicio, repo: app.repo, versao: app.versao };
  writeFileSync(`${android}/app.json`, JSON.stringify(dados, null, 2));
  if (!gps) {
    // App que não usa o GPS não pede a localização.
    const manifesto = `${android}/app/src/main/AndroidManifest.xml`;
    writeFileSync(manifesto, readFileSync(manifesto, 'utf8').replace(/<!-- gps -->[\s\S]*?<!-- \/gps -->/, ''));
  }
  const res = `${android}/app/src/main/res`;
  if (existsSync(`${raiz}res`)) cpSync(`${raiz}res`, res, { recursive: true }); // ícone próprio, já pronto
  else await gerarMipmaps(`${raiz}${icone}`, res);
  const sdk = `${process.env.LOCALAPPDATA ?? ''}/Android/Sdk`.replaceAll('\\', '/');
  if (!existsSync(`${android}/local.properties`) && !process.env.ANDROID_HOME && existsSync(sdk)) writeFileSync(`${android}/local.properties`, `sdk.dir=${sdk}\n`);
  mkdirSync(`${android}/app/src/main/assets`, { recursive: true });
  return android;
}

/** Roda o Gradle com o JDK 17 de C:\dev se o JAVA_HOME não estiver definido; devolve o código de saída. */
export function gradle(tarefas) {
  const javaHome = process.env.JAVA_HOME || (existsSync('C:/dev/jdk-17.0.2') ? 'C:/dev/jdk-17.0.2' : undefined);
  const windows = process.platform === 'win32';
  const gradlew = `${android}/${windows ? 'gradlew.bat' : 'gradlew'}`;
  const r = spawnSync(windows ? `"${gradlew}"` : gradlew, [...tarefas, '--console=plain'], {
    cwd: android,
    stdio: 'inherit',
    shell: windows,
    env: { ...process.env, ...(javaHome ? { JAVA_HOME: javaHome } : {}) },
  });
  return r.status ?? 1;
}
