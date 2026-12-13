package br.saile.kit

import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.InputStream
import java.util.zip.ZipInputStream

/** Um módulo que veio dentro do APK (assets/www/m/<id>). */
data class Embutido(val ficha: Ficha, val versao: Versao)

/**
 * As versões dos módulos no aparelho, sem nada do Android (testado em src/test). Cada módulo tem a própria pasta
 * (`<raiz>/<id>/<versão>/`) e o próprio estado: instalar, confirmar ou desfazer um nunca toca nos outros.
 *
 * Vale a maior entre a embutida no APK e a baixada. Versão baixada só é definitiva quando a página avisa que abriu
 * ([pronto]); aberta [MAX_TENTATIVAS] vezes sem o aviso, o app volta sozinho à anterior e não a oferece de novo.
 */
class Modulos(private val raiz: File, private val embutidos: Map<String, Embutido>, private val casca: Versao, private val app: String = CASCA, private val rotulo: String = "") {

    private data class Estado(
        val ativa: Versao? = null,
        val anterior: Versao? = null,
        val confirmada: Boolean = false,
        val tentativas: Int = 0,
        val recusada: Versao? = null,
    )

    private val arquivoEstado = File(raiz, "estado.json")
    private val estados = lerEstados()

    /** A versão com que a página aberta de cada módulo começou: ela continua recebendo os arquivos dessa versão. */
    private val emUso = HashMap<String, Versao>()

    init {
        // APK novo com versão igual ou maior embutida: a baixada não serve mais. Download interrompido também sai.
        for ((id, e) in estados.toMap()) {
            val embutida = embutidos[id]?.versao
            val sumiu = e.ativa != null && !valida(id, e.ativa)
            if (sumiu || (embutida != null && e.ativa != null && embutida >= e.ativa)) estados[id] = Estado(recusada = e.recusada)
            limpar(id)
        }
        gravar()
    }

    /** A versão que vale agora; null = não instalado. */
    @Synchronized
    fun versao(id: String): Versao? = estados[id]?.ativa ?: embutidos[id]?.versao

    private fun pasta(id: String, v: Versao) = File(File(raiz, id), v.toString())
    private fun valida(id: String, v: Versao) = File(pasta(id, v), "index.html").isFile

    /** A página do módulo vai abrir: conta a tentativa de uma versão ainda não confirmada e desfaz a que não abre. */
    @Synchronized
    fun abrir(id: String) {
        val e = estados[id]
        if (e?.ativa != null && !e.confirmada) {
            if (e.tentativas >= MAX_TENTATIVAS) {
                val anterior = e.anterior?.takeIf { valida(id, it) && it > (embutidos[id]?.versao ?: MINIMA) }
                estados[id] = Estado(ativa = anterior, confirmada = true, recusada = e.ativa)
            } else {
                estados[id] = e.copy(tentativas = e.tentativas + 1)
            }
            gravar()
        }
        versao(id)?.let { emUso[id] = it } ?: emUso.remove(id)
        limpar(id)
    }

    /** A página abriu bem (kit/web/iniciar.ts). */
    @Synchronized
    fun pronto(id: String, versao: String) {
        val e = estados[id] ?: return
        if (e.confirmada || e.ativa == null || e.ativa != Versao.ler(versao)) return
        estados[id] = e.copy(confirmada = true, tentativas = 0)
        gravar()
    }

    /** Arquivo da versão em uso; null = está embutido no APK (ou não existe). */
    @Synchronized
    fun arquivo(id: String, caminho: String): File? {
        val v = emUso[id] ?: versao(id) ?: return null
        val pasta = pasta(id, v)
        val f = File(pasta, caminho)
        return f.takeIf { it.canonicalPath.startsWith(pasta.canonicalPath + File.separator) && it.isFile }
    }

    /** Instala o pacote (já conferido pelo SHA-256 da publicação) ao lado da versão atual e passa a valer. */
    @Synchronized
    fun instalar(id: String, versao: Versao, zip: InputStream) {
        check(Ficha.idValido(id)) { "módulo desconhecido" }
        val atual = versao(id)
        check(atual == null || versao > atual) { "a versão baixada não é mais nova que a instalada" }
        val tmp = File(File(raiz, id), TMP)
        tmp.deleteRecursively()
        try {
            extrair(zip, tmp)
            val info = File(tmp, "modulo.json").takeIf { it.isFile }?.let { JSONObject(it.readText()) }
            check(info?.optString("id") == id && Versao.ler(info.optString("versao")) == versao && File(tmp, "index.html").isFile) { "o pacote não é o esperado" }
            val destino = pasta(id, versao)
            destino.deleteRecursively()
            check(tmp.renameTo(destino)) { "falha ao gravar o módulo" }
        } finally {
            tmp.deleteRecursively()
        }
        val e = estados[id] ?: Estado()
        // Volta-se sempre para uma versão que já funcionou: a atual, se confirmada; senão, a anterior a ela.
        estados[id] = Estado(ativa = versao, anterior = if (e.confirmada) e.ativa else e.anterior)
        gravar()
        limpar(id)
    }

