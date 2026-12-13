#!/usr/bin/env node
// Comandos do kit, chamados na pasta do app: `kit <comando>`.
const COMANDOS = {
  apk: './apk.mjs', // monta o APK assinado (release/<nome>-X.Y.Z.apk); --teste: app de teste, que atualiza pelo computador
  'testar-android': './testar-android.mjs', // testes JUnit da casca
  publicacao: './publicacao.mjs', // o módulo para o hub (zip) e o publicacao.json assinado
  icones: './icones.mjs', // public/icone.png a partir de design/icone.png
  release: './release.mjs', // sobe a versão, confere tudo, commit, push e Release
};
const comando = process.argv[2];
if (!COMANDOS[comando]) {
  console.error(`Uso: kit <${Object.keys(COMANDOS).join('|')}>`);
  process.exit(1);
}
process.argv.splice(2, 1);
await import(COMANDOS[comando]);
