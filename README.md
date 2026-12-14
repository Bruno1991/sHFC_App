# Ferramentas de Campo

Um app Android com várias ferramentas do eletricista dentro, 100% offline. **Cada ferramenta se atualiza sozinha**: sai
versão nova do Diagnóstico de Transformador, só ele é baixado (cerca de 0,5 MB, sem instalador) e o resto não muda.

| Ferramenta | O que faz | Dono |
|---|---|---|
| Folha de Produção | OSs do turno e o Espelho de Campo em PDF | Ferracine Prod |
| Acionamento de Manutenção | Acionamento com fotos em PDF e em texto para copiar | Ermita App |
| Diagnóstico de Transformador | Carregamento, equilíbrio de fases, tensão e TAP, com PDF | Ermita App |

No topo de toda tela há só três botões: histórico, tema e dia/noite (este some no tema Windows XP, que só tem o claro). O histórico guarda o que foi finalizado, com
Baixar PDF, Abrir, Compartilhar, Editar e Excluir.

## Como a atualização funciona

Este projeto é só a galeria. Cada ferramenta tem o próprio repositório, e o hub lê a última Release de cada um:

| Ferramenta | Repositório |
|---|---|
| Folha de Produção | [Ferracine/Ferracine_Prod](https://github.com/Ferracine/Ferracine_Prod) |
| Acionamento de Manutenção | [Bruno1991/Ermita_Acionamento_App](https://github.com/Bruno1991/Ermita_Acionamento_App) |
| Diagnóstico de Transformador | [Bruno1991/Ermita_Diagnostico_Trafo_App](https://github.com/Bruno1991/Ermita_Diagnostico_Trafo_App) |

1. Uma vez por hora com o app aberto, ou no botão "Procurar atualização", o hub consulta as Releases.
2. A pessoa toca em **Atualizar** na ferramenta que quiser. O pacote é conferido (assinatura, tamanho e SHA-256) e passa a
   valer na hora, sem instalador.
3. Se a versão nova não abrir duas vezes seguidas, o app volta sozinho para a anterior. O que estava preenchido continua.

Só o próprio hub (a galeria e o código Android) precisa do instalador do Android.

## Desenvolvimento

Node 24, pnpm e JDK 17.

```
pnpm install
pnpm check                  # tipos, testes, build e testes de tela
pnpm apk                    # release/FerramentasDeCampo-X.Y.Z.apk
pnpm release "o que mudou"  # sobe a versão, confere tudo, envia e publica
```

`apps.json` é a lista de apps. `kit/` é a base comum (tela, temas, PDF, histórico, casca Android e publicação), que cada app
leva como biblioteca: mudou o kit, `pnpm kit:enviar` o entrega aos projetos vizinhos.

## Créditos

© Saile Repo. Desenvolvimento: Elias Bruno Silva e Claude Code. Folha de Produção idealizada por Paulo Vitor Ferracini Silva.
