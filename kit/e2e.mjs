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
    };
  }, estado);
}
