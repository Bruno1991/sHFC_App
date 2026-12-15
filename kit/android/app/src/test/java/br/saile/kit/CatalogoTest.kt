package br.saile.kit

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.KeyPairGenerator
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import java.util.Base64

class CatalogoTest {
    private val p = "https://github.com/x/y/releases/download/"
    private val chaves = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }.generateKeyPair()
    private val sha = "a".repeat(64)
    private fun arquivo(url: String) = """{"url":"$url","tamanho":10,"sha256":"$sha"}"""
    private fun publicacao(id: String = "trafo", modulo: String = arquivo("${p}v1.1.0/trafo-1.1.0.zip"), extra: String = "") =
        """{"id":"$id","nome":"N","descricao":"","dono":"D","versao":"1.1.0","cascaMin":"1.0.0","modulo":$modulo,"apk":${arquivo("${p}v1.1.0/App-1.1.0.apk")}$extra}"""

    private fun assinado(dados: String, adulterar: (String) -> String = { it }): String {
        val b = dados.toByteArray()
        val s = Signature.getInstance("SHA256withECDSA").run { initSign(chaves.private); update(b); sign() }
        val e = Base64.getEncoder()
        return """{"dados":"${e.encodeToString(adulterar(dados).toByteArray())}","assinatura":"${e.encodeToString(s)}"}"""
    }

    private fun abrir(texto: String, id: String = "trafo", chave: ByteArray = chaves.public.encoded, agora: Long = 1_000L) =
        Publicacao.abrir(texto, chave, id, p, agora) { Base64.getDecoder().decode(it) }

    @Test
    fun `publicacao vencida nao vale e sem validade continua valendo`() {
        assertEquals(Versao(1, 1, 0), abrir(assinado(publicacao(extra = ",\"validoAte\":2000"))).modulo!!.pacote.versao)
        assertThrows(IllegalStateException::class.java) { abrir(assinado(publicacao(extra = ",\"validoAte\":2000")), agora = 2_001L) }
        assertEquals(Versao(1, 1, 0), abrir(assinado(publicacao()), agora = Long.MAX_VALUE).modulo!!.pacote.versao)
    }

    @Test
    fun `uma Release serve ao hub (modulo) e ao app separado (APK)`() {
        val c = abrir(assinado(publicacao()))
        assertEquals(Versao(1, 1, 0), c.modulo!!.pacote.versao)
        assertEquals("trafo", c.modulo!!.ficha.id)
        assertEquals("${p}v1.1.0/App-1.1.0.apk", c.apk!!.url)
    }

    @Test
    fun `adulterada, assinada por outra chave ou de outro app nao vale`() {
        assertThrows(IllegalStateException::class.java) { abrir(assinado(publicacao()) { it.replace("1.1.0", "9.9.9") }) }
        val outra = KeyPairGenerator.getInstance("EC").apply { initialize(256) }.generateKeyPair().public.encoded
        assertThrows(IllegalStateException::class.java) { abrir(assinado(publicacao()), chave = outra) }
        assertThrows(IllegalStateException::class.java) { abrir(assinado(publicacao()), id = "producao") }
    }

    @Test
    fun `arquivo de outro repositorio nao e oferecido`() {
        val c = abrir(assinado(publicacao(modulo = arquivo("https://github.com/x/outro/releases/download/v1/a.zip"))))
        assertNull(c.modulo)
        assertEquals(Versao(1, 1, 0), c.apk!!.versao)
    }

    @Test
    fun `lista do hub ignora o que nao entende`() {
        val apps = ""","apps":[{"id":"../x","repo":"a/b"},{"id":"casca","repo":"a/b"},{"id":"a","repo":"../b"},{"id":"b","repo":"https://mau.com/a"},3,{"id":"bom","repo":"Dono/App_Bom"}]"""
        val c = abrir(assinado(publicacao(id = "casca", extra = apps)), id = "casca")
        assertEquals(listOf(AppDoHub("bom", "Dono/App_Bom")), c.apps)
        assertNull(c.modulo)
    }

    @Test
    fun `versoes comparam por numero`() {
        assertTrue(Versao.ler("1.10.0")!! > Versao.ler("1.9.9")!!)
        assertNull(Versao.ler("1.0"))
        assertNull(Versao.ler("1.0.0-beta"))
    }
}
