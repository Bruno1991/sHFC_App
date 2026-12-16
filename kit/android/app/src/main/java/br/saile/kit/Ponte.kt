package br.saile.kit

import android.Manifest
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.view.Window
import android.webkit.JavascriptInterface
import android.widget.Toast
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.location.LocationManagerCompat
import androidx.core.view.WindowCompat
import org.json.JSONArray
import java.io.File
import java.io.OutputStream

/** Foto da câmera esperando a página (o processo sobrevive à Activity; ver MainActivity e [Ponte.fotoPendente]). */
object FotoPendente {
    @Volatile var uri: Uri? = null
}

/** content:// do FileProvider (autoridade do AndroidManifest, pastas em res/xml/file_paths.xml) para outro app ler. */
fun Context.shareableUri(file: File): Uri = FileProvider.getUriForFile(this, "$packageName.files", file)

/**
 * Ponte com o JavaScript (kit/web/platform.ts, `window.FerramentasAndroid`). Na WebView não há navigator.share, nova aba nem
 * download de blob: o app manda o link do WhatsApp, as fotos (base64) ou o PDF (base64) e o Android abre o WhatsApp,
 * salva em Downloads, abre no leitor de PDF ou chama o compartilhamento.
 * Os métodos que devolvem String devolvem "" em caso de sucesso ou a mensagem de erro para o app mostrar
 * (saveFile: "salvo:<nome>" no sucesso).
 */
class Ponte(private val activity: Activity, private val updater: Updater, private val modulos: Modulos) {

    /** Abre a conversa do WhatsApp com o texto (link https://wa.me/...; o Android entrega ao WhatsApp instalado). */
    @JavascriptInterface
    fun abrirWhatsApp(url: String): String {
        if (!RegrasEnvio.urlWhatsAppValida(url)) return "Link do WhatsApp inválido."
        return tenta("abrir o WhatsApp", ".") { start(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
    }

    /**
     * Texto puro pela lista de compartilhamento do Android (WhatsApp, SMS...). O link wa.me não serve para texto com emoji:
     * sem o WhatsApp instalado ele cai na página web, que troca cada emoji por "?". Desde o hub 1.0.7.
     */
    @JavascriptInterface
    fun compartilharTexto(texto: String): String = tenta("compartilhar o texto", ".") {
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texto)
        start(Intent.createChooser(send, "Compartilhar"))
    }

    /** Fecha o app (APK separado: "Salvar para continuar depois" na janela de saída). Desde o kit 1.0.11. */
    @JavascriptInterface
    fun sair() {
        activity.runOnUiThread { activity.finish() }
    }

    /**
     * Envia as fotos (array JSON de base64 de JPEG) com o texto: direto para o WhatsApp, se só um estiver instalado,
     * ou pela lista de apps do Android. O WhatsApp abre na escolha do contato ou grupo.
     */
    @JavascriptInterface
    fun enviarFotos(texto: String, fotosJson: String): String = tenta("enviar as fotos", ".") {
        val fotos = runCatching { JSONArray(fotosJson) }.getOrNull() ?: error("lista de fotos inválida")
        RegrasEnvio.recusaQuantidade(fotos.length())?.let { error(it) }
        val dir = File(activity.cacheDir, "envio").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() } // só as fotos do envio atual ficam no aparelho
        val uris = ArrayList<Uri>()
        for (i in 0 until fotos.length()) {
            val bytes = runCatching { Base64.decode(fotos.getString(i), Base64.DEFAULT) }.getOrNull()
            if (bytes == null || bytes.isEmpty()) error("a foto ${i + 1} está corrompida")
            val file = File(dir, RegrasEnvio.nomeFoto(i)).apply { writeBytes(bytes) }
            uris.add(activity.shareableUri(file))
        }
        val send = Intent(Intent.ACTION_SEND_MULTIPLE)
            .setType("image/jpeg")
            .putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
            .putExtra(Intent.EXTRA_TEXT, texto)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        // A permissão de leitura vale para as uris do ClipData (o EXTRA_STREAM sozinho não leva a permissão).
        send.clipData = ClipData.newRawUri(null, uris[0]).apply { for (u in uris.drop(1)) addItem(ClipData.Item(u)) }
        val pacote = RegrasEnvio.pacoteWhatsApp(instalados())
        start(if (pacote != null) send.setPackage(pacote) else Intent.createChooser(send, "Enviar pelo WhatsApp"))
    }

