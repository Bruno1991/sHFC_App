package br.saile.kit

import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.util.Base64
import android.util.Log
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.OutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.DigestOutputStream
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap
import kotlin.concurrent.thread

/**
 * Lê a última Release de cada repositório (o deste app e, no hub, o de cada app da lista) e baixa o que a pessoa pedir: o
 * pacote de um módulo (trocado na hora, sem instalador) ou a casca, isto é, este APK (pelo instalador do Android). O andamento vai para a página aberta por [ouvinte] (ATUALIZACAO_EVENT).
 * Um só por processo ([Ferramentas]): fechar e reabrir o app no meio de um download não perde nem repete nada.
 */
class Updater(private val app: Context, private val modulos: Modulos, private val daLista: List<AppDoHub>) {

    /** A tela aberta agora (chamado na thread principal). */
    @Volatile var ouvinte: ((JSONObject) -> Unit)? = null

    private val principal = Handler(Looper.getMainLooper())
    private fun emit(detalhe: JSONObject) {
        principal.post { ouvinte?.invoke(detalhe) }
    }

    private val ocupados: MutableSet<String> = ConcurrentHashMap.newKeySet()

    /** APK baixado e conferido, esperando a permissão "Instalar apps desconhecidos" (Android 8+). */
    @Volatile private var pendente: File? = null

    private val pasta = File(app.noBackupFilesDir, "publicacoes")

    /** As da última consulta, por app (conferidas de novo ao ler): a novidade aparece mesmo sem sinal. */
    private val publicacoes = ConcurrentHashMap<String, Publicacao>()

    init {
        ler(BuildConfig.ID, BuildConfig.REPO)
        for (a in apps()) ler(a.id, a.repo)
    }

    private fun ler(id: String, repo: String) {
        runCatching { publicacoes[id] = abrir(id, repo, File(pasta, "$id.json").readText()) }
    }

    /** A lista que veio no APK e a da última Release do hub: um app novo aparece sem trocar o APK. */
    private fun apps(): List<AppDoHub> =
        if (BuildConfig.ID != CASCA) emptyList() else (publicacoes[CASCA]?.apps.orEmpty() + daLista).distinctBy { it.id }

    private val catalogo: Catalogo
        get() = Catalogo(publicacoes[BuildConfig.ID]?.apk, apps().mapNotNull { publicacoes[it.id]?.modulo })

    private fun abrir(id: String, repo: String, texto: String) =
        Publicacao.abrir(texto, decode(BuildConfig.CATALOGO_CHAVE), id, "${BuildConfig.SITE}$repo/releases/download/") { decode(it) }

    fun estado(): String = modulos.json(catalogo)

    fun procurar() {
        if (!ocupados.add(PROCURA)) return
        emSegundoPlano(PROCURA, { JSONObject().put("tipo", "procura") }, "Não foi possível procurar atualização") {
            // O hub primeiro: a publicação dele traz a lista. Os apps, todos ao mesmo tempo.
            val falhas = ConcurrentHashMap<String, String>()
            consultar(BuildConfig.ID, BuildConfig.REPO)?.let { falhas[BuildConfig.ID] = it }
            apps().map { a -> thread { consultar(a.id, a.repo)?.let { falhas[a.id] = it } } }.forEach { it.join() }
            falhas.values.firstOrNull()?.let { error(it) }
        }
    }

    /**
     * Devolve o motivo da falha, ou null. Um repositório que falha não impede de ver os outros (fica valendo o que já se
     * sabia dele), mas a procura avisa: dizer "você já está na versão mais recente" seria mentira.
     */
    private fun consultar(id: String, repo: String): String? {
        val url = "${BuildConfig.SITE}$repo/releases/latest/download/publicacao.json"
        return try {
            val texto = ByteArrayOutputStream().also { baixar(url, MAX_PUBLICACAO, it) }.toString("UTF-8")
            publicacoes[id] = abrir(id, repo, texto)
            pasta.mkdirs()
            File(pasta, "$id.json").writeText(texto)
            null
        } catch (e: Exception) {
            Log.w("Updater", "$repo: ${e.message}")
            RegrasAtualizacao.falhaDaProcura(e)
        }
    }

    /** Começa em segundo plano; devolve "" ou o motivo da recusa. */
    fun atualizar(id: String): String {
        if (id == CASCA || id == BuildConfig.ID) return atualizarCasca()
        val item = catalogo.modulos.firstOrNull { it.ficha.id == id } ?: return "Não há versão nova desta ferramenta."
        if (modulos.exigeCasca(item)) return "Atualize antes o ${BuildConfig.ROTULO}."
        if (!ocupados.add(id)) return ""
        emSegundoPlano(id, { JSONObject().put("tipo", "modulo").put("id", id) }, "Não foi possível atualizar") {
            // Já instalada (por outra tela, com esta página ainda na versão anterior): é só recarregar.
            val oferta = modulos.oferta(item) ?: return@emSegundoPlano
            val zip = File(File(app.cacheDir, "modulos").apply { mkdirs() }, "$id.zip")
            try {
                baixarConferido(oferta, zip)
                zip.inputStream().use { modulos.instalar(id, oferta.versao, it) }
            } finally {
                zip.delete()
            }
        }
        return ""
    }

