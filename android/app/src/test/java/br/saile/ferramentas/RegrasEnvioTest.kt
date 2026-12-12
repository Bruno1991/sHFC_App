package br.saile.ferramentas

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RegrasEnvioTest {
    @Test
    fun `so abre o link oficial de conversa do WhatsApp`() {
        assertTrue(RegrasEnvio.urlWhatsAppValida("https://wa.me/?text=%2AACIONAMENTO%2A"))
        assertTrue(RegrasEnvio.urlWhatsAppValida("https://wa.me/5569999999999?text=oi"))
        assertFalse(RegrasEnvio.urlWhatsAppValida("http://wa.me/?text=oi"))
        assertFalse(RegrasEnvio.urlWhatsAppValida("https://wa.me.exemplo.com/?text=oi"))
        assertFalse(RegrasEnvio.urlWhatsAppValida("https://exemplo.com/?u=https://wa.me/"))
        assertFalse(RegrasEnvio.urlWhatsAppValida("intent://wa.me/#Intent;end"))
        assertFalse(RegrasEnvio.urlWhatsAppValida("https://wa.me/?text=com espaço"))
    }

    @Test
    fun `fotos vao direto so quando ha um WhatsApp instalado`() {
        assertEquals("com.whatsapp", RegrasEnvio.pacoteWhatsApp(setOf("com.whatsapp")))
        assertEquals("com.whatsapp.w4b", RegrasEnvio.pacoteWhatsApp(setOf("com.whatsapp.w4b", "com.outro")))
        assertNull(RegrasEnvio.pacoteWhatsApp(setOf("com.whatsapp", "com.whatsapp.w4b"))) // os dois: o usuário escolhe
        assertNull(RegrasEnvio.pacoteWhatsApp(emptySet())) // nenhum: lista de apps do Android
    }

    @Test
    fun `quantidade de fotos por envio`() {
        assertNull(RegrasEnvio.recusaQuantidade(1))
        assertNull(RegrasEnvio.recusaQuantidade(RegrasEnvio.MAX_FOTOS))
        assertEquals("nenhuma foto para enviar", RegrasEnvio.recusaQuantidade(0))
        assertEquals("no máximo 30 fotos por envio", RegrasEnvio.recusaQuantidade(31))
    }

    @Test
    fun `nomes das fotos na ordem anexada`() {
        assertEquals("foto-1.jpg", RegrasEnvio.nomeFoto(0))
        assertEquals("foto-12.jpg", RegrasEnvio.nomeFoto(11))
    }
}
