// Arquivos do build que não vão para o celular.

// Nunca carregados: outros alfabetos da Inter e dependências opcionais do jsPDF.
const ALFABETOS = ['cyrillic', 'greek', 'vietnamese'];
const OPCIONAIS = ['html2canvas', 'purify.es', 'index.es'];

/** Os mesmos de `semUso`, para o cache do PWA. */
export const UNUSED_ASSET_GLOBS = [...ALFABETOS.map((a) => `**/*${a}*`), ...OPCIONAIS.map((o) => `**/${o}-*.js`)];

const nome = (caminho) => caminho.replaceAll('\\', '/').split('/').pop() ?? '';

export function semUso(caminho) {
  const n = nome(caminho);
  return ALFABETOS.some((a) => n.includes(a)) || (n.endsWith('.js') && OPCIONAIS.some((o) => n.startsWith(`${o}-`)));
}

/** Só servem ao navegador (PWA): no APK e no hub os arquivos já estão no aparelho. */
export const soNavegador = (caminho) => /^(sw\.js|workbox-.*\.js|manifest\.webmanifest|favicon\.ico|icon\.png|(pwa|maskable-icon|apple-touch-icon)-.*\.png)$/.test(nome(caminho));
