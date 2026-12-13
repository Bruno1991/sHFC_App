# Diagnóstico de Trafo

App Android que analisa as medições de um **transformador de distribuição**: carregamento, equilíbrio de fases, tensão
e ajuste de TAP, com PDF. Funciona sem internet.

**Instalar:** baixe o `__APK__-X.Y.Z.apk` em [Releases](https://github.com/__REPO__/releases/latest). Na primeira
vez, o Android pede para permitir "instalar apps desconhecidos". Depois, o próprio app avisa quando sair versão nova.

## Como funciona

Escolha o nível de tensão e o transformador, digite as correntes e tensões medidas e toque em **Calcular diagnóstico**.
O app mostra o carregamento, a fase mais carregada, a redistribuição sugerida, o transformador recomendado e o TAP. Dá
para anexar fotos, que entram no PDF.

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
