// Testes de unidade da casca (kit/android/app/src/test: regras sem nada do Android).
import { gradle, prepararAndroid } from './gradle.mjs';

await prepararAndroid();
const status = gradle([':app:testDebugUnitTest', '-q']);
if (status === 0) console.log('Testes Kotlin: ok');
process.exit(status);
