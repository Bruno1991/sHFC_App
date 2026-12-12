// Publica UM item já preparado por scripts/pacote.mjs: a Release `<id>-vX.Y.Z` com o arquivo e, por último, o catálogo
// (Release fixa `catalogo`). Os celulares só enxergam a versão depois do catálogo, então um envio pela metade não aparece.
// Uso: node scripts/publicar.mjs <casca|id do módulo>   (gh autenticado como Bruno1991)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { alvo, raiz } from './alvos.mjs';

const REPO = 'Bruno1991/Ferramentas_de_Campo';
const a = alvo(process.argv[2] ?? '');
const item = JSON.parse(readFileSync(`${raiz}catalogo/itens.json`, 'utf8'))[a.id];
if (item?.versao !== a.versao) throw new Error(`O catálogo não tem ${a.id} ${a.versao}: rode \`node scripts/pacote.mjs ${a.id}\`.`);
const [tag, nome] = item.url.split('/').slice(-2);
const arquivo = `${raiz}release/${nome}`;
if (createHash('sha256').update(readFileSync(arquivo)).digest('hex') !== item.sha256) throw new Error(`${nome} não é o arquivo do catálogo: refaça o pacote.`);

const gh = (...args) => execFileSync('gh', [...args, '--repo', REPO], { stdio: 'inherit' });
const existe = (t) => {
  try {
    execFileSync('gh', ['release', 'view', t, '--repo', REPO], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
if (existe(tag)) throw new Error(`A Release ${tag} já existe: suba a versão em ${a.pasta}/modulo.json.`);
// Só o APK é "latest": é ele que a página do repositório oferece a quem instala pela primeira vez.
gh('release', 'create', tag, arquivo, '--title', `${a.nome} ${a.versao}`, '--notes', `${a.nome} ${a.versao}`, `--latest=${a.id === 'casca'}`);
if (!existe('catalogo')) gh('release', 'create', 'catalogo', '--title', 'Catálogo de versões', '--notes', 'Lida pelo app para saber o que há de novo. Não apagar.', '--latest=false');
gh('release', 'upload', 'catalogo', `${raiz}release/catalogo.json`, '--clobber');
console.log(`${a.id} ${a.versao} publicado.`);
