# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Hub Android "Ferramentas de Campo" (dono: Saile Repo): só a galeria que mostra, instala e atualiza os apps, e o `kit/`, a
base que todos usam. **O código de cada app fica no repositório dele; nada de app é editado aqui.** **Publicar (push,
Release) só com OK do usuário.**

| O que mudar | Onde |
|---|---|
| Folha de Produção | `../Ferracine_Prod` |
| Acionamento | `../Ermita_Acionamento_App` |
| Diagnóstico de Transformador | `../Ermita_Diagnostico_Trafo_App` |
| Apresentação de Equipe | `../Ermita_Apresentacao_App` |
| Botões, temas, PDF, histórico, atualizador, casca Android | `kit/`, e depois `pnpm kit:enviar` |
| Tela inicial do hub | `casca/` |
| Quais apps aparecem | `apps.json` |

## Comandos

```
pnpm check                          # tipos, testes, JUnit, build (baixa a última Release de cada app) e telas
pnpm build:local                    # o mesmo build com o release/ dos projetos vizinhos, sem precisar publicar
pnpm exec playwright test inicio -g "atualiza"   # telas: rodam contra o dist/, faça o build antes
pnpm test:android                   # JUnit da casca (kit/android/app/src/test)
pnpm apk                            # release/FerramentasDeCampo-X.Y.Z.apk com o dist/ atual
pnpm kit:enviar [id]                # leva o kit aos apps (suba antes a versão em kit/package.json)
```

## Como a atualização funciona

- Cada Release de um app leva três arquivos: o APK (app separado), `<id>-X.Y.Z.zip` (o módulo para o hub) e
  `publicacao.json`, que descreve os dois, com SHA-256, e é assinado. Quem faz é `pnpm release` no repositório do app
  (`kit/scripts/release.mjs`).
- O hub lê `https://github.com/<repo>/releases/latest/download/publicacao.json` de cada app de `apps.json` (e o dele
  próprio, que traz a lista: app novo aparece sem trocar o APK). Release sem esse arquivo é ignorada.
- O módulo é trocado na hora, sem instalador, e volta sozinho à versão anterior se não abrir duas vezes (`Modulos.kt`).
- A casca é uma só: com `assets/www/apps.json` ela é o hub; sem, é o APK separado de um app. `kit apk` gera `android/` a
  partir de `kit/android`, do `app.json` e da versão do `package.json`.

Testar a atualização sem publicar: `pnpm exec kit apk --teste` (app `br.saile.ferramentas.teste`); no app a testar, suba a
versão, `pnpm build` e `pnpm exec kit publicacao --teste C:/dev/s_HFC_App/release/github`; sirva essa pasta em
`127.0.0.1:8787` e rode `adb reverse tcp:8787 tcp:8787`.

## Regras que não aparecem num arquivo só

- **No hub, o topo de toda página tem só histórico, tema e dia/noite, nessa ordem, sem logo nem título** (há teste); no tema XP, só claro, o dia/noite some.
  Exceção só na tela inicial (`casca/`): entre o histórico e o tema ficam lista/grade e Organizar (pedido do Bruno, 15/12/2026). A
  vista e a ordem escolhidas ficam no aparelho (`casca/arranjo.ts`, chaves `ferramentas:inicio:*`) e valem sobre o `ordem` dos
  `app.json`; app instalado depois entra no fim. App sem histórico (Apresentação) fica só com tema e dia/noite. A
  Folha separada mantém o logo e o nome no topo, como foi publicada (`mostrarMarca` no `main.ts` dela).
- **Botões, escolhas, cartões e rótulos são só os de `kit/web/dom.ts`**, em todos os apps: sem caixa nativa, pílula nem
  estilo próprio. As ações são as de `kit/web/acoes.ts` (Finalizar, Copiar, Limpar) no fim do formulário, nunca fixas.
- Cada app guarda em `vendor/` a versão do kit que usa: mudar o kit não muda app nenhum até o `kit:enviar` e uma Release.
- A ponte (`Ponte.kt`, `kit/web/platform.ts`) é contrato com módulos de versões diferentes: método existente não muda nem
  sai; método novo exige subir o hub e o `cascaMin` no `app.json` de quem o usa, a não ser que o módulo confira se o
  método existe e tenha um caminho para o hub antigo (`compartilharTexto`, hub 1.0.7: sem ele, `kit/web/compartilhar.ts` cai
  no link do WhatsApp).
- Um módulo pode voltar de versão sozinho: formato gravado novo tem de ser legível pela versão anterior (acrescente
  campos opcionais; não mude `versao` do estado nem o sentido de um campo).
- No hub a origem é compartilhada: toda chave e todo banco levam o id do módulo (`ferramentas:<id>:...`). São comuns
  só o tema, o estilo, os resumos do histórico, a hora da última consulta, o turno da Folha (`ferramentas:turno`, abaixo) e o
  banco do espelho (`ferramentas`, uma chave por módulo, que fica na versão 1 para sempre).
