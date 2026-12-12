import { startRegistros } from '../../comum/app-registros';
import { sobDemanda } from '../../comum/carregar';
import { byId } from '../../comum/dom';
import { lerEspelho } from '../../comum/espelho';
import { iniciar } from '../../comum/iniciar';
import { dataHoraBR } from '../../comum/texto';
import { identificacao } from './medicoes';
import { FORMULARIO, registros, STORAGE_KEY } from './storage';
import { trafoScreen } from './trafo-screen';

const pdf = sobDemanda(() => import('./pdf'));

iniciar(async () =>
  startRegistros({
    root: byId('app'),
    store: window.localStorage,
    espelho: await lerEspelho(STORAGE_KEY),
    registros,
    formulario: FORMULARIO,
    textos: {
      nome: 'diagnóstico',
      botaoFinalizar: 'Finalizar diagnóstico',
      titulo: 'Últimos diagnósticos',
      identificacao,
      rotulo: (r) => `${identificacao(r.dados)} · ${dataHoraBR(new Date(r.finalizadoEm))}`,
    },
    tela: trafoScreen,
    carregarPdf: pdf.carregar,
  }),
);