    /**
     * Foto da câmera que chegou com o app reaberto pelo Android (MainActivity): JPEG em base64, ou "" se não houver.
     * Entregue uma vez só (a página guarda no IndexedDB).
     */
    @JavascriptInterface
    fun fotoPendente(): String {
        val uri = FotoPendente.uri ?: return ""
        FotoPendente.uri = null
        val bytes = runCatching { activity.contentResolver.openInputStream(uri)?.use { it.readBytes() } }.getOrNull() ?: return ""
        return Base64.encodeToString(bytes, Base64.NO_WRAP)
    }

    /**
     * Salva o PDF na pasta Downloads do celular. Android 10+ usa o MediaStore (sem permissão); Android 7 a 9 precisa
     * da permissão de armazenamento, pedida no primeiro "Baixar".
     */
    @JavascriptInterface
    fun saveFile(base64: String, fileName: String, mime: String): String {
        var salvo = ""
        val erro = tenta("salvar o arquivo") { salvo = writeToDownloads(base64, fileName, RegrasArquivo.extOf(mime)) }
        // Sucesso: "salvo:<nome>" (o Android pode ter acrescentado " (1)" ao nome); erro: a mensagem.
        return if (erro.isEmpty()) "${RegrasArquivo.SALVO}$salvo" else erro
    }