- **A Folha empresta dados às outras** (`kit/web/turno.ts`, chave `ferramentas:turno`, só no hub): ela grava a equipe e as OSs
  do turno (número, tipo, UTM) num formato próprio do contrato e, desde a Folha 1.4.33 (kit 1.0.9), o `cabecalho` opcional
  (nomes, horário, viatura, bodycams) que a Apresentação de Equipe usa. No Acionamento e no Trafo a equipe vem sozinha e a lista
  `campoOcorrencia` (`kit/web/ocorrencia.ts`, kit 1.0.10) é o único controle do número: as ocorrências da Folha e
  "Outro (digitar)", que (como uma OS S/N) mostra o campo do número; nunca lista e campo juntos. Ela escreve o número e a UTM
  nos campos como se fossem digitados (a tela grava pelo próprio ouvinte); `equipeAoAbrir` diz quando a equipe entra (formulário novo, vazio e
  com a equipe em branco). A equipe que veio da Folha fica marcada no rascunho (`equipeDaFolha`, opcional, `receberEquipe`)
  e não conta para o formulário estar em uso (`semEquipeDaFolha` no `FORMULARIO` de cada app): senão travaria o Editar do
  histórico; com a marca, a de um turno anterior também é trocada ao abrir, em vez de ficar presa. Escolher S/N não apaga número digitado à mão; trocar
  o número por um fora da lista tira só a UTM da anterior (`semUtm`). Mudar o contrato: só
  acrescente campos (módulos de versões diferentes leem a mesma chave).
- `pronto()` (em `iniciar.ts`) só depois de a tela abrir: é o que confirma a versão. Não antecipe.
- **Política de conteúdo (CSP)** em toda página (`pagina.html` + `politica()` em `kit/vite.mjs`): só script do próprio app
  (o embutido do tema entra pelo hash, calculado no build) e nada de conexão, imagem ou fonte de fora. Precisar de algo
  externo (um `fetch` para outro site, por exemplo) exige mudar a política; script embutido novo entra sozinho no hash.
- Estado ilegível ao abrir (`armazem.ts`) fica guardado em `<chave>:ilegivel` antes de a primeira gravação passar por cima
  (as fotos dele também ficam); sem espaço para o estado atual, ou 30 dias depois (`PRAZO_ILEGIVEL`, data em
  `<chave>:ilegivel:em`), a cópia sai ('') e as fotos dela também.
- `publicacao.json` leva `validoAte` (assinado, 2 anos): vencida, o hub recusa (`Catalogo.kt`); sem o campo (publicações
  antigas) vale. App sem Release por 2 anos some das atualizações até a próxima Release.
- O APK não faz backup na nuvem nem por adb (`allowBackup="false"`): são dados de campo. A cópia na troca de aparelho fica.
- O atalho na tela do celular depende do nome `<pacote>.MainActivity` (o `activity-alias` do manifesto): não mude.
- **Uma fonte só**: o que dois apps fazem igual fica no kit, nunca copiado. Em especial: GPS (`kit-campo/gps`,
  `pegarPosicao`), datas e textos (`kit-campo/texto`: `hojeISO`, `dataBR`, `umaLinha`, `numeroOuSN`, `formatarTelefone`),
  campo obrigatório (`avisarFaltando` em `feedback.ts`; campo escondido por uma lista marca a lista,
  `substituirQuandoEscondido` em `dom.ts`), lista com "Outro (digitar)" que abre o campo (`listaComOutro` em
  `lista-outro.ts`: ocorrência, bitola, eletricistas), campo com rótulo (`campoRotulado`), Solo/Dupla (`soloDupla` em
  `dom.ts`), maiúsculas com travessão no vazio (`maiusculas` em `texto.ts`), escolha de várias (`BTN_CHOICE_VARIAS`) e o
  voltar.
- **Voltar com formulário em uso** (`perguntarSaida` em `voltar.ts`): Descartar, Salvar para continuar depois e Continuar
  editando. Sair do app usa `sair()` da ponte (hub 1.0.8) quando existe; no hub antigo, `history.go`.
- **Fotos** (`imagem.ts`, `fotos.ts`, `painel-fotos.ts`): reduzidas a 1600 px com `createImageBitmap` (girando pelo
  EXIF), duas por vez, cada uma grava assim que fica pronta, com uma miniatura de 270 px e o tamanho (campos opcionais:
  registro antigo sem eles continua valendo). A tela mostra a miniatura; o PDF usa o tamanho guardado.
- **Tema XP**: segue à risca o `s_Craft_Panel` (`xp.css`): caixa de 13 px com borda #1c5180 e visto verde #21a121,
  rádio com ponto verde e `zoom 1.5` até 760 px. Escolha única é rádio (`.escolha`), várias é caixa (`.escolha-varias`).
- **Texto de exemplo nos campos** nunca traz dado real (UTM, nomes, números): vazio ou o formato (`HH:MM`,
  `Só números`, `Cidade-UF`, `XX/XXXX`).

## App novo no hub

Um repositório com `app.json` (copie o do Trafo), `src/main.ts` que chama `iniciar()`, `design/icone.png` e os arquivos de
configuração de uma linha. Acrescente `{id, repo}` em `apps.json`, rode `pnpm kit:enviar <id>` e publique a Release dele.
Nomes: só os apps do Bruno começam com `s` minúsculo; com outros criadores, nome genérico.

## Chaves

Assinatura do APK: variáveis `<android.chave>_*` em `C:\dev\.env` (no hub, `FERRAMENTAS_*`). Publicações:
`C:\dev\.secrets\ferramentas-catalogo.pem` (a pública fica em `kit/android/app/catalogo-chave-publica.txt`), a mesma para
todos os apps. **Perder qualquer uma impede atualizar os celulares.**
