// Arquivos do build que não vão para o celular.

/** Nunca carregados: outros alfabetos da Inter e dependências opcionais do jsPDF. Também fora do cache do PWA. */
export const UNUSED_ASSET_GLOBS = ['**/*cyrillic*', '**/*greek*', '**/*vietnamese*', '**/html2canvas-*.js', '**/purify.es-*.js', '**/index.es-*.js'];

const nome = (caminho) => caminho.replaceAll('\\', '/').split('/').pop() ?? '';

/** Os mesmos padrões, como teste de nome. */
export const semUso = (caminho) => /cyrillic|greek|vietnamese/.test(nome(caminho)) || /^(html2canvas|purify\.es|index\.es)-.*\.js$/.test(nome(caminho));

/** Só servem ao navegador (PWA): no APK e no hub os arquivos já estão no aparelho. */
export const soNavegador = (caminho) => /^(sw\.js|workbox-.*\.js|manifest\.webmanifest|favicon\.ico|icon\.png|(pwa|maskable-icon|apple-touch-icon)-.*\.png)$/.test(nome(caminho));
