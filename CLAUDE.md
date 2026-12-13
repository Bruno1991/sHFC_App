# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Hub Android "Ferramentas de Campo" (dono: Saile Repo). Uma casca (WebView) com módulos web, cada um com versão e
atualização próprias. Publicação passo a passo no README. **Publicar (push, Release) só com OK do usuário.**

## Comandos

```
pnpm lint                                      # tsc
pnpm test  |  pnpm exec vitest run trafo       # unidade (todos / um arquivo)
pnpm test:android                              # JUnit de android/app/src/test
pnpm build  |  pnpm build trafo                # dist/ (tudo / um alvo)
pnpm exec playwright test casca -g "atualiza"  # tela: roda contra o dist/, faça o build antes
ALVO=trafo pnpm dev                            # um alvo com recarga
pnpm apk                                       # build e APK assinado em release/
```

Atualização no celular sem publicar nada: `node scripts/apk.mjs --teste` gera o app `br.saile.ferramentas.teste`, que lê o
catálogo de `http://127.0.0.1:8787`. Use `pacote.mjs <id> --teste`, sirva `release/teste/` nessa porta e rode
`adb reverse tcp:8787 tcp:8787`.

## Estrutura

- `comum/`: a base de todos (veio do Ferracine Prod, aprovada em campo). `pagina.html` é a página única de todos os
  alvos: o `index.html` de cada um é só marcador. `app-registros.ts` é o módulo pronto de "preencher, finalizar, PDF,
  histórico".
- `modulos/<id>/`: `modulo.json` (nome, dono, versão, `cascaMin`, ordem) e `main.ts`. `casca/`: a tela inicial.
- `android/`: `Modulos.kt` (versões por módulo e volta automática), `Catalogo.kt` (assinatura), `Updater.kt` (rede e
  instalador), `Ponte.kt` (`window.FerramentasAndroid`, tipada em `comum/platform.ts`).
- Endereços: `/inicio/` e `/m/<id>/`, na mesma origem. No APK, vale a maior versão entre a embutida e a baixada.

## Regras que não aparecem num arquivo só

- **Topo de toda página: só histórico, tema e dia/noite, nessa ordem, sem logo nem título.** O logo da Energisa sai só
  nos PDFs. Botão novo vai na tela, nunca no topo (há teste).
- **Botões, escolhas, cartões e rótulos são só os de `comum/dom.ts`** (`btn`, `BTN_CHOICE`, `gradeBotoes`, `secao`), em
  todos os módulos: sem caixa nativa, pílula nem estilo próprio do módulo. As ações são as de
  `comum/acoes.ts` (Finalizar, Copiar, Limpar) no fim do formulário, nunca fixas; Finalizar abre a janela do histórico com
  Baixar, Abrir, Compartilhar, Editar e Excluir (há teste comparando os módulos).
- Cada módulo leva no pacote a própria cópia de `comum/`. Mudou `comum/`, os módulos só recebem quando cada um ganhar
  versão nova.
- A ponte é contrato com módulos de versões diferentes: método existente não muda nem sai; método novo exige subir a
  casca e o `cascaMin` de quem o usa.
- Um módulo pode voltar de versão sozinho: formato gravado novo tem de ser legível pela versão anterior (acrescente
  campos opcionais; não mude `versao` do estado nem o sentido de um campo).
- A origem é compartilhada: toda chave e todo banco levam o id do módulo (`ferramentas:<id>:...`). Só tema, estilo e os
  resumos do histórico (`resumo.ts`) são comuns.
- `pronto()` (em `iniciar.ts`) só depois de a tela abrir: é o que confirma a versão. Não antecipe.
- As referências de `tests/e2e/__snapshots__/producao` são as do Ferracine Prod: diferença ali é a base se afastando do
  que foi aprovado.
- Trafo: corrente nominal pela fórmula, não pela tabela 115/230 de `design/Diagnostico_Transformador_Atualizado.html`,
  que superestima a nominal e esconde sobrecarga. Tensão nominal é só exemplo no campo, nunca valor preenchido.

## Apps separados

Acionamento e Trafo também são apps próprios (`../Ermita_Acionamento_App`, `../Ermita_Diagnostico_Trafo_App`), gerados
daqui por `pnpm avulsos [id]` (`--conferir` só diz se algum ficou para trás). Nada se edita lá: a base e o módulo vêm
dos mesmos arquivos do hub; o APK e o atualizador, de `avulso/modelo/`; o que é de um app só, de `avulso/<id>/` (no
Acionamento, a migração dos dados da versão 1.0). **Mudou `comum/`, `modulos/acionamento` ou `modulos/trafo`: rode
`pnpm avulsos` e `pnpm check` em cada um.** `comum/update.ts` é trocado na cópia: o que for só do hub fica nele.

## Módulo novo

Pasta em `modulos/<id>/` com `modulo.json`, `index.html` e `main.ts` (copie os do trafo), ícone em `design/<id>.png` e
`pnpm icons`. Pode ser publicado só pelo catálogo: aparece na tela inicial com "Instalar".
Nomes: só os apps do Bruno começam com `s` minúsculo; com outros criadores, nome genérico.

## Chaves

Assinatura do APK: variáveis `FERRAMENTAS_*` em `C:\dev\.env`. Catálogo: `C:\dev\.secrets\ferramentas-catalogo.pem`
(a pública fica em `android/app/catalogo-chave-publica.txt`). **Perder qualquer uma impede atualizar os celulares.**
