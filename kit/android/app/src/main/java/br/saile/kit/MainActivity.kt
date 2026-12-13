package br.saile.kit

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.GeolocationPermissions
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject
import java.io.File

/**
 * A casca: uma WebView, 100% offline, com a tela inicial (assets/www/inicio, só no hub) e os módulos (a versão que vale de
 * cada um, [Modulos]). No APK separado de um app há um módulo só, e ele é a tela inicial (BuildConfig.INICIO).
 * Tudo em https://appassets.androidplatform.net, domínio reservado pelo Google para isto: contexto seguro,
 * então localStorage, IndexedDB e GPS funcionam, e os dados ficam no mesmo lugar em qualquer versão dos módulos.
 * A internet só serve para procurar e baixar atualizações ([Updater]) e para o WhatsApp.
 */
class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private lateinit var modulos: Modulos
    private lateinit var updater: Updater

    private val ouvinte: (JSONObject) -> Unit = { detalhe ->
        webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('ferramentas-atualizacao', { detail: $detalhe }))", null)
    }

    /** Resposta que a página espera do pedido de localização. */
    private var respostaGps: ((Boolean) -> Unit)? = null

    private val permissaoGps = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
        respostaGps?.invoke(r[Manifest.permission.ACCESS_FINE_LOCATION] == true)
        respostaGps = null
    }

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

        val ferramentas = Ferramentas.de(this)
        modulos = ferramentas.modulos
        updater = ferramentas.updater
        updater.ouvinte = ouvinte

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            // O seletor de arquivos entrega as fotos sem a página carregar content:// (isso continua bloqueado).
            settings.allowContentAccess = false
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    if (request.url.host == DOMINIO) servir(request) else null

                // Só o próprio app abre na WebView; qualquer outro link vai para o app certo (navegador, WhatsApp).
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.host == DOMINIO) return false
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

                override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                    if (Uri.parse(origin).host != DOMINIO) return callback.invoke(origin, false, false)
                    // Só a precisa serve: a aproximada (Android 12+) erra até 2 km; com ela, o Android oferece trocar.
                    val fina = ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.ACCESS_FINE_LOCATION)
                    if (fina == PackageManager.PERMISSION_GRANTED) return callback.invoke(origin, true, false)
                    respostaGps?.invoke(false) // pedido anterior sem resposta
                    respostaGps = { callback.invoke(origin, it, false) }
                    permissaoGps.launch(PERMISSOES_GPS)
                }
            }
            addJavascriptInterface(Ponte(this@MainActivity, updater, modulos), "FerramentasAndroid")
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

        // Voltar do Android: primeiro a página (fecha uma janela aberta); num módulo, volta para de onde veio (a tela
        // inicial); na tela inicial, sai do app.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("typeof window.ferramentasBack === 'function' && window.ferramentasBack()") { handled ->
                    if (handled == "true") return@evaluateJavascript
                    when {
                        (Uri.parse(webView.url ?: "").path ?: INICIO) == INICIO -> finish()
                        webView.canGoBack() -> webView.goBack()
                        else -> webView.loadUrl(START_URL)
                    }
                }
            }
        })
    }

    /** Arquivo da tela inicial ou da versão que vale do módulo (fora da thread principal); o resto é 404. */
    private fun servir(request: WebResourceRequest): WebResourceResponse {
        val partes = request.url.pathSegments
        val caminho = partes.joinToString("/")
        val doModulo = partes.size >= 3 && partes[0] == "m"
        if (doModulo && request.isForMainFrame && partes.drop(2) == listOf("index.html")) {
            modulos.abrir(partes[1])
            // A única versão dela não abria e foi desfeita: em vez de uma tela em branco, o motivo e a volta ao início.
            if (modulos.versao(partes[1]) == null) return WebResourceResponse("text/html", "utf-8", FERRAMENTA_REMOVIDA.byteInputStream())
        }
        val dados = runCatching {
            val baixado = if (doModulo) modulos.arquivo(partes[1], partes.drop(2).joinToString("/")) else null
            baixado?.inputStream() ?: assets.open("www/$caminho")
        }.getOrNull()
        // Sem guardar em cache: o mesmo endereço muda de conteúdo quando o módulo é atualizado.
        val cabecalhos = mapOf("Cache-Control" to "no-store")
        if (dados == null) return WebResourceResponse("text/plain", "utf-8", 404, "Not Found", cabecalhos, ByteArray(0).inputStream())
        return WebResourceResponse(TIPOS[caminho.substringAfterLast('.')] ?: "application/octet-stream", "utf-8", 200, "OK", cabecalhos, dados)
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
     * Só até a página carregar: depois quem manda é o tema do app (kit/web/theme.ts → Ponte.setSystemBars),
     * que segue o celular ou a escolha feita no botão de tema.
     */
    private fun updateBarIcons() {
        val night = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        pintarIconesDasBarras(window, night)
    }

    override fun onDestroy() {
        if (updater.ouvinte === ouvinte) updater.ouvinte = null // a tela nova já pode ter assumido
        super.onDestroy()
    }

    override fun onResume() {
        super.onResume()
        updater.resume() // voltou das configurações com "Instalar apps desconhecidos" liberado
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
        // A câmera pode estar aberta: se o Android fechar o app, a foto ainda é achada ao voltar.
        fotoDaCamera?.let { outState.putString(ESTADO_FOTO, it.toString()) }
    }

    private companion object {
        const val DOMINIO = "appassets.androidplatform.net"
        const val INICIO = "/${BuildConfig.INICIO}"
        const val START_URL = "https://$DOMINIO$INICIO"
        const val FERRAMENTA_REMOVIDA = "<!doctype html><html lang=pt-BR><meta name=viewport content='width=device-width'>" +
            "<meta http-equiv=refresh content='4;url=/inicio/index.html'><body style='font:18px sans-serif;padding:24px'>" +
            "<p>Esta ferramenta não abriu neste celular e foi removida. Uma versão corrigida aparece na tela inicial quando sair.</p>" +
            "<p><a href='/inicio/index.html'>Voltar ao início</a></p>"
        val PERMISSOES_GPS = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        val TIPOS = mapOf(
            "html" to "text/html",
            "js" to "text/javascript",
            "css" to "text/css",
            "json" to "application/json",
            "png" to "image/png",
            "jpg" to "image/jpeg",
            "svg" to "image/svg+xml",
            "woff2" to "font/woff2",
        )
        const val FOTO_ANTIGA_MS = 10 * 60_000L
        const val ESTADO_FOTO = "fotoDaCamera"
    }
}
