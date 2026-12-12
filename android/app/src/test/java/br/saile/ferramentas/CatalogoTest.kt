package br.saile.ferramentas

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
    private fun item(id: String, extra: String = "", url: String = "${p}$id-v1.1.0/$id.zip") =
        """{"id":"$id","nome":"N","descricao":"","dono":"D","versao":"1.1.0","url":"$url","tamanho":10,"sha256":"$sha","cascaMin":"1.0.0"$extra}"""

    private fun assinado(dados: String, adulterar: (String) -> String = { it }): String {
        val b = dados.toByteArray()
        val s = Signature.getInstance("SHA256withECDSA").run { initSign(chaves.private); update(b); sign() }
        val e = Base64.getEncoder()
        return """{"dados":"${e.encodeToString(adulterar(dados).toByteArray())}","assinatura":"${e.encodeToString(s)}"}"""
    }

    private fun abrir(texto: String, chave: ByteArray = chaves.public.encoded) = Catalogo.abrir(texto, chave, p) { Base64.getDecoder().decode(it) }

    @Test
    fun `assinatura certa vale`() {
        val c = abrir(assinado("""{"casca":{"versao":"1.0.1","url":"${p}casca-v1.0.1/a.apk","tamanho":9,"sha256":"$sha"},"modulos":[${item("trafo")}]}"""))
        assertEquals(Versao(1, 0, 1), c.casca!!.versao)
        assertEquals("trafo", c.modulos.single().ficha.id)
    }

    @Test
    fun `adulterado ou assinado por outra chave nao vale`() {
        val dados = """{"modulos":[${item("trafo")}]}"""
        assertThrows(IllegalStateException::class.java) { abrir(assinado(dados) { it.replace("1.1.0", "9.9.9") }) }
        val outra = KeyPairGenerator.getInstance("EC").apply { initialize(256) }.generateKeyPair().public.encoded
        assertThrows(IllegalStateException::class.java) { abrir(assinado(dados), outra) }
    }

    @Test
    fun `item que nao se entende e ignorado sem travar os outros`() {
        val ruins = listOf(item("../x"), item("casca"), item("a", url = "https://mau.com/a.zip"), item("b").replace("1.1.0\",\"url", "nova\",\"url"), "3")
        val c = abrir(assinado("""{"modulos":[${ruins.joinToString(",")},${item("bom")}]}"""))
        assertEquals(listOf("bom"), c.modulos.map { it.ficha.id })
        assertNull(c.casca)
    }

    @Test
    fun `versoes comparam por numero`() {
        assertTrue(Versao.ler("1.10.0")!! > Versao.ler("1.9.9")!!)
        assertNull(Versao.ler("1.0"))
        assertNull(Versao.ler("1.0.0-beta"))
    }
}
