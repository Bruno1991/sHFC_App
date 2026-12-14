package br.saile.kit

import java.io.IOException
import java.net.SocketException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.zip.ZipException
import javax.net.ssl.SSLException

/** O GitHub respondeu, mas não com o arquivo. */
class RespostaHttp(val codigo: Int) : IllegalStateException("o GitHub respondeu $codigo")

/** Regras do atualizador sem nada do Android (testadas em src/test): o que o [Updater] aceita baixar e instalar. */
object RegrasAtualizacao {
    /** Só arquivo do tipo esperado, das Releases do próprio repositório (outro site ou outro repositório: recusa). */
    fun enderecoValido(url: String, prefixo: String, ext: String): Boolean =
        url.startsWith(prefixo) && url.endsWith(ext) && !url.removePrefix(prefixo).contains("..")

    /**
     * Antes de abrir o instalador: o APK baixado tem de ser deste app e de versão mais nova. Devolve o motivo da
     * recusa (em português) ou null quando pode instalar.
     */
    fun recusaApk(pacoteBaixado: String?, versaoBaixada: Long, pacoteInstalado: String, versaoInstalada: Long, rotulo: String): String? = when {
        pacoteBaixado == null -> "o arquivo baixado não é um APK válido"
        pacoteBaixado != pacoteInstalado -> "o arquivo baixado não é do app $rotulo"
        versaoBaixada <= versaoInstalada -> "a versão baixada não é mais nova que a instalada"
        else -> null
    }

    /** A busca num repositório falhou? Sem Release (ou Release antiga, sem publicacao.json) é 404: não há nada novo, e só. */
    fun falhaDaProcura(e: Exception): String? = if (e is RespostaHttp && e.codigo == 404) null else motivo(e)

    /** Motivo em português: as exceções de rede do Java vêm em inglês ("Unable to resolve host..."). */
    fun motivo(e: Exception): String = when (e) {
        is IllegalStateException -> e.message ?: "erro desconhecido" // os error(...) daqui, já em português
        is UnknownHostException, is SocketException, is SocketTimeoutException, is SSLException -> "sem internet ou sinal fraco"
        is ZipException -> "o arquivo baixado está corrompido"
        is IOException -> "a conexão caiu ou falta espaço no celular"
        else -> "arquivo inválido (${e.javaClass.simpleName})"
    }
}
