package br.saile.ferramentas

/**
 * Regras do envio ao WhatsApp sem nada do Android (testadas em src/test): que link a ponte aceita abrir, para que
 * app as fotos vão e quantas fotos cabem num envio. Quem monta a mensagem e o link é o app web (src/domain).
 */
object RegrasEnvio {
    /** WhatsApp comum e WhatsApp Business. */
    const val WHATSAPP = "com.whatsapp"
    const val WHATSAPP_BUSINESS = "com.whatsapp.w4b"
    val PACOTES = listOf(WHATSAPP, WHATSAPP_BUSINESS)

    /** Mais que isso o WhatsApp recusa num envio só (e o base64 pela ponte ficaria grande demais). */
    const val MAX_FOTOS = 30

    private const val PREFIXO_WA = "https://wa.me/"

    /** Só o link oficial de conversa do WhatsApp (https://wa.me/...), sem quebra de linha nem espaço. */
    fun urlWhatsAppValida(url: String): Boolean =
        url.startsWith(PREFIXO_WA) && url.none { it.isWhitespace() }

    /**
     * Para qual app as fotos vão direto: o único WhatsApp instalado. Com os dois (comum e Business) ou nenhum,
     * devolve null e o Android mostra a lista de apps para escolher.
     */
    fun pacoteWhatsApp(instalados: Set<String>): String? = PACOTES.filter { it in instalados }.singleOrNull()

    /** Motivo da recusa da quantidade de fotos (em português) ou null quando pode enviar. */
    fun recusaQuantidade(quantidade: Int): String? = when {
        quantidade <= 0 -> "nenhuma foto para enviar"
        quantidade > MAX_FOTOS -> "no máximo $MAX_FOTOS fotos por envio"
        else -> null
    }

    /** Nome do arquivo de cada foto no envio, na ordem em que foram anexadas (foto-1.jpg, foto-2.jpg...). */
    fun nomeFoto(indice: Int): String = "foto-${indice + 1}.jpg"
}
