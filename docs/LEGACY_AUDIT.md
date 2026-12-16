# Auditoria de Código Legado
Data: 2026-12-16 | Escopo: kit e casca do hub, Folha (`Ferracine_Prod`), Acionamento, Trafo e Apresentação |
Linha de base dos testes (commits 0f521db, 281e7f6, 17e7b17, d3fd5ed, ce50389): todos verdes — hub 33 + 26 + JUnit, Folha 76 + 76,
Acionamento 30 + 51, Trafo 37 + 14, Apresentação 13 + 16; lint e tipos (`noUnusedLocals`) ok.

Substitui a de 2026-12-14 (todos os lotes concluídos, commits até 329a94a).

TypeScript (Vite, Vitest, Playwright) e Kotlin. Comandos: `pnpm lint`, `pnpm test`, `pnpm check` em cada repositório.

Fronteiras: cada app é deletável sozinho e só depende do kit (`vendor/`). Duplicação entre apps não se consolida entre eles;
o que for comum sobe para o kit (regra "uma fonte só" do hub), item por item.

## Lote 1 (Risco Baixo)
Nada: nenhum `console.log`/`debug`, `TODO`/`FIXME` ou import sem uso (o `tsc` com `noUnusedLocals` e o lint passam nos 5).

## Lote 2 (Risco Baixo/Médio)
- [x] `s_HFC_App/kit/web/platform.ts:30` — `enviarFotos` no tipo da ponte, sem uso em TypeScript — remover só do tipo
  (o método fica em `Ponte.kt`: módulos antigos ainda podem chamá-lo). Evidência: 0 ocorrências no kit e nos 4 apps.
- [x] `s_HFC_App/kit/web/turno.ts:84` — `export` de `equipeAoAbrir`, usada só dentro do arquivo — tirar o `export`.
  Evidência: 0 ocorrências fora de `turno.ts` (apps e testes).
- [x] `s_HFC_App/kit/web/compartilhar.ts:5` — `export` de `linkWhatsApp`, usada só dentro do arquivo — tirar o `export`.
  Evidência: idem.

## Lote 3 (Risco Médio) — subir para o kit o que dois apps fazem igual
- [x] Escolha com "Outro (digitar)": Apresentação (`tela.ts`), bitola do Acionamento e `kit/web/ocorrencia.ts` usam
  marcadores diferentes — um `escolhaComOutro` no kit. Feito: `listaComOutro` (`kit/web/lista-outro.ts`, kit 1.0.13).
- [x] Solo/Dupla, `caixaMarcar`, campo com rótulo, gravação adiada com `pagehide`, regra de maiúsculas — ver o backlog em
  `docs/AUDIT_REPORT.md`. Feito (kit 1.0.14): `soloDupla` (`dom.ts`, Folha e Apresentação), `maiusculas` (`texto.ts`,
  PDFs do Acionamento e do Trafo, nomes da Apresentação), `campoRotulado` também no Acionamento. Sem duplicação de fato,
  ficam: `caixaMarcar` (não existe mais nos apps) e a gravação adiada com `pagehide` (só a Folha tem).

## Lote 4 (Revisão Manual — decisão item a item)
- [ ] `Ferracine_Prod/src/main.ts:30` — leitura do espelho antigo (até a 1.4.24) — manter até confirmar que nenhum celular
  ficou nessa versão.
- [ ] `Ferracine_Prod/src/storage.ts:41` — `converterMedidores` (até a 1.4.27) — idem; também lê folhas antigas do histórico.
- [ ] `Ferracine_Prod/src/domain/formulario.ts:107` — leitura do texto escrito à mão na 1.4.23 — idem.
- [ ] `Ermita_Acionamento_App/src/migrar.ts` — dados da versão 1.0 (outras chaves e bancos) — idem.

## Manter
- Envio pelo WhatsApp (`Ponte.abrirWhatsApp`, `enviarFotos`, `RegrasEnvio.kt`): sem uso novo, mas faz parte da ponte publicada
  em 2026-12-14. Método publicado não sai.
- `.balao-*` e `.btn-*` em `kit/web/styles.css`: o nome é montado em texto (`balao-${tipo}`).
- `buildAcionamentoPdf`, `buildTrafoPdf`, `pushSheet`, `HISTORICO_KEPT`, `OSComTipo`, `Catalogo.VAZIO`: usados pelos testes.
- `montar` em `src/pdf.ts` dos Ermita: chamado pelo import sob demanda (`PdfRegistros`).
- `Ermita_Diagnostico_Trafo_App/src/trafo-screen.ts:209` `copiar()` chamando `calcular()` — **manter**: de propósito, o
  Copiar mostra o resultado e marca o que falta antes de copiar.
- `ComEquipe` (`turno.ts:89`) — **manter exportado**: aparece na assinatura de funções exportadas.
