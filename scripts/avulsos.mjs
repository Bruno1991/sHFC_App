// Apps separados (um repositório por app, ao lado deste): `pnpm avulsos [id]` copia para lá a base (comum/), o módulo
// com os testes dele e o molde do APK (avulso/modelo + avulso/<id>). `--conferir` só diz se algum ficou para trás.
// Do app separado são só: a versão (package.json), o pnpm-lock, os ícones do APK e o histórico do git.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { raiz } from './alvos.mjs';

const apps = JSON.parse(readFileSync(`${raiz}avulso/apps.json`, 'utf8'));
const conferir = process.argv.includes('--conferir');
const pedidos = process.argv.slice(2).filter((a) => !a.startsWith('--'));
/** Pastas inteiras deste script: o que sobrar nelas sai. */
const GERADAS = ['app', 'comum', 'modulos', 'scripts', 'tests', 'android/app/src'];
const BINARIO = /\.(png|jar|woff2|pdf)$/;
/** Pacote do Kotlin do hub e do molde, trocado pelo do app. */
const MODELO = 'br.saile.ferramentas';
/** Iguais aos do hub, byte a byte ou só com o pacote trocado. */
const DO_HUB = [
  ...['tsconfig.json', 'vitest.config.ts', 'playwright.config.ts', 'pnpm-workspace.yaml', '.gitattributes'],
  ...['unused-assets', 'render-logo', 'gradle', 'test-android'].map((f) => `scripts/${f}.mjs`),
  ...['build.gradle.kts', 'gradle.properties', 'gradlew', 'gradlew.bat', 'gradle/wrapper/gradle-wrapper.jar', 'gradle/wrapper/gradle-wrapper.properties', 'app/proguard-rules.pro'].map((f) => `android/${f}`),
  ...['main/java/br/saile/ferramentas/RegrasArquivo.kt', 'test/java/br/saile/ferramentas/RegrasArquivoTest.kt', 'main/res/xml/file_paths.xml', 'main/res/mipmap-anydpi-v26/ic_launcher.xml', 'main/res/mipmap-anydpi-v26/ic_launcher_round.xml'].map((f) => `android/app/src/${f}`),
];

/** Arquivos de uma pasta, com o caminho relativo a ela. */
const listar = (pasta) =>
  !existsSync(pasta)
    ? []
    : readdirSync(pasta, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => relative(pasta, join(f.parentPath, f.name)).replaceAll('\\', '/'));

