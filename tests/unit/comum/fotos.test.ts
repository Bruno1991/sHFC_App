import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { copiarFotos, GRUPO_ATUAL, guardarFoto, limparFotos, listarFotos, manterSoGrupos, moverFotos, removerFoto } from '../../../comum/fotos';

const jpeg = (marca: string) => new Blob([marca], { type: 'image/jpeg' });

describe('fotos no IndexedDB', () => {
  it('guarda na ordem em que foram anexadas, remove uma e limpa tudo', async () => {
    const a = await guardarFoto(jpeg('a'));
    const b = await guardarFoto(jpeg('b'));
    const c = await guardarFoto(jpeg('c'));
    expect((await listarFotos()).map((f) => f.id)).toEqual([a.id, b.id, c.id]);
    expect(await (await listarFotos())[1]!.blob.text()).toBe('b');

    await removerFoto(b.id);
    expect((await listarFotos()).map((f) => f.id)).toEqual([a.id, c.id]);

    await limparFotos();
    expect(await listarFotos()).toEqual([]);
  });

  it('grupos: Finalizar move, Editar copia (o original fica), e a abertura apaga os grupos órfãos', async () => {
    const texto = async (grupo: string) => Promise.all((await listarFotos(grupo)).map((f) => f.blob.text()));
    await guardarFoto(jpeg('x'));
    await guardarFoto(jpeg('y'));
    await moverFotos(GRUPO_ATUAL, 'r1');
    expect(await listarFotos()).toEqual([]);
    expect(await texto('r1')).toEqual(['x', 'y']);

    await copiarFotos('r1', GRUPO_ATUAL);
    expect(await texto(GRUPO_ATUAL)).toEqual(['x', 'y']);
    expect(await texto('r1')).toEqual(['x', 'y']);
    expect((await listarFotos()).map((f) => f.id)).not.toEqual((await listarFotos('r1')).map((f) => f.id));

    await guardarFoto(jpeg('z'), 'orfao');
    await manterSoGrupos(new Set([GRUPO_ATUAL, 'r1']));
    expect(await listarFotos('orfao')).toEqual([]);
    expect(await texto('r1')).toEqual(['x', 'y']);
    expect(await texto(GRUPO_ATUAL)).toEqual(['x', 'y']);
  });
});
