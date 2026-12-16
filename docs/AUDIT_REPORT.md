# Relatório de Auditoria
Data: 2026-12-15 | Escopo: hub `s_HFC_App` (kit + casca), `Ferracine_Prod`, `Ermita_Acionamento_App`,
`Ermita_Diagnostico_Trafo_App`, `Ermita_Apresentacao_App` | Foco: tudo, com ênfase em lógica comum, fotos, voltar e tema XP
| Commit base do hub: 2c59fda

## Resumo
| Severidade | Quantidade |
|---|---|
| Crítica | 0 |
| Alta | 0 |
| Média | 3 (todas corrigidas nesta rodada) |
| Baixa | 3 (abertas, backlog) |

Verificações automáticas (depois das correções): testes do hub 33 unit + 26 telas + JUnit ok | Folha 76 + 76 |
Acionamento 27 + 50 | Trafo 37 + 14 | Apresentação 13 + 16 | lint e tipos ok nos 5 | `pnpm audit --prod`: nenhuma
vulnerabilidade | segredos no código e no histórico dos 5 repositórios: nenhum.

## Mapa do sistema
- **Entrada:** casca Android (`MainActivity`, `Ponte.kt`) → WebView com `assets/www` (hub) ou o módulo baixado de uma
  Release assinada (`Catalogo.kt`, `Modulos.kt`). Cada app é um módulo web (`iniciar()` do kit).
- **Fronteiras de confiança:** `publicacao.json` (assinatura + SHA-256), fotos escolhidas pelo usuário (arquivo
  qualquer), GPS, texto digitado, chave `ferramentas:turno` lida por módulos de versões diferentes.
- **Dados:** `localStorage` (estado e rascunho de cada app), IndexedDB (fotos e espelho), PDFs gerados no aparelho.
  Sem servidor, sem login.
- **Estado compartilhado:** origem única no hub (chaves com o id do módulo), escrita das fotos em transações IndexedDB.

## Achados

### [A-01] Carregar várias fotos travava a tela — Média | Confirmado
- **Onde:** `kit/web/painel-fotos.ts`, `kit/web/imagem.ts`
- **Categoria:** performance
- **Cenário de falha:** 8 fotos da câmera (12 MP) → cada uma decodificada inteira via `<img>`, reduzida uma por vez, e a
  tela desenhava as fotos de 1600 px como miniaturas → segundos sem resposta, como o usuário relatou no Acionamento e no Trafo.
- **Correção:** `createImageBitmap` (decodifica fora da thread principal, gira pelo EXIF), duas fotos por vez
  (`emParalelo`), cada uma grava e aparece ao ficar pronta (marcador "Preparando foto"), miniatura de 270 px guardada
  com a foto, PDF com o tamanho guardado e duas fotos por vez.
- **Status:** [x] corrigido nesta rodada (kit 1.0.11)

### [A-02] Voltar com formulário em uso perdia a escolha do usuário — Média | Confirmado
- **Onde:** `kit/web/app-registros.ts`, `Ferracine_Prod/src/app.ts`
- **Cenário de falha:** formulário pela metade → voltar do Android → a tela saía direto (ou só perguntava se queria
  descartar) → o usuário não conseguia guardar a OS para terminar depois sem sair dela.
- **Correção:** janela única do kit (`perguntarSaida`) com Descartar, Salvar para continuar depois e Continuar editando
  em todos os apps; na Folha a OS nova guardada fica em `draftPausado` e volta por "Continuar OS em andamento".
- **Status:** [x] corrigido nesta rodada

### [A-03] Prazo do GPS corria enquanto o Android pedia a permissão — Média | Confirmado
- **Onde:** antigo `Ermita_Apresentacao_App/src/gps.ts` (agora `kit/web/gps.ts`)
- **Cenário de falha:** primeira vez → janela de permissão aberta → usuário demora → o prazo vencia antes da
  resposta e o app dizia que não achou o sinal.
- **Correção:** o prazo recomeça quando a permissão é respondida; Folha e Apresentação usam o mesmo `pegarPosicao`.
- **Status:** [x] corrigido nesta rodada

### [A-04] Folha registra service worker e os outros apps não — Baixa | Provável
- **Cenário:** Folha aberta pelo navegador (Pages) funciona offline; Acionamento/Trafo/Apresentação pelo navegador, não.
  No hub e nos APKs não faz diferença (arquivos locais).
- **Correção sugerida:** levar o registro do service worker ao kit ou tirá-lo da Folha.
- **Status:** [ ] aberto

### [A-05] Memória do PDF da Folha nunca é liberada — Baixa | Possível
- **Cenário:** muitas folhas geradas na mesma sessão → os PDFs em memória ficam até fechar o app.
- **Status:** [ ] aberto

### [A-06] Ramos de compatibilidade antigos — Baixa | Confirmado (não é bug)
- Folha `main.ts` (espelho antigo), `converterMedidores` (≤ 1.4.27), texto do formulário 1.4.23; Acionamento
  `migrar.ts`/banco antigo/importação de fotos da v1.0. **Mantidos de propósito**: um celular que não abre o app desde
  essas versões ainda tem dados nesse formato. Retirar só depois de confirmar que nenhuma equipe ficou para trás.
- **Status:** [ ] aberto (decisão do Bruno)

## Backlog de "uma fonte só" (ainda duplicado entre apps)
- Escolha com "Outro (digitar)": a Apresentação, a bitola do Trafo e a ocorrência usam marcadores diferentes; unificar
  num `escolhaComOutro` do kit.
- Solo/Dupla e grupos de escolha, `caixaMarcar`, campos com rótulo (`campoRotulado`), gravação adiada
  (`criarPersistencia` com `pagehide`), preferências, regra de maiúsculas, `startRegistros` lendo o espelho, a equipe da
  Folha em cada app.
- Código morto: tipo `enviarFotos` da ponte (fica no Kotlin, sai do TS), `equipeAoAbrir`/`ComEquipe`/`linkWhatsApp` sem
  uso, `copiar()` do Trafo chamando `calcular()`.

## Tema XP: diferenças que ainda restam para o s_Craft_Panel
Lista (select) sem os estados hover/ativo/desligado, foco pontilhado interno #563A2E, o ícone do fechar (close.svg),
`.opcao` como `.list` do XP e as setas da barra de rolagem. Caixa, rádio, botões, janelas e títulos já seguem o xp.css.

## Recomendações de ferramentas
Nenhuma nova: lint, tipos, Vitest, Playwright com axe e JUnit já cobrem os fluxos.

## Fora de escopo
Nomes e organização de arquivos (assunto do `/deep-refactor`).
