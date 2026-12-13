// Testes de unidade do lado Kotlin (android/app/src/test: regras dos arquivos e do atualizador).
import { gradle } from './gradle.mjs';

const status = gradle([':app:testDebugUnitTest', '-q']);
if (status === 0) console.log('Testes Kotlin (android/app/src/test): ok');
process.exit(status);
