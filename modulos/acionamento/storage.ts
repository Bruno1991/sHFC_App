import { type Esquema, texto } from '../../comum/esquema';
import { criarRegistros, type Formulario } from '../../comum/registros';
import { ACESSOS, type Acionamento, acionamentoVazio, BITOLAS, CASOS, COMUNICACOES, type Escolha, estaVazio, naOrdem, OUTRO, PERGUNTAS, REDES_PRIMARIAS, REDES_SECUNDARIAS, type Resposta, RESPOSTAS } from './domain/formulario';

export const STORAGE_KEY = 'ferramentas:acionamento:v1';

/** Só as opções da lista, sem repetir, na ordem da lista. */
const marcados = (opcoes: readonly string[], v: unknown): string[] => (Array.isArray(v) ? naOrdem(opcoes, v) : []);

/** Escolha com "Outro": opção que não existe mais volta a "nada escolhido"; o texto do Outro fica. */
function escolha(opcoes: readonly string[], v: unknown): Escolha {
  const e = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const opcao = texto(e.opcao);
  return { opcao: opcao === OUTRO || opcoes.includes(opcao) ? opcao : '', outro: texto(e.outro) };
}

const resposta = (v: unknown): Resposta | '' => ((RESPOSTAS as readonly unknown[]).includes(v) ? (v as Resposta) : '');

/**
 * O formulário, campo a campo, na ordem com que o app grava (`acionamentoVazio`): diferente, o JSON mudaria e o app
 * regravaria tudo a cada abertura (há teste). Nada aqui invalida: o que não serve volta vazio.
 */
const ACIONAMENTO: Esquema<Acionamento> = {
  casos: (v) => marcados(CASOS, v),
  confirmacoes: (v) => PERGUNTAS.map((_, i) => resposta(Array.isArray(v) ? v[i] : undefined)),
  ocorrencia: texto,
  equipe: texto,
  endereco: texto,
  acesso: (v) => escolha(ACESSOS, v),
  comunicacao: (v) => marcados(COMUNICACOES, v),
  redePrimaria: (v) => escolha(REDES_PRIMARIAS, v),
  bitola: (v) => escolha(BITOLAS, v),
  redeSecundaria: (v) => escolha(REDES_SECUNDARIAS, v),
  identificado: texto,
  servico: texto,
  material: texto,
  fone: texto,
};

export const FORMULARIO: Formulario<Acionamento> = { esquema: ACIONAMENTO, vazio: (anterior) => acionamentoVazio(anterior?.fone), estaVazio };
export const registros = criarRegistros(STORAGE_KEY, FORMULARIO);
