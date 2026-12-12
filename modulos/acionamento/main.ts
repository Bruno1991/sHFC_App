import { startRegistros } from '../../comum/app-registros';
import { sobDemanda } from '../../comum/carregar';
import { byId } from '../../comum/dom';
import { lerEspelho } from '../../comum/espelho';
import { iniciar } from '../../comum/iniciar';
import { acionamentoScreen } from './acionamento-screen';
import { ocorrenciaLabel, registroLabel } from './domain/format';
import { FORMULARIO, registros, STORAGE_KEY } from './storage';
import './acionamento.css'; // por último: usa as camadas (@layer) de comum/styles.css

const pdf = sobDemanda(() => import('./pdf'));

iniciar(async () =>
  startRegistros({
    root: byId('app'),
    store: window.localStorage,
    espelho: await lerEspelho(STORAGE_KEY),
    registros,
    formulario: FORMULARIO,
    textos: {
      nome: 'acionamento',
      botaoFinalizar: 'Finalizar acionamento',
      titulo: 'Últimos acionamentos',
      identificacao: (a) => `Ocorrência ${ocorrenciaLabel(a.ocorrencia)}`,
      rotulo: registroLabel,
    },
    tela: acionamentoScreen,
    carregarPdf: pdf.carregar,
  }),
);
