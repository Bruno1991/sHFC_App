# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

App Android "__ROTULO__" (dono: Ermita App): o mesmo módulo do hub Ferramentas de Campo, num APK próprio. Textos, docs
e commits em pt-BR. **Publicar (push, Release) só com OK do usuário**: uma Release chega a todos os celulares.

## Não edite aqui

Quase tudo é copiado do hub por `pnpm avulsos __ID__`, rodado em `C:\dev\Ferramentas_de_Campo`, e a próxima cópia passa
por cima (inclusive deste arquivo). Mude na origem:

| Aqui | Origem no hub |
|---|---|
| `comum/`, `modulos/__ID__/`, testes deles | os mesmos caminhos (as regras estão no CLAUDE.md de lá) |
| `app/`, `android/`, `scripts/`, `comum/update.ts`, configurações, CLAUDE.md | `avulso/modelo/` |
| README.md e o que só este app tem | `avulso/__ID__/` |
| nome, pacote, repositório, chave | `avulso/apps.json` |

Só daqui: a versão (`package.json`), o `pnpm-lock.yaml` e os ícones do APK (`pnpm icons`, de `design/icone.png`).

## Comandos

`pnpm lint` · `pnpm test` (Vitest; um arquivo: `pnpm test storage`) · `pnpm test:android` (JUnit) · `pnpm build` ·
`pnpm test:e2e` (Playwright contra o dist/: faça o build antes) · `pnpm check` (tudo) · `pnpm apk`
(release/__APK__-X.Y.Z.apk) · `pnpm release` (sobe a versão, confere, commit, push e Release).

## O que difere do hub

- `comum/update.ts` e `app/versao.ts`: consulta a última Release de `__REPO__` e instala o APK
  `__APK__-X.Y.Z.apk`, com esse nome exato. No hub cada módulo é um pacote; aqui é o APK inteiro.
- `android/.../Ponte.kt`: a mesma `window.FerramentasAndroid`, só com o que este módulo usa, mais `installUpdate`.
- O build sai em `dist/m/__ID__/`, como no hub, para os testes de tela serem os mesmos.

Assinatura: variáveis `__ENV___*` em `C:\dev\.env`, chave em `C:\dev\.secrets`. **Perder a chave impede atualizar os
celulares.**
