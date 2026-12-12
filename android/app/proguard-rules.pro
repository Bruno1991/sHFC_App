# Métodos chamados pelo JavaScript (window.FerramentasAndroid): o R8 não pode renomear nem remover.
-keepclassmembers class br.saile.ferramentas.Ponte {
    @android.webkit.JavascriptInterface <methods>;
}
