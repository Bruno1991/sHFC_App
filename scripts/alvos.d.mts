export interface Alvo {
  id: string;
  nome: string;
  descricao: string;
  dono: string;
  versao: string;
  cascaMin?: string;
  pasta: string;
  dist: string;
}
export const raiz: string;
export const casca: Alvo;
export const modulos: Alvo[];
export function alvo(id: string): Alvo;
