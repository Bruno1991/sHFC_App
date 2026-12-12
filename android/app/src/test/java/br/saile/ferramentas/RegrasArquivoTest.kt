package br.saile.ferramentas

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class RegrasArquivoTest {
    @Test
    fun `nome do arquivo so com letras numeros e terminando em pdf`() {
        assertEquals("Acionamento_de_Manutencao_11-12-2026.pdf", RegrasArquivo.safeName("Acionamento_de_Manutencao_11-12-2026.pdf", "pdf"))
        assertEquals("Acionamento_de_Manuten__o.pdf", RegrasArquivo.safeName("Acionamento de Manutenção", "pdf"))
        assertEquals("x.pdf", RegrasArquivo.safeName("../../pasta/x.pdf", "pdf")) // barra nunca vira caminho
        assertEquals("ARQ.PDF", RegrasArquivo.safeName("ARQ.PDF", "pdf"))
        assertEquals("arquivo.pdf", RegrasArquivo.safeName("...", "pdf"))
        assertEquals("arquivo.pdf", RegrasArquivo.safeName("", "pdf"))
        val nome = RegrasArquivo.safeName("a/b c:ç*?.pdf", "pdf")
        assertTrue(nome.matches(Regex("[A-Za-z0-9_.-]+\\.pdf")))
    }

    @Test
    fun `so aceita PDF`() {
        assertEquals("pdf", RegrasArquivo.extOf("application/pdf"))
        assertThrows(IllegalStateException::class.java) { RegrasArquivo.extOf("text/html") }
        assertThrows(IllegalStateException::class.java) { RegrasArquivo.extOf("application/vnd.android.package-archive") }
    }

    @Test
    fun `nome repetido ganha (1), (2)`() {
        val existentes = mutableSetOf<String>()
        assertEquals("a.pdf", RegrasArquivo.nomeLivre("a.pdf", existentes::contains))
        existentes += "a.pdf"
        assertEquals("a (1).pdf", RegrasArquivo.nomeLivre("a.pdf", existentes::contains))
        existentes += "a (1).pdf"
        assertEquals("a (2).pdf", RegrasArquivo.nomeLivre("a.pdf", existentes::contains))
        assertEquals("sem", RegrasArquivo.nomeLivre("sem", setOf<String>()::contains))
        assertEquals("sem (1)", RegrasArquivo.nomeLivre("sem", setOf("sem")::contains))
    }
}