    /** Grava em Downloads e devolve o nome com que o arquivo ficou lá. */
    private fun writeToDownloads(base64: String, fileName: String, ext: String): String {
        val mime = RegrasArquivo.TIPOS.getValue(ext)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            ContextCompat.checkSelfPermission(activity, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            activity.runOnUiThread {
                ActivityCompat.requestPermissions(activity, arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE), 1)
            }
            error("permita o acesso ao armazenamento e toque em \"Baixar\" de novo (ou use \"Compartilhar\")")
        }
        val name = RegrasArquivo.safeName(fileName, ext)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val resolver = activity.contentResolver
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, mime)
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: error("sem acesso a Downloads")
            try {
                resolver.openOutputStream(uri)?.use { gravar(base64, it) } ?: error("sem acesso a Downloads")
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            } catch (e: Exception) {
                // Sem isso fica um item pendente invisível em Downloads, e o próximo arquivo ganharia " (1)" no nome.
                resolver.delete(uri, null, null)
                throw e
            }
            // Com um arquivo de mesmo nome, o MediaStore salva como "nome (1).pdf": lê o nome que ficou.
            return resolver.query(uri, arrayOf(MediaStore.Downloads.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            } ?: name
        }
        @Suppress("DEPRECATION")
        val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS).apply { mkdirs() }
        val livre = RegrasArquivo.nomeLivre(name) { File(dir, it).exists() }
        val arquivo = File(dir, livre)
        runCatching { arquivo.outputStream().use { gravar(base64, it) } }.onFailure { arquivo.delete() }.getOrThrow()
        return livre
    }

    /** Abre o PDF no leitor do celular. */
    @JavascriptInterface
    fun openFile(base64: String, fileName: String, mime: String): String = tenta("abrir o arquivo") {
        val ext = RegrasArquivo.extOf(mime)
        val uri = cachedFile(base64, RegrasArquivo.safeName(fileName, ext))
        val intent = Intent(Intent.ACTION_VIEW).setDataAndType(uri, RegrasArquivo.TIPOS.getValue(ext)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        try {
            start(intent)
        } catch (e: ActivityNotFoundException) {
            error("nenhum app para abrir este arquivo. Use \"Compartilhar\" ou abra pelo app de arquivos (pasta Downloads)")
        }
    }

    /** Compartilhamento do Android com o PDF (WhatsApp, e-mail, Drive...). */
    @JavascriptInterface
    fun shareFile(base64: String, fileName: String, mime: String): String = tenta("compartilhar o arquivo") {
        val ext = RegrasArquivo.extOf(mime)
        val name = RegrasArquivo.safeName(fileName, ext)
        val send = Intent(Intent.ACTION_SEND).setType(RegrasArquivo.TIPOS.getValue(ext)).putExtra(Intent.EXTRA_STREAM, cachedFile(base64, name)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        start(Intent.createChooser(send, name))
    }

    /** Barras de status e de navegação com a cor e o modo do tema escolhido no app (dono do tema: kit/web/theme.ts). */
    @JavascriptInterface
    fun setSystemBars(color: String, dark: Boolean) {
        val c = runCatching { Color.parseColor(color) }.getOrNull() ?: return
        activity.runOnUiThread {
            val window = activity.window
            window.decorView.setBackgroundColor(c) // Android 15: as barras ficam por cima do fundo da janela
            @Suppress("DEPRECATION")
            window.statusBarColor = c
            @Suppress("DEPRECATION")
            window.navigationBarColor = c
            pintarIconesDasBarras(window, dark)
        }
    }

    /** A localização do celular está ligada (a permissão do app é outra coisa, pedida pela WebView). */
    @JavascriptInterface
    fun isLocationEnabled(): Boolean =
        LocationManagerCompat.isLocationEnabled(activity.getSystemService(Activity.LOCATION_SERVICE) as LocationManager)

    /** Abre a configuração do Android: "location" = localização do celular; "app" = tela deste app (permissões). */
    @JavascriptInterface
    fun openSettings(qual: String) {
        val intent = when (qual) {
            "location" -> Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
            "app" -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", activity.packageName, null))
            else -> return
        }
        activity.runOnUiThread { runCatching { activity.startActivity(intent) } }
    }

    // --- Atualização (kit/web/update.ts); o andamento volta pelo evento "ferramentas-atualizacao" -----------------------

    @JavascriptInterface
    fun estado(): String = updater.estado()

    @JavascriptInterface
    fun procurar() = updater.procurar()

    @JavascriptInterface
    fun atualizar(id: String): String = updater.atualizar(id)

    @JavascriptInterface
    fun pronto(id: String, versao: String) = modulos.pronto(id, versao)

    /** Quais WhatsApps (comum e Business) estão instalados (Android 11+: declarados em <queries> no manifest). */
    private fun instalados(): Set<String> =
        RegrasEnvio.PACOTES.filter { pacote ->
            runCatching { activity.packageManager.getPackageInfo(pacote, 0) }.isSuccess
        }.toSet()

    /** Grava o PDF em cache/pdf e devolve um content:// do FileProvider (res/xml/file_paths.xml). */
    private fun cachedFile(base64: String, name: String): Uri {
        val dir = File(activity.cacheDir, "pdf").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() } // só o PDF da vez fica no aparelho (tem dados do serviço)
        val file = File(dir, name).apply { outputStream().use { gravar(base64, it) } }
        return activity.shareableUri(file)
    }

    private fun start(intent: Intent) {
        // Métodos @JavascriptInterface rodam fora da thread principal; a verificação de app disponível é feita aqui.
        if (intent.action != Intent.ACTION_CHOOSER && intent.resolveActivity(activity.packageManager) == null) {
            throw ActivityNotFoundException("o WhatsApp não está instalado") // quem abre outro app trata antes (openFile)
        }
        // Só a thread principal abre outro app; o JS já recebeu "" e não fica sabendo da falha: o aviso sai aqui.
        activity.runOnUiThread {
            runCatching { activity.startActivity(intent) }.onFailure {
                Toast.makeText(activity, "Não foi possível abrir: nenhum app no celular aceitou o arquivo.", Toast.LENGTH_LONG).show()
            }
        }
    }

    /** "" se deu certo, ou a frase de erro; `fim`: os avisos do WhatsApp terminam em ponto, os de arquivo não. */
    private inline fun tenta(acao: String, fim: String = "", block: () -> Unit): String =
        try {
            block()
            ""
        } catch (e: Exception) {
            "Não foi possível $acao: ${e.message ?: e.javaClass.simpleName}$fim"
        }

    private companion object {
        /** Múltiplo de 4: cada pedaço de base64 se decodifica sozinho. */
        const val PEDACO = 256 * 1024

        /** Aos pedaços: um PDF com 30 fotos inteiro na memória, em texto e em bytes, derruba o app em celular modesto. */
        fun gravar(base64: String, saida: OutputStream) {
            for (i in base64.indices step PEDACO) {
                saida.write(Base64.decode(base64.substring(i, minOf(i + PEDACO, base64.length)), Base64.DEFAULT))
            }
        }
    }
}

/** Ícones das barras de status e de navegação: claros sobre fundo escuro, escuros sobre fundo claro. */
internal fun pintarIconesDasBarras(window: Window, escuro: Boolean) {
    WindowCompat.getInsetsController(window, window.decorView).apply {
        isAppearanceLightStatusBars = !escuro
        isAppearanceLightNavigationBars = !escuro
    }
}
