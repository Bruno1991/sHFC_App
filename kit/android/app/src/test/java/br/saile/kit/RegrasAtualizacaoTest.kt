package br.saile.kit

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.UnknownHostException

class RegrasAtualizacaoTest {
    private val p = "https://github.com/x/y/releases/download/"

    @Test
    fun `so baixa do proprio repositorio e do tipo certo`() {
        assertTrue(RegrasAtualizacao.enderecoValido("${p}trafo-v1.0.1/trafo-1.0.1.zip", p, ".zip"))
        assertFalse(RegrasAtualizacao.enderecoValido("${p}trafo-v1.0.1/trafo.apk", p, ".zip"))
        assertFalse(RegrasAtualizacao.enderecoValido("https://github.com/outro/y/releases/download/a/a.zip", p, ".zip"))
        assertFalse(RegrasAtualizacao.enderecoValido("${p}../../../z.zip", p, ".zip"))
    }

    @Test
    fun `recusa APK de outro app, corrompido ou que nao e mais novo`() {
        assertNull(RegrasAtualizacao.recusaApk("a", 2, "a", 1, "App"))
        assertNotNull(RegrasAtualizacao.recusaApk(null, 0, "a", 1, "App"))
        assertNotNull(RegrasAtualizacao.recusaApk("b", 2, "a", 1, "App"))
        assertNotNull(RegrasAtualizacao.recusaApk("a", 1, "a", 1, "App"))
    }

    @Test
    fun `motivo em portugues`() {
        assertEquals("sem internet ou sinal fraco", RegrasAtualizacao.motivo(UnknownHostException("Unable to resolve host")))
        assertEquals("a conexão caiu ou falta espaço no celular", RegrasAtualizacao.motivo(java.io.IOException("ENOSPC")))
        assertEquals("o download veio incompleto", RegrasAtualizacao.motivo(IllegalStateException("o download veio incompleto")))
    }

    @Test
    fun `procura - sem Release nao e falha, GitHub fora do ar e`() {
        assertEquals(null, RegrasAtualizacao.falhaDaProcura(RespostaHttp(404)))
        assertEquals("o GitHub respondeu 503", RegrasAtualizacao.falhaDaProcura(RespostaHttp(503)))
        assertEquals("sem internet ou sinal fraco", RegrasAtualizacao.falhaDaProcura(UnknownHostException("Unable to resolve host")))
    }
}
