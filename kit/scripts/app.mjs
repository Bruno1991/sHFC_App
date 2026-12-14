// O app em que o comando foi chamado: app.json (quem é) e package.json (a versão, uma fonte só).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const kit = fileURLToPath(new URL('../', import.meta.url));
export const raiz = `${process.cwd().replaceAll('\\', '/')}/`;

const json = (arquivo) => JSON.parse(readFileSync(`${raiz}${arquivo}`, 'utf8'));

export function lerApp() {
  const app = { cascaMin: '1.0.0', ...json('app.json'), versao: json('package.json').version };
  const [, menor, patch] = app.versao.split('.').map(Number);
  // versionCode = maior·10000 + menor·100 + patch: acima de 99, duas versões teriam o mesmo número.
  if (!/^\d+\.\d+\.\d+$/.test(app.versao) || menor > 99 || patch > 99) throw new Error(`Versão ${app.versao} fora do padrão X.Y.Z (Y e Z até 99).`);
  return app;
}

/** O hub: a casca com a lista de apps (apps.json). */
export const ehHub = (app) => app.id === 'casca';

/** O que a tela mostra do app (modulo.json do pacote e publicacao.json). */
export const ficha = ({ id, nome, descricao, dono, ordem, versao, cascaMin }) => ({ id, nome, descricao, dono, ordem, versao, cascaMin });

/** Os arquivos da Release em release/ (`modulo`: só os apps têm). Os celulares baixam por estes nomes: não mude. */
export const arquivosDaRelease = (app) => ({
  apk: `${app.android.apk}-${app.versao}.apk`,
  modulo: ehHub(app) ? null : `${app.id}-${app.versao}.zip`,
  publicacao: 'publicacao.json',
});
