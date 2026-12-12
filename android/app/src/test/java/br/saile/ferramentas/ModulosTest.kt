package br.saile.ferramentas

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class ModulosTest {
    @get:Rule val tmp = TemporaryFolder()

    private fun v(t: String) = Versao.ler(t)!!
    private fun ficha(id: String) = Ficha(id, id, "", "", 1)
    private val embutidos = listOf("producao", "trafo").associateWith { Embutido(ficha(it), v("1.0.0")) }
    private fun modulos(casca: String = "1.0.0", emb: Map<String, Embutido> = embutidos) = Modulos(tmp.root, emb, v(casca))

    private fun zip(id: String, versao: String, vararg extras: Pair<String, String>): InputStream {
        val saida = ByteArrayOutputStream()
        ZipOutputStream(saida).use { z ->
            for ((nome, texto) in listOf("index.html" to "$id $versao", "modulo.json" to """{"id":"$id","nome":"$id","versao":"$versao"}""") + extras) {
                z.putNextEntry(ZipEntry(nome))
                z.write(texto.toByteArray())
            }
        }
        return saida.toByteArray().inputStream()
    }

    private fun item(id: String, versao: String, cascaMin: String = "1.0.0") = ItemModulo(ficha(id), Pacote(v(versao), "", 1, ""), v(cascaMin))
    private fun Modulos.pagina(id: String) = arquivo(id, "index.html")?.readText()
    private fun Modulos.abreBem(id: String) { abrir(id); pronto(id, versao(id).toString()) }

    @Test
    fun `atualizar um modulo nao muda os outros, e vale depois de reabrir o app`() {
        val m = modulos()
        m.instalar("trafo", v("1.1.0"), zip("trafo", "1.1.0"))
        assertEquals(v("1.1.0"), m.versao("trafo"))
        assertEquals(v("1.0.0"), m.versao("producao"))
        assertNull(m.arquivo("producao", "index.html")) // continua a do APK
        m.abreBem("trafo")
        assertEquals("trafo 1.1.0", modulos().pagina("trafo"))
        assertFalse(File(tmp.root, "producao").exists())
    }

    @Test
    fun `versao que nao abre volta sozinha para a anterior e nao e oferecida de novo`() {
        val m = modulos()
        m.instalar("trafo", v("1.1.0"), zip("trafo", "1.1.0"))
        m.abreBem("trafo")
        m.instalar("trafo", v("1.2.0"), zip("trafo", "1.2.0"))
        repeat(2) { m.abrir("trafo"); assertEquals("trafo 1.2.0", m.pagina("trafo")) }
        val reaberto = modulos()
        reaberto.abrir("trafo")
        assertEquals("trafo 1.1.0", reaberto.pagina("trafo"))
        assertNull(reaberto.oferta(item("trafo", "1.2.0")))
        assertNotNull(reaberto.oferta(item("trafo", "1.2.1")))
        repeat(5) { reaberto.abrir("trafo") }
        assertEquals(v("1.1.0"), reaberto.versao("trafo"))
    }

    @Test
    fun `sem anterior baixada, volta para a embutida no APK`() {
        val m = modulos()
        m.instalar("trafo", v("1.1.0"), zip("trafo", "1.1.0"))
        repeat(3) { m.abrir("trafo") }
        assertEquals(v("1.0.0"), m.versao("trafo"))
        assertNull(m.arquivo("trafo", "index.html"))
    }

    @Test
    fun `atualizado com a pagina aberta, ela continua com os arquivos com que comecou`() {
        val m = modulos()
        m.instalar("trafo", v("1.1.0"), zip("trafo", "1.1.0", "assets/pdf-a.js" to "a"))
        m.abreBem("trafo")
        m.instalar("trafo", v("1.2.0"), zip("trafo", "1.2.0"))
        m.instalar("trafo", v("1.3.0"), zip("trafo", "1.3.0"))
        assertEquals("a", m.arquivo("trafo", "assets/pdf-a.js")!!.readText())
        m.abreBem("trafo")
        assertEquals("trafo 1.3.0", m.pagina("trafo"))
    }

    @Test
    fun `da embutida para a baixada com a pagina aberta tambem nao mistura`() {
        val m = modulos()
        m.abrir("trafo")
        m.instalar("trafo", v("1.1.0"), zip("trafo", "1.1.0"))
        assertNull(m.arquivo("trafo", "assets/pdf-embutido.js")) // sai do APK
        assertNull(m.arquivo("trafo", "index.html"))
    }

    @Test
    fun `modulo novo, que nao veio no APK, pode ser instalado`() {
        val m = modulos()
        val c = Catalogo(null, listOf(item("outra", "1.0.0")))
        assertTrue(lista(m, c).getValue("outra").isNull("versao"))
        m.instalar("outra", v("1.0.0"), zip("outra", "1.0.0"))
        assertEquals("1.0.0", lista(m, Catalogo.VAZIO).getValue("outra").getString("versao"))
    }

    @Test
    fun `estado para a pagina - novidade so de quem tem, e casca antiga nao recebe o que nao entende`() {
        val c = Catalogo(Pacote(v("1.1.0"), "", 5, ""), listOf(item("trafo", "1.1.0"), item("producao", "2.0.0", cascaMin = "1.1.0")))
        val l = lista(modulos(), c)
        assertEquals("1.1.0", l.getValue("trafo").getJSONObject("nova").getString("versao"))
        assertTrue(l.getValue("producao").isNull("nova"))
        assertTrue(l.getValue("producao").getBoolean("exigeCasca"))
        assertNull(modulos().oferta(c.modulos[1])) // nem tocando em Atualizar com a tela antiga
        assertEquals("1.1.0", JSONObject(modulos().json(c)).getJSONObject("casca").getJSONObject("nova").getString("versao"))
    }

    @Test
    fun `APK novo com versao maior embutida aposenta a baixada`() {
        modulos().instalar("trafo", v("1.1.0"), zip("trafo", "1.1.0"))
        val m = modulos(emb = mapOf("trafo" to Embutido(ficha("trafo"), v("1.2.0"))))
        assertEquals(v("1.2.0"), m.versao("trafo"))
        assertEquals(0, File(tmp.root, "trafo").list()!!.size)
    }

    @Test
    fun `pacote ruim nao entra e nao estraga o atual`() {
        val m = modulos()
        m.instalar("trafo", v("1.1.0"), zip("trafo", "1.1.0"))
        assertThrows(IllegalStateException::class.java) { m.instalar("trafo", v("1.2.0"), zip("trafo", "1.2.0", "../../fora.txt" to "x")) }
        assertThrows(IllegalStateException::class.java) { m.instalar("trafo", v("1.2.0"), zip("producao", "1.2.0")) }
        assertThrows(IllegalStateException::class.java) { m.instalar("trafo", v("1.0.5"), zip("trafo", "1.0.5")) }
        assertFalse(File(tmp.root.parentFile, "fora.txt").exists())
        assertEquals("trafo 1.1.0", m.pagina("trafo"))
        assertNull(m.arquivo("trafo", "../../estado.json"))
    }

    private fun lista(m: Modulos, c: Catalogo): Map<String, JSONObject> {
        val a = JSONObject(m.json(c)).getJSONArray("modulos")
        return (0 until a.length()).map { a.getJSONObject(it) }.associateBy { it.getString("id") }
    }
}
