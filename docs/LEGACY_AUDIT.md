# Auditoria de Código Legado
Data: 2026-12-14 | Escopo: hub, `kit/` e os três apps (`../Ferracine_Prod`, `../Ermita_Acionamento_App`,
`../Ermita_Diagnostico_Trafo_App`) | Linha de base: tipos e Kotlin ok; unidade 6 + 69 + 26 + 31; telas 26 + 74 + 44 + 15

TypeScript, Kotlin e scripts Node. Comandos, em cada projeto: `pnpm lint`, `pnpm test`, `pnpm test:e2e`; no hub, também
`pnpm test:android`. O `tsc` já recusa import, variável e parâmetro sem uso. Nenhum TODO, FIXME, log de depuração ou bloco de
código comentado. Cada lote vira um commit por repositório. Mudou o `kit/`: subir a versão dele e `pnpm kit:enviar`.

Substitui a de 2026-12-13. Daquela, já resolvidos: a lista de arquivos sem uso e a ponte duplicada.

## Lote 1 (Risco Baixo)
- [x] Tipos exportados e usados só no próprio arquivo: tirar o `export`. Evidência: 0 referências fora, testes incluídos.
  - `kit/web/`: `acoes.ts:4`, `armazem.ts:5`, `feedback.ts:4,34`, `historico.ts:10,37`, `pdf-base.ts:141`, `resumo.ts:5`
  - `Ferracine_Prod/src/`: `localizacao.ts:4`, `domain/formulario.ts:18`, `domain/ordem.ts:57`, `domain/types.ts:5`,
    `ui/dashboard-screen.ts:9`, `ui/formulario.ts:8,15`, `ui/header-screen.ts:7`, `ui/os-screen.ts:12`
  - `Ermita_Diagnostico_Trafo_App/src/calculo.ts:115`
- [x] `fake-indexeddb` no `package.json` dos dois Ermita: remover. Evidência: nenhum uso neles; só o hub usa (`fotos.test.ts`).

## Lote 2 (Risco Baixo/Médio)
- [x] `kit/android/app/src/main/res/mipmap-{m,h,xh,xxh,xxxh}dpi/*.png` (15 arquivos, 112 KB): remover. Evidência:
  `kit/scripts/gradle.mjs` sempre os sobrescreve, com o `res/` do app ou com `gerarMipmaps`. Conferir o ícone dos quatro APKs.
- [x] `Ferracine_Prod/res/mipmap-anydpi-v26/*.xml` e o trecho de `scripts/android-icons.mjs` que os grava: remover. Evidência:
  iguais aos do kit.
- [x] `kit/scripts/gradle.mjs:12`: opção `android.icone`, que nenhum `app.json` usa. Remover.
- [x] `Ermita_Diagnostico_Trafo_App/src/calculo.ts:131`: `classificar` só é chamada pelos testes. Remover e testar por
  `diagnosticar`, que é o que a tela e o PDF usam.

## Lote 3 (Risco Médio)
- [x] Testes de tela: a lista dos seis temas, desligar animações e formatar as violações de acessibilidade repetem-se nos quatro
  repositórios. Levar para `kit/e2e.mjs`: hoje um tema novo fica sem teste em quem for esquecido.
- [x] `kit/android/.../Ponte.kt`: `tenta` e `attempt` fazem o mesmo. Juntar, sem mudar os textos devolvidos.
- [x] `Ferracine_Prod/src/pdf.ts`: logo, cabeçalho e rodapé repetem cerca de 70 linhas de `kit/web/pdf-base.ts`, com outras
  medidas. Comparar o PDF antes e depois, página a página.

## Lote 4 (Revisão Manual: decidir item a item)
- [x] `Ferracine_Prod/src/domain/catalog.ts`: as perguntas de Comercial e Ocorrência eram a mesma lista, mas o código tratava
  como duas. Em 14/12/2026 o Bruno definiu a mesma ordem para os dois tipos: ficou uma lista só (`PERGUNTAS`), com `soEm` no
  callback.

## Manter
- Envio pelo WhatsApp (`Ponte.abrirWhatsApp`, `enviarFotos`, `RegrasEnvio.kt`): sem uso, mas faz parte da ponte publicada em
  2026-12-14. Método publicado não sai.
- `.balao-*` e `.btn-*` em `kit/web/styles.css`: o nome é montado em texto (`balao-${tipo}`).
- `buildAcionamentoPdf`, `buildTrafoPdf`, `pushSheet`, `HISTORICO_KEPT`, `OSComTipo`, `Catalogo.VAZIO`: usados pelos testes.
- `montar` em `src/pdf.ts` dos Ermita: chamado pelo import sob demanda (`PdfRegistros`).
- Telas parecidas no Acionamento e no Trafo (linhas "rótulo: valor", validação): apps independentes.
