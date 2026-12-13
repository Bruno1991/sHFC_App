# Auditoria de Código Legado
Data: 2026-12-13 | Escopo: projeto inteiro e o molde `avulso/` | Linha de base: tipos ok, unidade 132/132, Kotlin ok,
telas 146/146 (apps separados: telas 51/51 e 23/23)

TypeScript e Kotlin. Comandos: `pnpm lint`, `pnpm test`, `pnpm test:android`, `pnpm test:e2e`. O `tsc` já recusa import,
variável e parâmetro sem uso. Nenhum TODO, FIXME, log de depuração ou bloco de código comentado foi encontrado.
Nenhuma dependência sobra.

> 2026-12-13, depois da auditoria: os módulos foram para os repositórios deles, `comum/` virou `kit/web/` e `avulso/` acabou.
> Já resolvidos pela mudança: `UNUSED_ASSET_GLOBS` (voltou a ser usado pelo PWA do Ferracine Prod) e a ponte duplicada. Os
> caminhos abaixo são os da época: os itens de `modulos/` valem agora para o repositório de cada app.

## Lote 1 (Risco Baixo)
- [ ] `comum/acoes.ts:4`, `armazem.ts:5`, `feedback.ts:4,34`, `historico.ts:10,37`, `pdf-base.ts:141`, `resumo.ts:5`;
  `modulos/producao/localizacao.ts:4`, `domain/ordem.ts:57`, `domain/types.ts:5`, `ui/dashboard-screen.ts:8`,
  `ui/formulario.ts:8`, `ui/header-screen.ts:7`, `ui/os-screen.ts:12`; `modulos/trafo/calculo.ts:115`: tipos exportados
  e usados só no próprio arquivo. Remover o `export`. Evidência: 0 referências fora do arquivo, testes incluídos.

## Lote 2 (Risco Baixo/Médio)
- [ ] `scripts/unused-assets.mjs:3`: `UNUSED_ASSET_GLOBS` era do cache do PWA, que este app não tem. Remover a lista, o
  comentário e a linha do `.d.mts`; fica só `isUnusedAsset`. Evidência: 0 usos em código e configurações.
- [ ] `modulos/trafo/calculo.ts:131`: `classificar` só é chamada pelos testes. Conferir se a tela repete a regra; se
  repetir, usar esta, senão remover com o teste.

## Lote 3 (Risco Médio)
- Nada a consolidar. O que o molde repetia do hub (15 arquivos) já saiu em 2026-12-13.

## Lote 4 (Revisão Manual: decidir item a item)
- [ ] Envio pelo WhatsApp, sem uso desde que o botão saiu do Acionamento: `Ponte.abrirWhatsApp` e `enviarFotos`,
  `RegrasEnvio.kt` e o teste, as consultas `com.whatsapp*` e `wa.me` no `AndroidManifest.xml`, a pasta `envio/` em
  `file_paths.xml` e as duas linhas em `comum/platform.ts`. A ponte é contrato e, depois da primeira publicação, método
  não sai mais. **Só dá para remover antes de publicar a 1.0.0.** `RegrasEnvio` também é citada como a origem do limite
  de 30 fotos em `comum/painel-fotos.ts`, que fica.

## Manter
- `.balao-*` e `.btn-*` em `comum/styles.css`: parecem sem uso, mas o nome é montado em texto (`balao-${tipo}`).
- `buildAcionamentoPdf`, `buildTrafoPdf`, `pushSheet`, `HISTORICO_KEPT`, `OSComTipo`: exportados para os testes.
- Ponte, atualizador e `MainActivity` parecidos no hub e em `avulso/modelo`: programas diferentes (módulos com catálogo
  assinado x APK único); juntar os dois amarraria um ao outro.
- Código igual em `s_HFC_App`, `Ermita_*` e `Ferracine_Prod`: repositórios independentes. Os `Ermita_*` são gerados.
