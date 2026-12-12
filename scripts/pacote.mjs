// Prepara a atualização de UM item (módulo ou casca), sem mexer nos outros:
//   node scripts/pacote.mjs trafo      release/trafo-X.Y.Z.zip (do dist/) e a entrada dele no catálogo
//   node scripts/pacote.mjs casca      a entrada do release/FerramentasDeCampo-X.Y.Z.apk
// O catálogo publicado fica em catalogo/itens.json (no git) e sai assinado em release/catalogo.json.
// --teste: tudo em release/teste/, com endereços do computador (para o app de teste).
import { createPrivateKey, createHash, sign } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { zipSync } from 'fflate';
import { alvo, raiz } from './alvos.mjs';

const args = process.argv.slice(2);
const teste = args.includes('--teste');
const id = args.find((a) => !a.startsWith('--'));
if (!id) throw new Error('Uso: node scripts/pacote.mjs <casca|id do módulo> [--teste]');
const a = alvo(id);
const base = teste ? 'http://127.0.0.1:8787/' : 'https://github.com/Bruno1991/Ferramentas_de_Campo/releases/download/';
const saida = `${raiz}release/${teste ? 'teste/' : ''}`;
const ARQUIVO_ITENS = teste ? `${saida}itens.json` : `${raiz}catalogo/itens.json`;

const numero = (v) => v.split('.').reduce((n, p) => n * 10_000 + Number(p), 0);
const itens = existsSync(ARQUIVO_ITENS) ? JSON.parse(readFileSync(ARQUIVO_ITENS, 'utf8')) : {};
if (!teste && itens[id] && numero(a.versao) <= numero(itens[id].versao)) throw new Error(`${id} ${itens[id].versao} já está no catálogo: suba a versão em ${a.pasta}/modulo.json.`);

function empacotar() {
  const dist = `${raiz}${a.dist}`;
  const pronto = JSON.parse(readFileSync(`${dist}/modulo.json`, 'utf8'));
  if (pronto.versao !== a.versao) throw new Error(`dist/ está na versão ${pronto.versao}: rode \`pnpm build ${id}\`.`);
  const arquivos = {};
  for (const f of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const caminho = `${f.parentPath}/${f.name}`.replaceAll('\\', '/');
    arquivos[caminho.slice(dist.length + 1)] = readFileSync(caminho);
  }
  return Buffer.from(zipSync(arquivos, { level: 9, mtime: new Date(2026, 0, 1) })); // mesma entrada, mesmo arquivo
}

const nome = id === 'casca' ? `FerramentasDeCampo-${a.versao}.apk` : `${id}-${a.versao}.zip`;
const dados = id === 'casca' ? readFileSync(`${raiz}release/${nome}`) : empacotar();
const { pasta: _pasta, dist: _dist, ...ficha } = a;
itens[id] = { ...ficha, url: `${base}${id}-v${a.versao}/${nome}`, tamanho: dados.length, sha256: createHash('sha256').update(dados).digest('hex') };

const { casca, ...modulos } = itens;
const json = Buffer.from(JSON.stringify({ casca, modulos: Object.values(modulos) }));
const chave = createPrivateKey(readFileSync(process.env.FERRAMENTAS_CATALOGO_CHAVE ?? 'C:/dev/.secrets/ferramentas-catalogo.pem'));
const catalogo = JSON.stringify({ dados: json.toString('base64'), assinatura: sign('sha256', json, chave).toString('base64') });

const gravar = (caminho, conteudo) => {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, conteudo);
};
gravar(teste ? `${saida}${id}-v${a.versao}/${nome}` : `${saida}${nome}`, dados);
gravar(teste ? `${saida}catalogo/catalogo.json` : `${saida}catalogo.json`, catalogo);
gravar(ARQUIVO_ITENS, `${JSON.stringify(itens, null, 2)}\n`);
console.log(`${nome} (${Math.ceil(dados.length / 1024)} KB) e catálogo assinado em ${saida}`);
