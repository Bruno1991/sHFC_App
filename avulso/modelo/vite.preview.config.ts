import { defineConfig } from 'vite';

export default defineConfig({ preview: { host: '0.0.0.0', port: __PORTA__, strictPort: true }, appType: 'mpa' });
