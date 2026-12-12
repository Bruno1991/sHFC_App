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
    val f = rootDir.resolve(System.getenv("FERRAMENTAS_ENV_FILE") ?: "../../.env")
    if (f.isFile) f.reader(Charsets.UTF_8).use { load(it) }
}

fun secret(name: String): String? =
    System.getenv(name)?.takeIf { it.isNotBlank() } ?: env.getProperty(name)?.trim()?.removeSurrounding("\"")?.takeIf { it.isNotBlank() }

// A versão do APK é a da casca (casca/modulo.json): uma fonte só.
@Suppress("UNCHECKED_CAST")
val webVersion = (JsonSlurper().parse(rootDir.resolve("../casca/modulo.json")) as Map<String, Any>)["versao"] as String
val (vMajor, vMinor, vPatch) = webVersion.split(".").map { it.toInt() }
// Minor e patch até 99: acima disso duas versões teriam o mesmo versionCode (o Android recusaria a atualização).
require(vMinor in 0..99 && vPatch in 0..99) { "Versão $webVersion fora do padrão: minor e patch vão de 0 a 99." }

val releases = "https://github.com/Bruno1991/Ferramentas_de_Campo/releases/download/"

/** Chave pública que confere o catálogo (a privada assina em scripts/pacote.mjs e fica em C:\dev\.secrets). */
val catalogoChave = file("catalogo-chave-publica.txt").readText().trim()

android {
    namespace = "br.saile.ferramentas"
    compileSdk = 35

    defaultConfig {
        applicationId = "br.saile.ferramentas"
        minSdk = 24
        targetSdk = 35
        versionCode = vMajor * 10000 + vMinor * 100 + vPatch
        versionName = webVersion
        buildConfigField("String", "CATALOGO_CHAVE", "\"$catalogoChave\"")
        buildConfigField("String", "DOWNLOAD_PREFIX", "\"$releases\"")
        buildConfigField("String", "CATALOGO_URL", "\"${releases}catalogo/catalogo.json\"")
    }

    signingConfigs {
        val store = secret("FERRAMENTAS_KEYSTORE_FILE")
        if (store != null && file(store).isFile) {
            create("release") {
                storeFile = file(store)
                storePassword = secret("FERRAMENTAS_KEYSTORE_PASSWORD")
                keyAlias = secret("FERRAMENTAS_KEY_ALIAS")
                keyPassword = secret("FERRAMENTAS_KEY_PASSWORD")
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }

    buildFeatures { buildConfig = true }

    buildTypes {
        // App de teste, ao lado do oficial: o catálogo vem do computador (scripts/pacote.mjs --teste e adb reverse).
        debug {
            applicationIdSuffix = ".teste"
            versionNameSuffix = "-teste"
            resValue("string", "app_name", "Ferramentas (teste)")
            buildConfigField("String", "DOWNLOAD_PREFIX", "\"http://127.0.0.1:8787/\"")
            buildConfigField("String", "CATALOGO_URL", "\"http://127.0.0.1:8787/catalogo/catalogo.json\"")
        }
        release {
            isMinifyEnabled = true
            resValue("string", "app_name", "Ferramentas de Campo")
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
