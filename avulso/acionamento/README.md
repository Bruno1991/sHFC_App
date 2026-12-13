# Acionamento

App Android para preencher em campo o **Acionamento de Manutenção**, com fotos, e gerar o PDF. Funciona sem internet.

**Instalar:** baixe o `__APK__-X.Y.Z.apk` em [Releases](https://github.com/__REPO__/releases/latest). Na primeira
vez, o Android pede para permitir "instalar apps desconhecidos". Depois, o próprio app avisa quando sair versão nova.

## Como funciona

Marque o tipo de caso, responda às confirmações e preencha os dados do serviço, da rede e o que deve ser feito.
Ocorrência, equipe, endereço e acesso são obrigatórios. As fotos vêm da câmera ou da galeria e entram no PDF, uma por
folha.

Para mandar pelo WhatsApp, finalize e toque em **Compartilhar** (PDF com as fotos) ou use **Copiar** (só o texto).

Quem atualiza da versão 1.0 continua com o formulário, o histórico e as fotos que já tinha.

No topo há só três botões: **histórico**, **tema** (seis) e **claro/escuro**. No fim do formulário:

- **Finalizar:** confere o que falta, guarda no histórico e abre a janela com Baixar PDF, Abrir PDF, Compartilhar,
  Editar e Excluir. O histórico guarda os 10 últimos.
- **Copiar:** copia o texto para colar onde quiser.
- **Limpar:** apaga o formulário e as fotos, depois de confirmar.

Nada sai do celular a não ser o que você compartilhar. A internet só é usada para procurar atualização.

## Desenvolvimento

Node 24, pnpm 11, Chrome (testes de tela) e, para o APK, JDK 17 e Android SDK 35.

```bash
pnpm install
pnpm dev      # no navegador
pnpm check    # tipos, testes, build e testes de tela
pnpm apk      # release/__APK__-X.Y.Z.apk
```

O código é gerado a partir do projeto Ferramentas de Campo, onde este formulário também é um módulo. Veja o CLAUDE.md
antes de mudar algo aqui.

## Créditos

© Ermita App. Desenvolvimento: Elias Bruno Silva e Claude Code. Fontes dos temas: Inter, WIN95FA, PT Sans e Selawik
(SIL OFL 1.1). Ícones: Lucide (ISC).
