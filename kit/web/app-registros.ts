import type { Arquivo } from './arquivos';
import { chaveIlegivel, type KeyValueStore, lerChave } from './armazem';
import { byId, CALLOUT, h, pausarToques } from './dom';
import type { Gravacao } from './espelho';
import { confirmModal, EVENTO_JANELA, isModalOpen, showToast } from './feedback';
import { copiarFotos, GRUPO_ATUAL, limparFotos, listarFotos, manterSoGrupos, moverFotos } from './fotos';
import { criarHistorico } from './historico';
import { novoId } from './id';
import { emParalelo, jpegParaPdf } from './imagem';
import { painelFotos, type PainelFotos } from './painel-fotos';
import type { FotoPdf } from './pdf-base';
import { criarPersistencia } from './persistir';
import { type criarRegistros, type Estado, type Formulario, idsGravados, reabrirDados, type Registro, removerRegistro, saiAoFinalizar } from './registros';
import { gravarResumo } from './resumo';
import { dataHoraBR } from './texto';
import { perguntarSaida, prenderVoltar } from './voltar';

/** O que o controlador entrega à tela do formulário. A tela guarda o próprio estado e avisa cada alteração. */
export interface TelaProps<D> {
  inicial: D;
  /** Corrigindo um registro do histórico ("Editar"); o aviso no topo já vem daqui. */
  reaberta: Registro<D> | null;
  fotos: PainelFotos;
  onChange: (d: D) => void;
  onLimpar: () => void;
  /** Já com os obrigatórios conferidos pela tela. */
  onFinalizar: () => void;
}

export interface Textos<D> {
  /** "acionamento", "diagnóstico": entra nas mensagens (sempre masculino). */
  nome: string;
  /** Texto do botão de finalizar, citado nas mensagens. */
  botaoFinalizar: string;
  /** Botão do topo e título do histórico. */
  titulo: string;
  /** "Ocorrência 123", "75 kVA". */
  identificacao: (d: D) => string;
  rotulo: (r: Registro<D>) => string;
}

export interface PdfRegistros<D> {
  montar: (r: Registro<D>, fotos: readonly FotoPdf[]) => Arquivo;
}

export interface Props<D> {
  root: HTMLElement;
  store: KeyValueStore;
  espelho: Gravacao | null;
  registros: ReturnType<typeof criarRegistros<D>>;
  formulario: Formulario<D>;
  textos: Textos<D>;
  tela: (p: TelaProps<D>) => HTMLElement;
  carregarPdf: () => Promise<PdfRegistros<D>>;
}

/**
 * Controlador dos módulos de um formulário só. Toda ação passa por `update()`, que grava e redesenha; o que a tela
 * digita passa por `onChange`, que só grava (o foco e o teclado ficam).
 */
