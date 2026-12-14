import { CloudDownload, LoaderCircle, X } from 'lucide';
import { btn, BTN_LINK, byId, h, icon } from './dom';
import { showToast } from './feedback';
import { androidBridge, ATUALIZACAO_EVENT, noHub } from './platform';

/**
 * Atualização no APK. O Android lê a última Release de cada repositório (Updater.kt) e diz, para a casca e para cada
 * módulo, se há versão maior; cada um é atualizado sozinho, sem tocar nos outros. Módulo: o pacote é trocado na hora e a
 * página recarrega (o preenchido está salvo). Casca (o APK: o hub ou, no app separado, o próprio app): abre o instalador
 * do Android. No navegador nada disso existe.
 */

export interface Nova {
  versao: string;
  /** Tamanho do download em bytes. */
  tamanho: number;
}

export interface EstadoModulo {
  id: string;
  nome: string;
  descricao: string;
  dono: string;
  /** null = foi publicado, mas ainda não está instalado. */
  versao: string | null;
  nova: Nova | null;
  /** Há versão nova, mas ela precisa de uma casca mais nova que a instalada. */
  exigeCasca: boolean;
}

export interface Estado {
  /** O APK: o hub (id "casca") ou o app separado (o id dele). `nome`: como aparece no celular. */
  casca: { id: string; nome: string; versao: string; nova: Nova | null };
  modulos: EstadoModulo[];
}

/** Detalhe de ATUALIZACAO_EVENT (Updater.kt). */
export type Andamento =
  | { tipo: 'procura'; ok: boolean; erro?: string }
  | { tipo: 'modulo'; id: string; ok: boolean; erro?: string }
  | { tipo: 'casca'; status: 'permission' | 'installing' | 'error'; erro?: string };

/** null no navegador. */
export function lerEstado(): Estado | null {
  return androidBridge ? (JSON.parse(androidBridge.estado()) as Estado) : null;
}

export function tamanhoTexto(n: Nova): string {
  return n.tamanho >= 1_048_576 ? `${(n.tamanho / 1_048_576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.ceil(n.tamanho / 1024)} KB`;
}

const CONSULTA_KEY = 'ferramentas:update-check';
/** Uma consulta automática por hora, seja qual for a página aberta; o botão do rodapé consulta sempre. */
const INTERVALO_MS = 60 * 60 * 1000;

function consultouHaPouco(): boolean {
  try {
    const passou = Date.now() - (Number(localStorage.getItem(CONSULTA_KEY)) || 0);
    return passou >= 0 && passou < INTERVALO_MS; // negativo: o relógio do celular esteve adiantado
  } catch {
    return false;
  }
}

function marcarConsulta(): void {
  try {
    localStorage.setItem(CONSULTA_KEY, String(Date.now()));
  } catch {
    // sem armazenamento: consulta de novo na próxima abertura
  }
}

