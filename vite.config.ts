import { configurar } from 'kit-campo/vite';

// A tela inicial. Os módulos chegam prontos das Releases (scripts/embutir.mjs), em dist/m/<id>/.
export default configurar({ pasta: 'casca', entrada: './main.ts', saida: 'dist/inicio' });