function montar(id, app, destino) {
  const arquivos = new Map();
  const por = (origem, para, tokens = false) => {
    let b = readFileSync(origem);
    if (tokens && !BINARIO.test(origem)) {
      let s = b.toString('utf8').replaceAll('__ID__', id).replaceAll(MODELO, app.PACOTE);
      for (const [k, v] of Object.entries(app)) if (typeof v === 'string') s = s.replaceAll(`__${k}__`, v);
      b = Buffer.from(s);
    }
    arquivos.set(para.replace(MODELO.replaceAll('.', '/'), app.PACOTE.replaceAll('.', '/')), b);
  };
  const pasta = (de, para, tokens) => listar(`${raiz}${de}`).forEach((f) => por(`${raiz}${de}/${f}`, para ? `${para}/${f}` : f, tokens));

  for (const p of ['comum', `modulos/${id}`, 'tests/unit/comum', `tests/unit/${id}`, `tests/e2e/${id}`, `tests/e2e/__snapshots__/${id}`]) pasta(p, p);
  for (const f of DO_HUB) por(`${raiz}${f}`, f, f.startsWith('android/'));
  for (const f of app.design) por(`${raiz}design/${f}`, `design/${f}`);
  por(`${raiz}design/${id}.png`, 'design/icone.png');
  // Por cima da base: o atualizador do app separado e o que é só deste app.
  pasta('avulso/modelo', '', true);
  pasta(`avulso/${id}`, '', true);
  const trocar = (f, ...pares) => {
    let s = arquivos.get(f).toString('utf8');
    for (const [de, para] of pares) {
      if (!s.includes(de)) throw new Error(`${f}: "${de}" não existe mais; ajuste scripts/avulsos.mjs`);
      s = s.replaceAll(de, para);
    }
    arquivos.set(f, Buffer.from(s));
  };
  trocar('playwright.config.ts', ['4175', app.PORTA], [`url: 'http://localhost:${app.PORTA}'`, `url: 'http://localhost:${app.PORTA}/m/${id}/index.html'`]);
  // O Tailwind só lê a raiz do Vite, que aqui é app/: sem isto, as classes que só o módulo usa somem.
  trocar('comum/styles.css', ["@source './';", "@source './';\n@source '../modulos';"]);
  trocar('tsconfig.json', ['"casca"', '"app"']);

  const hub = JSON.parse(readFileSync(`${raiz}package.json`, 'utf8'));
  const { fflate: _fflate, ...devDependencies } = hub.devDependencies; // só os pacotes do hub usam
  const atual = `${destino}/package.json`;
  const modulo = JSON.parse(readFileSync(`${raiz}modulos/${id}/modulo.json`, 'utf8'));
  const pkg = {
    name: app.pasta.toLowerCase().replaceAll('_', '-').replace(/-app$/, ''),
    private: true,
    version: existsSync(atual) ? JSON.parse(readFileSync(atual, 'utf8')).version : '1.0.0',
    description: `${modulo.nome}: ${modulo.descricao}`,
    type: 'module',
    scripts: {
      dev: 'vite --host 0.0.0.0 --port 5173',
      build: 'vite build',
      preview: 'vite preview --config vite.preview.config.ts',
      lint: 'tsc --noEmit',
      test: 'vitest run',
      'test:e2e': 'playwright test',
      'test:android': 'node scripts/test-android.mjs',
      check: 'pnpm lint && pnpm test && pnpm test:android && pnpm build && pnpm test:e2e',
      icons: 'node scripts/icones.mjs',
      logo: 'node scripts/render-logo.mjs',
      apk: 'vite build && node scripts/apk.mjs',
      release: 'node scripts/release.mjs',
    },
    engines: hub.engines,
    packageManager: hub.packageManager,
    dependencies: hub.dependencies,
    devDependencies,
  };
  arquivos.set('package.json', Buffer.from(`${JSON.stringify(pkg, null, 2)}\n`));
  return arquivos;
}

/** Fim de linha não conta: o git do Windows troca. */
const igual = (nome, a, b) => (BINARIO.test(nome) ? a.equals(b) : a.toString('utf8').replaceAll('\r\n', '\n') === b.toString('utf8').replaceAll('\r\n', '\n'));

let atrasados = 0;
for (const id of pedidos.length ? pedidos : Object.keys(apps)) {
  const app = apps[id];
  if (!app) throw new Error(`App separado desconhecido: ${id} (existem: ${Object.keys(apps).join(', ')})`);
  const destino = `${raiz}../${app.pasta}`;
  const arquivos = montar(id, app, destino);
  const mudou = [...arquivos].filter(([f, b]) => !existsSync(`${destino}/${f}`) || !igual(f, readFileSync(`${destino}/${f}`), b)).map(([f]) => f);
  const sobra = GERADAS.flatMap((p) => listar(`${destino}/${p}`).map((f) => `${p}/${f}`)).filter((f) => !arquivos.has(f) && !/\/res\/mipmap-|\/assets\/www\//.test(f));
  if (conferir) {
    atrasados += mudou.length + sobra.length;
  } else {
    for (const f of mudou) {
      mkdirSync(dirname(`${destino}/${f}`), { recursive: true });
      writeFileSync(`${destino}/${f}`, arquivos.get(f));
    }
    for (const f of sobra) rmSync(`${destino}/${f}`);
  }
  console.log(`${app.pasta}: ${mudou.length + sobra.length ? `${mudou.length} arquivo(s) ${conferir ? 'diferentes' : 'copiados'}, ${sobra.length} a menos` : 'em dia'}`);
}
if (atrasados) {
  console.error('Rode `pnpm avulsos` e teste os apps separados.');
  process.exit(1);
}
