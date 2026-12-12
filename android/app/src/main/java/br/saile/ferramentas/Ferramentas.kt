package br.saile.ferramentas

import android.annotation.SuppressLint
import android.content.Context
import org.json.JSONObject
import java.io.File

/** Módulos e atualizador do processo: uma instância só, seja quantas vezes a tela for fechada e reaberta. */
class Ferramentas private constructor(app: Context) {
    val modulos = Modulos(
        File(app.noBackupFilesDir, "modulos"),
        embutidos(app),
        Versao.ler(BuildConfig.VERSION_NAME.substringBefore('-')) ?: error("versão do APK fora do padrão"),
    )
    val updater = Updater(app, modulos)

    companion object {
        @SuppressLint("StaticFieldLeak") // é o Context do aplicativo, que vive tanto quanto o processo
        @Volatile private var unica: Ferramentas? = null

        fun de(context: Context): Ferramentas =
            unica ?: synchronized(this) { unica ?: Ferramentas(context.applicationContext).also { unica = it } }

        /** Os módulos que vieram no APK (assets/www/m/<id>/modulo.json, gravado por scripts/build.mjs). */
        private fun embutidos(app: Context): Map<String, Embutido> =
            app.assets.list("www/m").orEmpty().mapNotNull { id ->
                val o = JSONObject(app.assets.open("www/m/$id/modulo.json").bufferedReader().use { it.readText() })
                val ficha = Ficha.ler(o) ?: return@mapNotNull null
                Embutido(ficha, Versao.ler(o.optString("versao")) ?: return@mapNotNull null)
            }.associateBy { it.ficha.id }
    }
}
