import { defineConfig } from 'vite';

// Serve o dist/ inteiro (casca em /inicio/, módulos em /m/<id>/), como o APK.
export default defineConfig({ preview: { host: '0.0.0.0', port: 4175, strictPort: true }, appType: 'mpa' });