export function startRegistros<D>(p: Props<D>): void {
  const { registros, textos, store } = p;
  const Nome = textos.nome.charAt(0).toUpperCase() + textos.nome.slice(1);
  // O gravado, antes de loadData, que regrava; a cópia do ilegível, depois (loadData a cria ou a vence pelo prazo).
  const gravado = lerChave(store, registros.chave);
  const data: Estado<D> = registros.loadData(store, p.espelho);
  const conhecidos = idsGravados(gravado, p.espelho?.json, lerChave(store, chaveIlegivel(registros.chave)));
  /** Abortado ao redesenhar a tela: o que ela deixou em andamento (anexar fotos) não volta. */
  let tela = new AbortController();
  let fotosNoFormulario = 0;
  let fotos: PainelFotos;
  /**
   * Finalizar, Editar ou Limpar em andamento (esperam o IndexedDB): um segundo toque nesse meio-tempo não repete a
   * ação (um "Finalizar" duplo guardaria o formulário já em branco).
   */
  let ocupado = false;

  async function exclusivo(acao: () => Promise<void>): Promise<void> {
    if (ocupado) return;
    ocupado = true;
    try {
      await acao();
    } finally {
      ocupado = false;
    }
  }

  const persist = criarPersistencia(() => registros.saveData(store, data));
  const resumir = () => gravarResumo(__MODULO__.id, data.historico.map((r) => ({ rotulo: textos.rotulo(r), baixado: !!r.baixadaEm })));

  /** Devolve se gravou no aparelho. */
  function update(mutate: (d: Estado<D>) => void, rerender = true): boolean {
    mutate(data);
    const ok = persist();
    resumir();
    if (rerender) render();
    return ok;
  }

  function render(): void {
    tela.abort();
    tela = new AbortController();
    const { signal } = tela;
    byId('badge-status').textContent = data.reaberta ? `Corrigindo: ${textos.identificacao(data.reaberta.dados)}` : `Novo ${textos.nome}`;
    fotos = painelFotos(signal, (n) => {
      fotosNoFormulario = n;
      voltarDoApp.sincronizar();
    });
    p.root.replaceChildren(
      ...avisoDeCorrecao(),
      p.tela({
        inicial: data.rascunho,
        reaberta: data.reaberta,
        fotos,
        onChange: (d) => {
          if (signal.aborted) return; // já finalizado ou limpo, só falta redesenhar: a tecla não traz o antigo de volta
          data.rascunho = d;
          persist(true);
          voltarDoApp.sincronizar(); // a primeira tecla passa a segurar o voltar
        },
        onLimpar: limpar,
        onFinalizar: finalizar,
      }),
    );
    voltarDoApp.sincronizar(); // finalizado ou limpo: o voltar sai de novo sem perguntar
  }

  function avisoDeCorrecao(): HTMLElement[] {
    const r = data.reaberta;
    if (!r) return [];
    const quem = `${textos.identificacao(r.dados)}, finalizado em ${dataHoraBR(new Date(r.finalizadoEm))}`;
    return [
      h(
        'div',
        { class: `${CALLOUT.warning} mb-6`, role: 'status', 'data-testid': 'corrigindo' },
        `Corrigindo o ${textos.nome} (${quem}). Toque em "${textos.botaoFinalizar}" para guardar a correção, ou em "Limpar" para descartá-la.`,
      ),
    ];
  }

  const aoTopo = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  /** "Limpar": o formulário volta em branco; a correção de um registro é descartada. */
  function limpar(): void {
    const reaberta = data.reaberta;
    const t = reaberta
      ? {
          titulo: 'Descartar a correção',
          texto: `Descartar a correção? O ${textos.nome} (${textos.identificacao(reaberta.dados)}) volta ao histórico como estava antes de você tocar em "Editar".`,
          ok: 'Descartar correção',
          cancelar: 'Continuar corrigindo',
        }
      : { titulo: 'Limpar formulário', texto: 'Limpar todas as respostas e fotos?', ok: 'Limpar', cancelar: 'Cancelar' };
    confirmModal(t.titulo, t.texto, { label: t.ok, variant: 'danger' }, () => void exclusivo(() => limparAgora(!!reaberta)), t.cancelar);
  }

  /** `sair`: descartar na janela de saída; limpa e sai sem redesenhar a tela que vai embora. */
  async function limparAgora(correcao: boolean, sair = false): Promise<void> {
    tela.abort(); // foto sendo anexada agora não entra no formulário limpo
    try {
      await limparFotos(GRUPO_ATUAL);
    } catch {
      render(); // nada foi limpo: o formulário e as fotos continuam
      showToast('Não foi possível apagar as fotos no aparelho. Tente de novo.', 'error');
      return;
    }
    update(registros.limparDados, !sair);
    if (sair) {
      voltarDoApp.sair();
      return;
    }
    aoTopo();
    if (correcao) showToast(`Correção descartada: o ${textos.nome} voltou ao histórico.`, 'info');
  }

  /** Pergunta antes só se um registro ainda não baixado for sair do histórico. */
  function finalizar(): void {
    if (ocupado) return;
    const sai = saiAoFinalizar(data);
    if (!sai || sai.baixadaEm) {
      void exclusivo(finalizarAgora);
      return;
    }
    confirmModal(
      'Conferir antes de finalizar',
      h('div', { class: CALLOUT.danger }, `O PDF do ${textos.nome} ${textos.rotulo(sai)} não foi baixado e ele sai do histórico ao finalizar: baixe antes, se precisar.`),
      { label: 'Finalizar mesmo assim', variant: 'accent' },
      () => void exclusivo(finalizarAgora),
      'Voltar',
    );
  }

  /**
   * Grava o estado ANTES de mover as fotos: se o Android matar o app no meio, as fotos continuam no formulário (não
   * ficam num grupo que nenhum registro conhece, que a abertura apagaria).
   */
  async function finalizarAgora(): Promise<void> {
    if (p.formulario.estaVazio(data.rascunho)) return; // já finalizado (a tela ainda não tinha sido redesenhada)
    if (fotos.ocupado()) showToast('Guardando as fotos antes de finalizar...', 'info');
    await fotos.prontas();
    const id = novoId();
    tela.abort(); // nada mais entra no formulário que está saindo
    let semFotos: string[] = [];
    const salvou = update((d) => (semFotos = registros.finalizarDados(d, id, new Date().toISOString(), fotosNoFormulario)), false);
    try {
      await moverFotos(GRUPO_ATUAL, id);
    } catch {
      showToast(`Não foi possível guardar as fotos do ${textos.nome} no aparelho. Libere espaço: elas continuam no formulário.`, 'error');
    }
    render();
    // Só apaga as fotos do que saiu do histórico se o estado novo foi gravado (senão o antigo ainda conta com elas).
    if (salvou) for (const grupo of semFotos) void limparFotos(grupo).catch(() => undefined);
    aoTopo();
    pausarToques(); // o dedo ainda no botão não toca na janela que abre embaixo dele
    historico.abrir(data.historico[0]);
    if (salvou) showToast(`${Nome} finalizado e salvo no aparelho. O PDF pode ser baixado quando quiser.`, 'success');
  }

  /** "Editar" só com o formulário vazio e sem outra correção em andamento (ela se perderia). */
  const formularioAberto = () => data.reaberta !== null || !p.formulario.estaVazio(data.rascunho) || fotosNoFormulario > 0;

  function reabrir(r: Registro<D>): void {
    if (ocupado || formularioAberto()) return;
    confirmModal(
      `Editar ${textos.nome}`,
      `O ${textos.nome} ${textos.rotulo(r)} volta ao formulário para você corrigir; ao finalizar, o corrigido volta ao topo do histórico.`,
      { label: `Editar ${textos.nome}`, variant: 'primary' },
      () => void exclusivo(() => reabrirAgora(r)),
    );
  }

  async function reabrirAgora(r: Registro<D>): Promise<void> {
    if (formularioAberto()) return;
    tela.abort();
    try {
      // A tela pode ainda não ter contado as fotos do formulário (app recém-aberto): confere no próprio banco.
      if ((await listarFotos(GRUPO_ATUAL)).length) {
        render();
        showToast('O formulário tem fotos: finalize ou limpe antes de editar.', 'warning');
        return;
      }
      await copiarFotos(r.id, GRUPO_ATUAL);
    } catch {
      render();
      showToast('Não foi possível copiar as fotos no aparelho. Libere espaço e tente de novo.', 'error');
      return;
    }
    update((d) => reabrirDados(d, r));
    aoTopo();
    showToast(`${Nome} reaberto: corrija o que precisar e toque em "${textos.botaoFinalizar}".`, 'info');
  }

  /**
   * Último PDF montado: baixar, abrir e compartilhar o mesmo registro não o refaz. Só um (com 30 fotos o PDF e o
   * base64 passam de 25 MB: guardar um por registro pesaria na WebView).
   */
  let memo: { r: Registro<D>; pdf: Arquivo } | null = null;

  document.addEventListener(EVENTO_JANELA, () => {
    if (!isModalOpen()) memo = null; // com a janela fechada, só ocuparia a memória de que a câmera precisa
  });

  async function montarPdf(r: Registro<D>): Promise<Arquivo> {
    const [mod, salvas] = await Promise.all([p.carregarPdf(), listarFotos(r.id)]);
    // Duas por vez: foto antiga (sem o tamanho guardado) é aberta, e cada uma aberta ocupa ~8 MB.
    const fotos = (await Promise.all(emParalelo(salvas, 2, (f) => jpegParaPdf(f.blob, f)))).filter((f): f is FotoPdf => f !== null);
    const pdf = mod.montar(r, fotos);
    memo = { r, pdf };
    return pdf;
  }

  /**
   * Voltar com o formulário em uso (ou uma correção aberta): a janela de saída do kit. "Salvar para continuar depois"
   * sai com o rascunho e as fotos gravados (voltam ao abrir); "Descartar" limpa como o "Limpar" e sai.
   */
  function voltar(): void {
    const reaberta = data.reaberta;
    perguntarSaida(
      reaberta
        ? {
            titulo: 'Correção em andamento',
            texto: `A correção do ${textos.nome} (${textos.identificacao(reaberta.dados)}) ainda não foi finalizada.`,
            descartar: 'Descartar correção',
          }
        : { titulo: `${Nome} em andamento`, texto: `O ${textos.nome} ainda não foi finalizado.` },
      // O rascunho já está gravado (a cada tecla): salvar é só sair.
      { aoSalvar: () => voltarDoApp.sair(), aoDescartar: () => void exclusivo(() => limparAgora(!!reaberta, true)) },
    );
  }
  const voltarDoApp = prenderVoltar(formularioAberto, voltar);
  render();
  resumir();

  const historico = criarHistorico<Registro<D>>({
    textos: {
      titulo: textos.titulo,
      encerrado: `${Nome} finalizado`,
      vazio: `Nenhum ${textos.nome} finalizado ainda. Eles aparecem aqui ao tocar em "${textos.botaoFinalizar}".`,
      editarBloqueado: `Para editar um ${textos.nome} finalizado, finalize ou limpe antes o formulário aberto.`,
      excluir: {
        titulo: `Excluir ${textos.nome}`,
        pergunta: (r) => `Excluir o ${textos.nome} ${textos.rotulo(r)} do histórico, com as fotos dele? O PDF já baixado no celular não é apagado.`,
        feito: `${Nome} excluído do histórico.`,
      },
    },
    itens: () => data.historico,
    rotulo: textos.rotulo,
    baixado: (r) => !!r.baixadaEm,
    bloqueado: formularioAberto,
    preparar: p.carregarPdf,
    montarPdf: (r) => (memo?.r === r ? memo.pdf : montarPdf(r)),
    marcarBaixado: (r) => update(() => { r.baixadaEm = new Date().toISOString(); }, false),
    editar: reabrir,
    excluir: (r) => {
      update((d) => { d.historico = removerRegistro(d.historico, r); }, false);
      void limparFotos(r.id).catch(() => undefined);
    },
  });

  // Fotos de grupos que o estado não conhece (o app morreu no meio de uma ação): ocupam espaço e nunca apareceriam.
  const grupos = new Set([GRUPO_ATUAL, ...conhecidos, ...data.historico.map((r) => r.id), ...(data.reaberta ? [data.reaberta.id] : [])]);
  void manterSoGrupos(grupos).catch(() => undefined);
}