    private fun emSegundoPlano(id: String, evento: () -> JSONObject, falha: String, bloco: () -> Unit) {
        thread(name = "ferramentas-$id") {
            val r = try {
                bloco()
                evento().put("ok", true)
            } catch (e: Exception) {
                evento().put("ok", false).put("erro", "$falha: ${RegrasAtualizacao.motivo(e)}.")
            } finally {
                ocupados.remove(id)
            }
            emit(r)
        }
    }

    // --- Casca (APK) ------------------------------------------------------------------------------------------------

    private fun emitCasca(status: String, erro: String? = null) = emit(JSONObject().put("tipo", CASCA).put("status", status).put("erro", erro))

    private fun atualizarCasca(): String {
        val pacote = catalogo.casca ?: return "Não há versão nova."
        if (!ocupados.add(CASCA)) return ""
        thread(name = "ferramentas-casca") {
            try {
                val dir = File(app.cacheDir, "update").apply { mkdirs() }
                val apk = File(dir, "${BuildConfig.APK}-${pacote.versao}.apk")
                // Cancelou o instalador ou foi liberar a permissão: o já baixado e conferido é reaproveitado.
                if (!(apk.isFile && apk.length() == pacote.tamanho)) {
                    dir.listFiles()?.forEach { it.delete() } // só o APK mais recente fica no aparelho
                    val parte = File(dir, "${apk.name}.part") // download interrompido nunca vira "APK baixado"
                    baixarConferido(pacote, parte)
                    if (!parte.renameTo(apk)) error("falha ao gravar o arquivo")
                }
                runCatching { conferirApk(apk) }.onFailure { apk.delete() }.getOrThrow()
                pendente = apk
                principal.post { instalarCasca() }
            } catch (e: Exception) {
                emitCasca("error", "Não foi possível baixar a atualização: ${RegrasAtualizacao.motivo(e)}.")
            } finally {
                ocupados.remove(CASCA)
            }
        }
        return ""
    }

    /** Recusa antes de abrir o instalador: outro app, arquivo corrompido ou versão que não é mais nova. */
    private fun conferirApk(apk: File) {
        val pm = app.packageManager
        val baixado = pm.getPackageArchiveInfo(apk.path, 0)
        val instalado = pm.getPackageInfo(app.packageName, 0)
        RegrasAtualizacao.recusaApk(baixado?.packageName, baixado?.let(::versionCode) ?: 0, app.packageName, versionCode(instalado), BuildConfig.ROTULO)?.let { error(it) }
    }

    /** Volta das configurações (MainActivity.onResume): com a permissão dada, segue para o instalador. */
    fun resume() {
        if (pendente != null && podeInstalar()) instalarCasca()
    }

    private fun podeInstalar(): Boolean = Build.VERSION.SDK_INT < Build.VERSION_CODES.O || app.packageManager.canRequestPackageInstalls()

    private fun instalarCasca() {
        val apk = pendente ?: return
        if (!podeInstalar()) {
            // Android 8+: o usuário libera uma vez "Instalar apps desconhecidos" para este app.
            emitCasca("permission")
            val settings = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${app.packageName}"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            runCatching { app.startActivity(settings) }
                .onFailure { emitCasca("error", "Libere \"Instalar apps desconhecidos\" para ${BuildConfig.ROTULO} nas configurações do Android.") }
            return
        }
        pendente = null
        val intent = Intent(Intent.ACTION_VIEW)
            .setDataAndType(app.shareableUri(apk), "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { app.startActivity(intent) }
            .onSuccess { emitCasca("installing") }
            .onFailure { emitCasca("error", "Não foi possível abrir o instalador do Android.") }
    }

    // --- Rede -------------------------------------------------------------------------------------------------------

    private fun baixarConferido(p: Pacote, destino: File) {
        val sha = MessageDigest.getInstance("SHA-256")
        DigestOutputStream(destino.outputStream(), sha).use { baixar(p.url, p.tamanho, it) }
        val ok = destino.length() == p.tamanho && Publicacao.hex(sha.digest()) == p.sha256
        if (!ok) {
            destino.delete()
            error("o download veio incompleto ou alterado")
        }
    }

    private fun baixar(url: String, maximo: Long, saida: OutputStream) {
        // github.com responde com redirecionamento para o armazenamento do GitHub (também https).
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 15_000
            readTimeout = 30_000
            useCaches = false
        }
        try {
            if (conn.responseCode != HttpURLConnection.HTTP_OK) throw RespostaHttp(conn.responseCode)
            // Sinal que pinga poucos bytes nunca estoura o readTimeout: o download inteiro também tem prazo.
            val prazo = SystemClock.elapsedRealtime() + DOWNLOAD_MAX_MS
            var total = 0L
            conn.inputStream.use { input ->
                val buffer = ByteArray(64 * 1024)
                while (true) {
                    val n = input.read(buffer)
                    if (n < 0) break
                    total += n
                    if (total > maximo) error("o arquivo é maior que o esperado")
                    saida.write(buffer, 0, n)
                    if (SystemClock.elapsedRealtime() > prazo) error("sinal fraco demais, o download não terminou")
                }
            }
        } finally {
            conn.disconnect()
        }
    }

    private companion object {
        const val DOWNLOAD_MAX_MS = 5 * 60_000L
        const val MAX_PUBLICACAO = 256L * 1024
        const val PROCURA = "procura"

        fun decode(t: String): ByteArray = Base64.decode(t, Base64.DEFAULT)

        @Suppress("DEPRECATION")
        fun versionCode(info: PackageInfo): Long =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()
    }
}
