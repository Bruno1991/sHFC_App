import { OUTRO, valorEscolha, type Acionamento } from './formulario';

/** Campos obrigatórios (*), com o id do elemento que fica marcado na tela. */
type CampoObrigatorio = 'ocorrencia' | 'equipe' | 'endereco' | 'acesso' | 'acesso_outro';

/**
 * Obrigatórios que faltam, na ordem da tela (o primeiro é para onde a tela rola): Número da Ocorrência, Equipe,
 * Endereço e Condição de ACESSO. Com "Outro" escolhido no acesso, o que falta é o texto do campo "Outro".
 */
export function camposFaltando(a: Acionamento): CampoObrigatorio[] {
  const faltam: CampoObrigatorio[] = [];
  if (!a.ocorrencia.trim()) faltam.push('ocorrencia');
  if (!a.equipe.trim()) faltam.push('equipe');
  if (!a.endereco.trim()) faltam.push('endereco');
  if (a.acesso.opcao === OUTRO) {
    if (!valorEscolha(a.acesso)) faltam.push('acesso_outro');
  } else if (!a.acesso.opcao) {
    faltam.push('acesso');
  }
  return faltam;
}
