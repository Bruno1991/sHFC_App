/** Módulo pesado (jsPDF) carregado sob demanda: `pronto()` devolve na hora se já veio; falhou, o próximo toque tenta de novo. */
export function sobDemanda<M>(importar: () => Promise<M>): { carregar: () => Promise<M>; pronto: () => M | null } {
  let modulo: M | null = null;
  let carregando: Promise<M> | null = null;
  return {
    pronto: () => modulo,
    carregar: () =>
      (carregando ??= importar().then(
        (m) => (modulo = m),
        (e: unknown) => {
          carregando = null;
          throw e;
        },
      )),
  };
}
