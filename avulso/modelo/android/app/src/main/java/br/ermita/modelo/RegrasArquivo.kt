package br.ermita.modelo

/**
 * Regras dos arquivos que o app salva, abre e compartilha (o PDF), sem nada do Android (testadas em
 * src/test). Quem monta o PDF é o app web (pdf.ts do módulo); a ponte (Ponte) só grava e entrega.
 */
object RegrasArquivo {
    /** Prefixo da resposta de sucesso de saveFile (comum/platform.ts, SAVED_PREFIX). */
    const val SALVO = "salvo:"

    /** Só os tipos que o app gera: extensão → tipo do arquivo. */
    val TIPOS = mapOf("pdf" to "application/pdf")

    /** Extensão do tipo pedido pelo app; outro tipo é recusado (a ponte não salva nem abre qualquer arquivo). */
    fun extOf(mime: String): String =
        TIPOS.entries.firstOrNull { it.value == mime }?.key ?: error("tipo de arquivo não suportado")

    /** Só letras, números, "_", "-" e "." (o nome vem do app, mas nunca vira caminho), terminando em `.ext`. */
    fun safeName(fileName: String, ext: String): String {
        val base = fileName.substringAfterLast('/').replace(Regex("[^A-Za-z0-9_.-]"), "_").trim('.').ifBlank { "arquivo" }
        return if (base.endsWith(".$ext", ignoreCase = true)) base else "$base.$ext"
    }

    /** "nome.pdf" livre; se já existe, "nome (1).pdf", "nome (2).pdf"... (nunca sobrescreve outro arquivo). */
    fun nomeLivre(name: String, existe: (String) -> Boolean): String {
        val ext = name.substringAfterLast('.', "")
        val base = if (ext.isEmpty()) name else name.removeSuffix(".$ext")
        val sufixo = if (ext.isEmpty()) "" else ".$ext"
        return generateSequence(0) { it + 1 }
            .map { n -> if (n == 0) name else "$base ($n)$sufixo" }
            .first { !existe(it) }
    }
}
