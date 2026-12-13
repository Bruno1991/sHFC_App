import { showToast } from './feedback';

/**
 * Grava no aparelho e avisa se falhar. `quieto`: gravação automática a cada tecla, que avisa só na primeira falha
 * seguida (senão seria um aviso por letra); ações do usuário (salvar, excluir...) avisam sempre.
 */
export function criarPersistencia(gravar: () => boolean): (quieto?: boolean) => boolean {
  let falhou = false;
  return (quieto = false) => {
    const ok = gravar();
    if (!ok && !(quieto && falhou)) showToast('Não foi possível salvar no aparelho. Libere espaço e não feche o app.', 'error');
    falhou = !ok;
    return ok;
  };
}
