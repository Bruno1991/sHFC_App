// Os alvos de build: a casca (tela inicial, dentro do APK) e os módulos (um pacote cada).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const raiz = fileURLToPath(new URL('../', import.meta.url));

const ler = (pasta, dist) => ({ ...JSON.parse(readFileSync(`${raiz}${pasta}/modulo.json`, 'utf8')), pasta, dist });

export const casca = ler('casca', 'dist/inicio');
export const modulos = readdirSync(`${raiz}modulos`)
  .filter((id) => existsSync(`${raiz}modulos/${id}/modulo.json`))
  .map((id) => {
    const m = ler(`modulos/${id}`, `dist/m/${id}`);
    if (m.id !== id) throw new Error(`modulos/${id}/modulo.json: id "${m.id}" diferente da pasta`);
    return m;
  })
  .sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99) || a.nome.localeCompare(b.nome));

export function alvo(id) {
  const a = [casca, ...modulos].find((x) => x.id === id);
  if (!a) throw new Error(`Módulo desconhecido: ${id} (existem: ${[casca, ...modulos].map((x) => x.id).join(', ')})`);
  return a;
}
