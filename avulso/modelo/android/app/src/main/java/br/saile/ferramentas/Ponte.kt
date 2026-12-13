package br.saile.ferramentas

import android.Manifest
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.Window
import android.webkit.JavascriptInterface
import android.widget.Toast
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import java.io.File

/** Foto da câmera esperando a página (o processo sobrevive à Activity; ver MainActivity e [Ponte.fotoPendente]). */
object FotoPendente {
    @Volatile var uri: Uri? = null
}

/** content:// do FileProvider (autoridade do AndroidManifest, pastas em res/xml/file_paths.xml) para outro app ler. */
fun Activity.shareableUri(file: File): Uri = FileProvider.getUriForFile(this, "$packageName.files", file)

/**
 * Ponte com o JavaScript (comum/platform.ts, `window.FerramentasAndroid`). Na WebView não há navigator.share, nova aba nem
 * download de blob: o app manda o PDF (base64) e o Android salva em Downloads, abre no leitor de PDF ou chama o
 * compartilhamento. É a parte da ponte do Ferramentas de Campo que os módulos de formulário usam + `installUpdate`.
 * Os métodos que devolvem String devolvem "" em caso de sucesso ou a mensagem de erro para o app mostrar
 * (saveFile: "salvo:<nome>" no sucesso).
 */
class Ponte(private val activity: Activity, private val updater: Updater) {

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
        val erro = attempt("salvar") { salvo = writeToDownloads(base64, fileName, RegrasArquivo.extOf(mime)) }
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
        val bytes = decode(base64)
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
                resolver.openOutputStream(uri)?.use { it.write(bytes) } ?: error("sem acesso a Downloads")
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
        File(dir, livre).writeBytes(bytes)
        return livre
    }

    /** Abre o PDF no leitor do celular. */
    @JavascriptInterface
    fun openFile(base64: String, fileName: String, mime: String): String = attempt("abrir") {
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
    fun shareFile(base64: String, fileName: String, mime: String): String = attempt("compartilhar") {
        val ext = RegrasArquivo.extOf(mime)
        val name = RegrasArquivo.safeName(fileName, ext)
        val send = Intent(Intent.ACTION_SEND).setType(RegrasArquivo.TIPOS.getValue(ext)).putExtra(Intent.EXTRA_STREAM, cachedFile(base64, name)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        start(Intent.createChooser(send, name))
    }

    /** Barras de status e de navegação com a cor e o modo do tema escolhido no app (dono do tema: comum/theme.ts). */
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

    /** Aviso de que a página abriu (comum/iniciar.ts): só o hub usa, para voltar de versão. */
    @JavascriptInterface
    @Suppress("UNUSED_PARAMETER")
    fun pronto(id: String, versao: String) = Unit

    /** Baixa e instala a versão nova do APK (comum/update.ts); o andamento volta pelo evento "app-update". */
    @JavascriptInterface
    fun installUpdate(url: String, size: Double): String = updater.start(url, size.toLong())

    /** Grava o PDF em cache/pdf e devolve um content:// do FileProvider (res/xml/file_paths.xml). */
    private fun cachedFile(base64: String, name: String): Uri {
        val dir = File(activity.cacheDir, "pdf").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() } // só o PDF da vez fica no aparelho (tem dados da ocorrência)
        val file = File(dir, name).apply { writeBytes(decode(base64)) }
        return activity.shareableUri(file)
    }

    private fun start(intent: Intent) {
        // Métodos @JavascriptInterface rodam fora da thread principal; a verificação de app disponível é feita aqui.
        if (intent.action != Intent.ACTION_CHOOSER && intent.resolveActivity(activity.packageManager) == null) {
            throw ActivityNotFoundException()
        }
        // Só a thread principal abre outro app; o JS já recebeu "" e não fica sabendo da falha: o aviso sai aqui.
        activity.runOnUiThread {
            runCatching { activity.startActivity(intent) }.onFailure {
                Toast.makeText(activity, "Não foi possível abrir: nenhum app no celular aceitou o arquivo.", Toast.LENGTH_LONG).show()
            }
        }
    }

    /** Erro dos métodos de arquivo (PDF), com os textos do Ferracine Prod. */
    private inline fun attempt(acao: String, block: () -> Unit): String =
        try {
            block()
            ""
        } catch (e: Exception) {
            "Não foi possível $acao o arquivo: ${e.message ?: e.javaClass.simpleName}"
        }

    private companion object {
        fun decode(base64: String): ByteArray = Base64.decode(base64, Base64.DEFAULT)
    }
}

/** Ícones das barras de status e de navegação: claros sobre fundo escuro, escuros sobre fundo claro. */
internal fun pintarIconesDasBarras(window: Window, escuro: Boolean) {
    WindowCompat.getInsetsController(window, window.decorView).apply {
        isAppearanceLightStatusBars = !escuro
        isAppearanceLightNavigationBars = !escuro
    }
}
