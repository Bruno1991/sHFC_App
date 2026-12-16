// O que os testes de tela dos apps têm em comum: temas, animações, acessibilidade e a ponte do Android.
import AxeBuilder from '@axe-core/playwright';

/** Os temas de kit/web/theme.ts, na ordem da lista (tests/unit/kit/e2e.test.ts confere), cada um no claro e no escuro (os `soClaro`, só no claro). */
export const ESTILOS = ['moderno', 'floresta', 'sol-forte', 'xp', 'win10'];
export const SO_CLARO = ['xp'];
export const APARENCIAS = ESTILOS.flatMap((estilo) => [
  { estilo, tema: 'light', nome: `${estilo} (claro)` },
  ...(SO_CLARO.includes(estilo) ? [] : [{ estilo, tema: 'dark', nome: `${estilo} (escuro)` }]),
]);

/** Cores e contraste medidos no meio de uma transição mudam de uma vez para outra. Chame depois do `goto`. */
export const semAnimacao = (page) => page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });

/** Auditoria de acessibilidade (axe) da página como está: uma linha por violação, com o nome da `tela`. */
export async function violacoes(page, tela) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.map((v) => `${tela}: ${v.id} (${v.impact}) em ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

// Ponte do Android de mentira (Ponte.kt), com os métodos que toda página chama ao abrir. Vai antes dos scripts do teste,
// que trocam só o que conferem (`Object.assign(window.FerramentasAndroid, {...})`).

/** Dentro do hub, sem nada de novo. */
export const NO_HUB = { casca: { id: 'casca', nome: 'Ferramentas de Campo', versao: '1.0.0', nova: null }, modulos: [] };
/** No APK separado do app `id`. */
export const separado = (id, versao = '1.0.0', nova = null) => ({ casca: { id, nome: 'App', versao, nova }, modulos: [] });

export async function ponte(page, estado = NO_HUB) {
  await page.addInitScript((e) => {
    window.chamadas = [];
    const anota =
      (nome) =>
      (...args) => {
        window.chamadas.push([nome, ...args]);
        return '';
      };
    window.estadoAndroid = e;
    window.FerramentasAndroid = {
      setSystemBars: () => undefined,
      fotoPendente: () => '',
      estado: () => JSON.stringify(window.estadoAndroid),
      procurar: anota('procurar'),
      atualizar: anota('atualizar'),
      pronto: anota('pronto'),
      abrirWhatsApp: anota('abrirWhatsApp'),
      compartilharTexto: anota('compartilharTexto'),
      sair: anota('sair'),
    };
  }, estado);
}