/** Rodapé com a versão e "Procurar atualização", e o aviso de versão nova desta página (módulo ou casca). */
export function initUpdates(): void {
  const footer = byId('app-version');
  footer.replaceChildren(`Versão ${__MODULO__.versao}`);
  if (noHub && __MODULO__.id !== 'casca') footer.after(h('p', null, h('a', { href: '../../inicio/index.html', id: 'link-inicio', class: `${BTN_LINK} sobre-app underline` }, 'Ferramentas de Campo')));
  const bridge = androidBridge;
  if (!bridge) return;

  const { id } = __MODULO__;
  const apk = lerEstado()!.casca;
  /** Esta página é o próprio APK: a tela inicial do hub ou a do app separado. */
  const ehCasca = id === apk.id;
  const banner = byId('update-banner');
  const footerEl = footer.closest('footer')!;
  /** Versão sendo baixada: uma consulta no meio não apaga o "Baixando...". */
  let instalando: Nova | null = null;
  /** O toque em "Procurar atualização" ainda espera a resposta (a automática não mostra mensagem). */
  let manual = false;

  const exigeCasca = () => !ehCasca && !!lerEstado()!.modulos.find((m) => m.id === id)?.exigeCasca;
  const novaDaqui = (): Nova | null => {
    const e = lerEstado()!;
    return ehCasca ? e.casca.nova : (e.modulos.find((m) => m.id === id)?.nova ?? null);
  };

  const checkBtn = h('button', { type: 'button', id: 'btn-check-update', class: `${BTN_LINK} sobre-app underline -my-3`, onClick: () => procurar(true) });
  const ocupado = (busy: boolean) => {
    checkBtn.disabled = busy;
    checkBtn.setAttribute('aria-busy', String(busy));
    checkBtn.replaceChildren(...(busy ? [icon(LoaderCircle, 'w-3.5 h-3.5 animate-spin'), 'Procurando...'] : ['Procurar atualização']));
  };
  ocupado(false);

  /** Achado pelo toque (a pessoa está no rodapé), o aviso abre no rodapé; achado sozinho, no topo da tela. */
  const posicionar = (noRodape: boolean) => {
    if (noRodape) footerEl.prepend(banner);
    else byId('app').before(banner);
    banner.className = `${noRodape ? 'max-w-3xl w-full mx-auto pb-3 text-left' : 'max-w-3xl w-full mx-auto px-4 pt-4'} hidden`;
  };
  const fechar = () => {
    oferecida = '';
    banner.classList.add('hidden');
    banner.replaceChildren();
  };
  const mostrar = (nova: Nova, texto: string, baixando = false) => {
    banner.replaceChildren(
      h(
        'div',
        { class: 'aviso bg-card border border-brand/40 rounded-2xl p-4 flex items-center gap-3 shadow-lg' },
        icon(baixando ? LoaderCircle : CloudDownload, `w-6 h-6 shrink-0 text-brand-fg${baixando ? ' animate-spin' : ''}`),
        h('p', { class: 'flex-1 text-sm font-semibold text-fg', 'data-testid': 'update-text' }, texto),
        !baixando && h('button', { type: 'button', id: 'btn-update', class: btn('primary'), onClick: () => instalar(nova) }, 'Atualizar'),
        h('button', { type: 'button', class: btn('ghost', 'icon'), 'aria-label': 'Agora não', title: 'Agora não', onClick: fechar }, icon(X, 'w-5 h-5')),
      ),
    );
    banner.classList.remove('hidden');
  };
  /** A versão no aviso aberto ('' = nenhum). */
  let oferecida = '';
  const oferecer = (nova: Nova) => {
    oferecida = nova.versao;
    mostrar(nova, `Nova versão ${nova.versao} disponível (${tamanhoTexto(nova)}).`);
  };

  function instalar(nova: Nova): void {
    const erro = bridge!.atualizar(ehCasca ? 'casca' : id);
    if (erro) {
      showToast(erro, 'error');
      return;
    }
    instalando = nova;
    mostrar(nova, `Baixando a versão ${nova.versao}...`, true);
  }

  function procurar(porToque: boolean): void {
    if (!porToque && (!navigator.onLine || consultouHaPouco())) return;
    if (porToque) {
      manual = true;
      ocupado(true);
    }
    bridge!.procurar();
  }

  function respostaDaProcura(a: Extract<Andamento, { tipo: 'procura' }>): void {
    const porToque = manual;
    manual = false;
    ocupado(false);
    // Um repositório que não respondeu não esconde a versão nova que os outros trouxeram.
    if (a.ok) marcarConsulta();
    else if (!novaDaqui()) {
      if (porToque) showToast(a.erro || 'Não foi possível procurar atualização agora.', 'warning');
      return;
    }
    if (instalando) {
      if (porToque) showToast(`A versão ${instalando.versao} já está sendo baixada.`, 'info');
      return;
    }
    const nova = novaDaqui();
    if (nova && (porToque || oferecida !== nova.versao)) {
      posicionar(porToque);
      oferecer(nova);
      if (porToque) banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (!nova) {
      fechar(); // o que estava oferecido não está mais publicado ou passou a exigir a casca nova
      if (!porToque) return;
      if (exigeCasca()) {
        showToast(`Há uma versão nova desta ferramenta: atualize antes o ${apk.nome}, na tela inicial.`, 'info');
        return;
      }
      const outras = ehCasca && lerEstado()!.modulos.some((m) => m.nova);
      showToast(outras ? 'Há atualização de ferramentas: toque em "Atualizar" na que quiser.' : `Você já está na versão mais recente (${__MODULO__.versao}).`, outras ? 'info' : 'success');
    }
  }

  window.addEventListener(ATUALIZACAO_EVENT, (ev) => {
    const a = (ev as CustomEvent<Andamento>).detail;
    if (a.tipo === 'procura') return respostaDaProcura(a);
    const nova = instalando ?? novaDaqui();
    if (!nova || (a.tipo === 'casca') !== ehCasca) return;
    if (a.tipo === 'modulo') {
      if (a.id !== id) return;
      if (a.ok) {
        location.reload(); // já na versão nova; o que está preenchido foi gravado a cada tecla
        return;
      }
    }
    instalando = null; // baixado: daqui em diante é com o Android (cancelar lá não pode travar o botão aqui)
    if (a.tipo === 'casca' && a.status === 'permission') {
      mostrar(nova, `Permita "Instalar apps desconhecidos" para ${apk.nome} e volte para o app: a instalação continua sozinha.`);
      return;
    }
    if (a.tipo === 'casca' && a.status === 'installing') {
      mostrar(nova, `Confirme a instalação da versão ${nova.versao} na janela do Android. Os seus dados continuam no app.`);
      return;
    }
    showToast(a.erro || 'Não foi possível baixar a atualização. Tente de novo.', 'error');
    oferecer(nova);
  });

  footer.append(' · ', checkBtn);
  // O resultado da última consulta já está no aparelho: o aviso aparece mesmo sem sinal agora.
  posicionar(false);
  const conhecida = novaDaqui();
  if (conhecida) oferecer(conhecida);
  procurar(false);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') procurar(false);
  });
}
