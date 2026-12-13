package br.saile.ferramentas

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import org.json.JSONObject
import java.io.File

/**
 * O app web (build do Vite, copiado para assets/www pelo scripts/apk.mjs) roda numa WebView, 100% offline
 * (a internet só serve para procurar e baixar atualizações, comum/update.ts + Updater.kt, e para links).
 * O WebViewAssetLoader serve os arquivos do APK em https://appassets.androidplatform.net: contexto seguro,
 * então localStorage, IndexedDB, área de transferência e o restante funcionam como no navegador.
 */
class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private lateinit var updater: Updater

    /** Resposta que a página espera do seletor de arquivos ("Tirar foto" ou "Anexar da galeria"). */
    private var respostaArquivos: ValueCallback<Array<Uri>>? = null

    /** Foto que o app de câmera está gravando (cache/camera), entregue à página se ele confirmar. */
    private var fotoDaCamera: Uri? = null

    private val camera = registerForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val foto = fotoDaCamera
        fotoDaCamera = null
        val resposta = if (ok && foto != null) arrayOf(foto) else null
        if (respostaArquivos != null || resposta == null) return@registerForActivityResult responderArquivos(resposta)
        // O Android fechou o app enquanto a câmera estava aberta: a página nova não pediu nada. A foto fica guardada
        // e a página a busca (Ponte.fotoPendente), ao abrir ou ao receber este aviso.
        FotoPendente.uri = foto
        webView.evaluateJavascript("window.dispatchEvent(new Event('ferramentas-foto-pendente'))", null)
    }

    private val galeriaVarias = registerForActivityResult(ActivityResultContracts.PickMultipleVisualMedia()) { uris ->
        responderArquivos(uris.takeIf { it.isNotEmpty() }?.toTypedArray())
    }

    private val galeriaUma = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        responderArquivos(uri?.let { arrayOf(it) })
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        fotoDaCamera = savedInstanceState?.getString(ESTADO_FOTO)?.let(Uri::parse)
        // Borda a borda em todas as versões (o Android 15 obriga com targetSdk 35): o mesmo caminho do 7 ao 15+,
        // e o espaço das barras é reservado abaixo, no contêiner.
        WindowCompat.setDecorFitsSystemWindows(window, false)

        val assets = WebViewAssetLoader.Builder()
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        // Andamento da atualização para a página (evento UPDATE_EVENT de comum/platform.ts, escutado em comum/update.ts).
        updater = Updater(this) { status, message ->
            val detail = JSONObject().put("status", status).put("message", message)
            runOnUiThread {
                webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('app-update', { detail: $detail }))", null)
            }
        }

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            // O seletor de arquivos entrega as fotos sem a página carregar content:// (isso continua bloqueado).
            settings.allowContentAccess = false
            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    assets.shouldInterceptRequest(request.url)

                // Só o próprio app abre na WebView; qualquer outro link vai para o app certo (navegador, WhatsApp).
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.host == WebViewAssetLoader.DEFAULT_DOMAIN) return false
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                    return true
                }
            }
            webChromeClient = object : WebChromeClient() {
                // <input type=file accept="image/*">: com `capture`, abre a câmera; sem, a galeria (Photo Picker,
                // sem permissão de armazenamento).
                override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                    responderArquivos(null) // pedido anterior sem resposta: a página não fica esperando para sempre
                    respostaArquivos = callback
                    if (params.isCaptureEnabled) abrirCamera()
                    else {
                        val pedido = PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                        runCatching {
                            if (params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) galeriaVarias.launch(pedido) else galeriaUma.launch(pedido)
                        }.onFailure { responderArquivos(null) }
                    }
                    return true
                }
            }
            addJavascriptInterface(Ponte(this@MainActivity, updater), "FerramentasAndroid")
        }
        // O padding vai num contêiner, não na WebView: a WebView ignora o próprio padding ao desenhar a página,
        // e o app ficava por baixo da barra de notificação e da barra de navegação.
        val root = FrameLayout(this).apply { addView(webView, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT)) }
        setContentView(root)

        // Conteúdo entre as barras do sistema (e fora do recorte da câmera); o fundo delas é o da janela
        // (Ponte.setSystemBars pinta com a cor do tema).
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            // Borda a borda o sistema não encolhe a janela para o teclado: a parte de baixo reserva o maior dos dois,
            // senão o teclado cobre o campo em que se está digitando.
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            view.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
            WindowInsetsCompat.CONSUMED
        }
        updateBarIcons()

        // Sem estado salvo da WebView (ou ilegível), carrega do começo: o formulário está no rascunho gravado.
        if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) webView.loadUrl(START_URL)

        // Voltar do Android: primeiro a página (window.ferramentasBack fecha uma janela aberta); senão, voltar do histórico
        // da WebView; sem histórico, sai do app.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("typeof window.ferramentasBack === 'function' && window.ferramentasBack()") { handled ->
                    if (handled == "true") return@evaluateJavascript
                    if (webView.canGoBack()) webView.goBack() else finish()
                }
            }
        })
    }

    /** "Tirar foto": o app de câmera grava em cache/camera (FileProvider), sem a permissão CAMERA. */
    private fun abrirCamera() {
        val dir = File(cacheDir, "camera").apply { mkdirs() }
        // Fotos antigas já foram lidas pela página (reduzidas e guardadas no IndexedDB): não ocupam espaço. As
        // recentes ficam, porque a página pode ainda estar lendo a anterior (duas fotos em seguida).
        val antigas = System.currentTimeMillis() - FOTO_ANTIGA_MS
        dir.listFiles()?.filter { it.lastModified() < antigas }?.forEach { it.delete() }
        val uri = shareableUri(File(dir, "foto-${System.currentTimeMillis()}.jpg"))
        fotoDaCamera = uri
        try {
            camera.launch(uri)
        } catch (e: ActivityNotFoundException) {
            fotoDaCamera = null
            responderArquivos(null)
        }
    }

    /** Entrega o resultado à página (null = cancelado) e libera o pedido. */
    private fun responderArquivos(uris: Array<Uri>?) {
        respostaArquivos?.onReceiveValue(uris)
        respostaArquivos = null
    }

    /**
     * Só até a página carregar: depois quem manda é o tema do app (comum/theme.ts → Ponte.setSystemBars),
     * que segue o celular ou a escolha feita no botão de tema.
     */
    private fun updateBarIcons() {
        val night = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        pintarIconesDasBarras(window, night)
    }

    override fun onResume() {
        super.onResume()
        updater.resume() // voltou das configurações com "Instalar apps desconhecidos" liberado
    }

    override fun onDestroy() {
        updater.sair()
        super.onDestroy()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
        // A câmera pode estar aberta: se o Android fechar o app, a foto ainda é achada ao voltar.
        fotoDaCamera?.let { outState.putString(ESTADO_FOTO, it.toString()) }
    }

    private companion object {
        const val START_URL = "https://${WebViewAssetLoader.DEFAULT_DOMAIN}/www/index.html"
        const val FOTO_ANTIGA_MS = 10 * 60_000L
        const val ESTADO_FOTO = "fotoDaCamera"
    }
}