    private fun extrair(zip: InputStream, destino: File) {
        destino.mkdirs()
        val base = destino.canonicalPath + File.separator
        var total = 0L
        var arquivos = 0
        ZipInputStream(zip).use { entrada ->
            while (true) {
                val item = entrada.nextEntry ?: break
                if (item.isDirectory) continue
                val f = File(destino, item.name)
                check(f.canonicalPath.startsWith(base)) { "o pacote tem um caminho inválido" }
                check(++arquivos <= MAX_ARQUIVOS) { "o pacote tem arquivos demais" }
                f.parentFile!!.mkdirs()
                f.outputStream().use { saida ->
                    val buffer = ByteArray(64 * 1024)
                    while (true) {
                        val n = entrada.read(buffer)
                        if (n < 0) break
                        total += n
                        check(total <= MAX_BYTES) { "o pacote é grande demais" }
                        saida.write(buffer, 0, n)
                    }
                }
            }
        }
    }

    /** Ficam a versão que vale, a anterior (para voltar) e a da página aberta. */
    private fun limpar(id: String) {
        val e = estados[id]
        val ficam = setOfNotNull(e?.ativa, e?.anterior, emUso[id]).map { it.toString() }
        File(raiz, id).listFiles()?.filter { it.name !in ficam }?.forEach { it.deleteRecursively() }
    }

    /** O que o catálogo oferece para este módulo: null = nada de novo (ou a versão que já falhou aqui). */
    @Synchronized
    fun oferta(item: ItemModulo): Pacote? {
        val atual = versao(item.ficha.id)
        val v = item.pacote.versao
        val nova = (atual == null || v > atual) && v != estados[item.ficha.id]?.recusada
        return item.pacote.takeIf { nova && item.cascaMin <= casca }
    }

    /** Há versão nova, mas ela usa o que só uma casca mais nova tem. */
    @Synchronized
    fun exigeCasca(item: ItemModulo): Boolean = item.cascaMin > casca && (versao(item.ficha.id)?.let { item.pacote.versao > it } ?: true)

    /** `Estado` de kit/web/update.ts. Com `casca.id` diferente de "casca", a página sabe que está no APK separado. */
    @Synchronized
    fun json(catalogo: Catalogo): String {
        val doCatalogo = catalogo.modulos.associateBy { it.ficha.id }
        val ids = embutidos.keys + estados.filterValues { it.ativa != null }.keys + doCatalogo.keys
        val fichas = ids.mapNotNull { id -> baixada(id) ?: embutidos[id]?.ficha ?: doCatalogo[id]?.ficha }
        val lista = fichas.sortedWith(compareBy(Ficha::ordem, Ficha::nome)).map { f ->
            val item = doCatalogo[f.id]
            JSONObject()
                .put("id", f.id).put("nome", f.nome).put("descricao", f.descricao).put("dono", f.dono)
                .put("versao", versao(f.id)?.toString() ?: JSONObject.NULL)
                .put("nova", item?.let(::oferta)?.let(::nova) ?: JSONObject.NULL)
                .put("exigeCasca", item != null && exigeCasca(item))
        }
        val novaCasca = catalogo.casca?.takeIf { it.versao > casca }
        return JSONObject()
            .put(CASCA, JSONObject().put("id", app).put("nome", rotulo).put("versao", casca.toString()).put("nova", novaCasca?.let(::nova) ?: JSONObject.NULL))
            .put("modulos", JSONArray(lista))
            .toString()
    }

    private fun nova(p: Pacote) = JSONObject().put("versao", p.versao.toString()).put("tamanho", p.tamanho)

    private fun baixada(id: String): Ficha? {
        val v = estados[id]?.ativa ?: return null
        return runCatching { Ficha.ler(JSONObject(File(pasta(id, v), "modulo.json").readText())) }.getOrNull()
    }

    private fun lerEstados(): MutableMap<String, Estado> {
        val o = runCatching { JSONObject(arquivoEstado.readText()) }.getOrNull() ?: return HashMap()
        return o.keys().asSequence().filter(Ficha::idValido).associateWithTo(HashMap()) { id ->
            val e = o.optJSONObject(id) ?: JSONObject()
            Estado(Versao.ler(e.optString("ativa")), Versao.ler(e.optString("anterior")), e.optBoolean("confirmada"), e.optInt("tentativas"), Versao.ler(e.optString("recusada")))
        }
    }

    /** Arquivo novo e troca de nome: o app morto no meio da gravação não deixa um estado pela metade. */
    private fun gravar() {
        val o = JSONObject()
        for ((id, e) in estados) {
            o.put(id, JSONObject().put("ativa", e.ativa?.toString()).put("anterior", e.anterior?.toString()).put("confirmada", e.confirmada).put("tentativas", e.tentativas).put("recusada", e.recusada?.toString()))
        }
        raiz.mkdirs()
        val novo = File(raiz, "estado.json.novo")
        novo.writeText(o.toString())
        if (!novo.renameTo(arquivoEstado)) {
            arquivoEstado.delete() // só o Windows (testes) recusa renomear por cima
            novo.renameTo(arquivoEstado)
        }
    }

    private companion object {
        const val MAX_TENTATIVAS = 2
        const val TMP = ".baixando"
        const val MAX_ARQUIVOS = 500
        const val MAX_BYTES = 60L * 1024 * 1024
        val MINIMA = Versao(0, 0, 0)
    }
}
