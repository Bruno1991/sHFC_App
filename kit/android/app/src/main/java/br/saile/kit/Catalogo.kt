package br.saile.kit

import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyFactory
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
        /** O id vira pasta e endereço: só letras minúsculas, números, "-" e "_"; "casca" é o próprio hub. */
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

/** Um arquivo publicado: o pacote de um módulo (zip) ou um APK. */
data class Pacote(val versao: Versao, val url: String, val tamanho: Long, val sha256: String)

data class ItemModulo(val ficha: Ficha, val pacote: Pacote, val cascaMin: Versao)

/** O que há de novo, somando as publicações conhecidas: o APK deste app e os módulos dos apps do hub. */
data class Catalogo(val casca: Pacote?, val modulos: List<ItemModulo>) {
    companion object {
        val VAZIO = Catalogo(null, emptyList())
    }
}

/** Um app da lista do hub (apps.json): o código e as Releases dele ficam no repositório dele. */
data class AppDoHub(val id: String, val repo: String) {
    companion object {
        private val REPO = Regex("[A-Za-z0-9-]+/[A-Za-z0-9._-]+")

        fun ler(id: String, repo: String): AppDoHub? =
            if (Ficha.idValido(id) && REPO.matches(repo) && ".." !in repo) AppDoHub(id, repo) else null

        /** Item que não se entende é ignorado: um app futuro não pode travar os outros. */
        fun lista(a: JSONArray?): List<AppDoHub> =
            (0 until (a?.length() ?: 0)).mapNotNull { i -> a!!.optJSONObject(i)?.let { ler(it.optString("id"), it.optString("repo")) } }
    }
}

/**
 * O publicacao.json que cada Release leva (kit/scripts/publicacao.mjs): `{"dados": base64(json), "assinatura": base64}`.
 * Só vale com a assinatura da chave do dono; como o tamanho e o SHA-256 de cada arquivo estão dentro, nada trocado no
 * caminho (ou no GitHub) é aceito. Sem nada do Android aqui (testado em src/test).
 */
data class Publicacao(val apk: Pacote?, val modulo: ItemModulo?, val apps: List<AppDoHub>) {
    companion object {
        /**
         * Lê e confere a publicação do app [id]; `prefixo`: as Releases do repositório dele. Qualquer problema é erro.
         * `validoAte` (ms, assinado) barra uma publicação velha servida de novo; sem ele (publicações antigas) vale.
         */
        fun abrir(
            texto: String, chavePublica: ByteArray, id: String, prefixo: String,
            agora: Long = System.currentTimeMillis(), base64: (String) -> ByteArray,
        ): Publicacao {
            val envelope = JSONObject(texto)
            val dados = base64(envelope.getString("dados"))
            val chave = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(chavePublica))
            val ok = Signature.getInstance("SHA256withECDSA").run {
                initVerify(chave)
                update(dados)
                verify(base64(envelope.getString("assinatura")))
            }
            check(ok) { "a publicação não tem a assinatura certa" }
            val o = JSONObject(String(dados, Charsets.UTF_8))
            check(o.optString("id") == id) { "a publicação é de outro app" }
            val validoAte = o.optLong("validoAte", 0L)
            check(validoAte <= 0L || agora <= validoAte) { "a publicação venceu" }
            val versao = checkNotNull(Versao.ler(o.optString("versao"))) { "a publicação não tem versão" }
            val ficha = Ficha.ler(o)
            val cascaMin = Versao.ler(o.optString("cascaMin"))
            val zip = o.optJSONObject("modulo")?.let { pacote(it, versao, prefixo, ".zip") }
            return Publicacao(
                apk = o.optJSONObject("apk")?.let { pacote(it, versao, prefixo, ".apk") },
                modulo = if (ficha != null && cascaMin != null && zip != null) ItemModulo(ficha, zip, cascaMin) else null,
                apps = AppDoHub.lista(o.optJSONArray("apps")),
            )
        }

        private fun pacote(o: JSONObject, versao: Versao, prefixo: String, ext: String): Pacote? {
            val url = o.optString("url")
            val sha = o.optString("sha256")
            val tamanho = o.optLong("tamanho")
            if (!RegrasAtualizacao.enderecoValido(url, prefixo, ext) || tamanho <= 0 || !SHA.matches(sha)) return null
            return Pacote(versao, url, tamanho, sha)
        }

        private val SHA = Regex("[0-9a-f]{64}")

        fun hex(bytes: ByteArray): String = bytes.joinToString("") { "%02x".format(it) }
    }
}
