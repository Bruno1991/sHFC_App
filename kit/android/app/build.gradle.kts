import groovy.json.JsonSlurper
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

/**
 * Chave de assinatura vem de C:\dev\.env (fora do repositório) ou de variáveis de ambiente.
 * Nada sensível é gravado aqui: só os nomes das variáveis.
 */
val env: Properties = Properties().apply {
    val f = rootDir.resolve(System.getenv("KIT_ENV_FILE") ?: "../../.env")
    if (f.isFile) f.reader(Charsets.UTF_8).use { load(it) }
}

fun secret(name: String): String? =
    System.getenv(name)?.takeIf { it.isNotBlank() } ?: env.getProperty(name)?.trim()?.removeSurrounding("\"")?.takeIf { it.isNotBlank() }

/** Quem é o app: gravado por kit/scripts/gradle.mjs a partir do app.json e do package.json dele. */
@Suppress("UNCHECKED_CAST")
val dados = JsonSlurper().parse(rootDir.resolve("app.json")) as Map<String, String>
fun dado(nome: String) = dados[nome] ?: error("android/app.json sem \"$nome\"")
val (vMajor, vMinor, vPatch) = dado("versao").split(".").map { it.toInt() }

/** Chave pública que confere as publicações (a privada assina em kit/scripts/assinatura.mjs e fica em C:\dev\.secrets). */
val catalogoChave = file("catalogo-chave-publica.txt").readText().trim()

android {
    namespace = "br.saile.kit"
    compileSdk = 35

    defaultConfig {
        applicationId = dado("pacote")
        minSdk = 24
        targetSdk = 35
        versionCode = vMajor * 10000 + vMinor * 100 + vPatch
        versionName = dado("versao")
        buildConfigField("String", "CATALOGO_CHAVE", "\"$catalogoChave\"")
        for ((campo, nome) in mapOf("ID" to "id", "REPO" to "repo", "ROTULO" to "rotulo", "APK" to "apk", "INICIO" to "inicio")) {
            buildConfigField("String", campo, "\"${dado(nome)}\"")
        }
        buildConfigField("String", "SITE", "\"https://github.com/\"")
    }

    signingConfigs {
        val store = secret("${dado("chave")}_KEYSTORE_FILE")
        if (store != null && file(store).isFile) {
            create("release") {
                storeFile = file(store)
                storePassword = secret("${dado("chave")}_KEYSTORE_PASSWORD")
                keyAlias = secret("${dado("chave")}_KEY_ALIAS")
                keyPassword = secret("${dado("chave")}_KEY_PASSWORD")
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }

    buildFeatures { buildConfig = true }

    buildTypes {
        // App de teste, ao lado do oficial: as publicações vêm do computador (`kit publicacao --teste` e adb reverse).
        debug {
            applicationIdSuffix = ".teste"
            versionNameSuffix = "-teste"
            resValue("string", "app_name", "${dado("rotulo")} (teste)")
            buildConfigField("String", "SITE", "\"http://127.0.0.1:8787/\"")
        }
        release {
            isMinifyEnabled = true
            resValue("string", "app_name", dado("rotulo"))
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.0")
    implementation("androidx.core:core-ktx:1.15.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303") // no Android ele já existe
}
