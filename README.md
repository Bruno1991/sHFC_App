# Ferramentas de Campo

Um app Android com várias ferramentas do eletricista dentro, 100% offline. **Cada ferramenta se atualiza sozinha**: sai
versão nova do Diagnóstico de Transformador, só ele é baixado (cerca de 0,5 MB, sem instalador) e o resto não muda.

| Ferramenta | O que faz | Dono |
|---|---|---|
| Folha de Produção | OSs do turno e o Espelho de Campo em PDF | Ferracine Prod |
| Acionamento de Manutenção | Acionamento com fotos em PDF e em texto para copiar | Ermita App |
| Diagnóstico de Transformador | Carregamento, equilíbrio de fases, tensão e TAP, com PDF | Ermita App |

No topo de toda tela há só três botões: histórico, tema e dia/noite. O histórico guarda o que foi finalizado, com
Baixar PDF, Abrir, Compartilhar, Editar e Excluir.

## Como a atualização funciona

1. O app baixa um catálogo assinado com as versões publicadas (uma vez por hora com o app aberto, ou no botão
   "Procurar atualização").
2. A pessoa toca em **Atualizar** na ferramenta que quiser. O pacote é conferido (tamanho e SHA-256) e passa a valer.
3. Se a versão nova não abrir duas vezes seguidas, o app volta sozinho para a anterior. O que estava preenchido continua.

Só a casca (a tela inicial e o código Android) precisa do instalador do Android.

## Desenvolvimento

Node 24, pnpm e JDK 17. `pnpm install` e depois:

```
pnpm build && pnpm preview    # tudo em http://localhost:4175
pnpm check                    # tipos, testes, build e testes de tela
pnpm apk                      # release/FerramentasDeCampo-X.Y.Z.apk
```

Publicar uma atualização (exemplo: trafo):

```
# suba "versao" em modulos/trafo/modulo.json
pnpm check
pnpm build trafo && pnpm pacote trafo     # zip e catálogo assinado em release/
node scripts/publicar.mjs trafo           # Release trafo-vX.Y.Z e o catálogo
```

Para a casca: suba `casca/modulo.json`, `pnpm apk`, `pnpm pacote casca`, `node scripts/publicar.mjs casca`.
Depois de publicar, faça commit do `catalogo/itens.json`.

O Acionamento e o Diagnóstico de Transformador também existem como apps separados, cada um no seu repositório, gerados
deste código com `pnpm avulsos`.

## Créditos

© Saile Repo. Desenvolvimento: Elias Bruno Silva e Claude Code. Folha de Produção idealizada por Paulo Vitor Ferracini Silva.
