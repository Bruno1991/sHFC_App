package br.saile.ferramentas

import org.json.JSONObject
import java.security.KeyFactory
import java.security.MessageDigest
import java.security.Signature
import java.security.spec.X509EncodedKeySpec

/** "1.2.10" comparável número a número (texto fora do padrão: não existe como versão). */
data class Versao(val maior: Int, val menor: Int, val patch: Int) : Comparable<Versao> {
    override fun compareTo(other: Versao) = compareValuesBy(this, other, Versao::maior, Versao::menor, Versao::patch)
    override fun toString() = "$maior.$menor.$patch"

    companion object {
        private val PADRAO = Regex("(\\d{1,4})\\.(\\d{1,4})\\.(\\d{1,4})")

        fun ler(texto: String?): Versao? =
            texto?.let(PADRAO::matchEntire)?.destructured?.let { (a, b, c) -> Versao(a.toInt(), b.toInt(), c.toInt()) }
    }
}

/** O que a tela inicial mostra de um módulo. */
data class Ficha(val id: String, val nome: String, val descricao: String, val dono: String, val ordem: Int) {
    companion object {
        /** O id vira pasta e endereço: só letras minúsculas, números, "-" e "_"; "casca" é o próprio APK. */
        private val ID = Regex("[a-z][a-z0-9_-]{0,30}")
        fun idValido(id: String) = ID.matches(id) && id != CASCA

        fun ler(o: JSONObject): Ficha? {
            val id = o.optString("id")
            if (!idValido(id)) return null
            return Ficha(id, o.optString("nome", id), o.optString("descricao"), o.optString("dono"), o.optInt("ordem", 99))
        }
    }
}

const val CASCA = "casca"

/** Uma versão publicada: o pacote de um módulo (zip) ou a casca (APK). */
data class Pacote(val versao: Versao, val url: String, val tamanho: Long, val sha256: String)

data class ItemModulo(val ficha: Ficha, val pacote: Pacote, val cascaMin: Versao)

/**
 * O catálogo das versões publicadas (scripts/pacote.mjs): `{"dados": base64(json), "assinatura": base64}`. Só vale com
 * a assinatura da chave do dono; como o tamanho e o SHA-256 de cada pacote estão dentro dele, nenhum arquivo trocado
 * no caminho (ou no GitHub) é aceito. Sem nada do Android aqui (testado em src/test).
 */
data class Catalogo(val casca: Pacote?, val modulos: List<ItemModulo>) {
    companion object {
        val VAZIO = Catalogo(null, emptyList())

        /** Lê e confere; qualquer problema é erro (o catálogo anterior continua valendo). */
        fun abrir(texto: String, chavePublica: ByteArray, prefixo: String, base64: (String) -> ByteArray): Catalogo {
            val envelope = JSONObject(texto)
            val dados = base64(envelope.getString("dados"))
            val chave = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(chavePublica))
            val ok = Signature.getInstance("SHA256withECDSA").run {
                initVerify(chave)
                update(dados)
                verify(base64(envelope.getString("assinatura")))
            }
            check(ok) { "a lista de atualizações não tem a assinatura certa" }
            return ler(JSONObject(String(dados, Charsets.UTF_8)), prefixo)
        }

        /** Item que não se entende é ignorado: um módulo futuro não pode travar a atualização dos outros. */
        private fun ler(o: JSONObject, prefixo: String): Catalogo {
            val lista = o.optJSONArray("modulos")
            val modulos = (0 until (lista?.length() ?: 0)).mapNotNull { i ->
                val m = lista!!.optJSONObject(i) ?: return@mapNotNull null
                val ficha = Ficha.ler(m) ?: return@mapNotNull null
                val pacote = pacote(m, prefixo, ".zip") ?: return@mapNotNull null
                ItemModulo(ficha, pacote, Versao.ler(m.optString("cascaMin")) ?: return@mapNotNull null)
            }
            return Catalogo(o.optJSONObject(CASCA)?.let { pacote(it, prefixo, ".apk") }, modulos)
        }

        private fun pacote(o: JSONObject, prefixo: String, ext: String): Pacote? {
            val versao = Versao.ler(o.optString("versao")) ?: return null
            val url = o.optString("url")
            val sha = o.optString("sha256")
            val tamanho = o.optLong("tamanho")
            if (!RegrasAtualizacao.enderecoValido(url, prefixo, ext) || tamanho <= 0 || !SHA.matches(sha)) return null
            return Pacote(versao, url, tamanho, sha)
        }

        private val SHA = Regex("[0-9a-f]{64}")

        fun sha256(bytes: ByteArray): String = hex(MessageDigest.getInstance("SHA-256").digest(bytes))
        fun hex(bytes: ByteArray): String = bytes.joinToString("") { "%02x".format(it) }
    }
}
