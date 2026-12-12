// Roda o Gradle do app Android (android/), com o JDK 17 de C:\dev se o JAVA_HOME não estiver definido.
// Usado por scripts/apk.mjs e scripts/test-android.mjs. Devolve o código de saída.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const android = fileURLToPath(new URL('../android/', import.meta.url));

export function gradle(tarefas) {
  const javaHome = process.env.JAVA_HOME || (existsSync('C:/dev/jdk-17.0.2') ? 'C:/dev/jdk-17.0.2' : undefined);
  const windows = process.platform === 'win32';
  const gradlew = join(android, windows ? 'gradlew.bat' : 'gradlew');
  const r = spawnSync(windows ? `"${gradlew}"` : gradlew, [...tarefas, '--console=plain'], {
    cwd: android,
    stdio: 'inherit',
    shell: windows,
    env: { ...process.env, ...(javaHome ? { JAVA_HOME: javaHome } : {}) },
  });
  return r.status ?? 1;
}
