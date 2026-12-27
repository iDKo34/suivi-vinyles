plugins { id("com.android.application") }

android {
    namespace = "io.github.idko34.vinyles"
    compileSdk = 35
    defaultConfig {
        applicationId = "io.github.idko34.vinyles"
        minSdk = 26
        targetSdk = 35
        versionCode = 3
        versionName = "1.2"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    // La page web est embarquée telle quelle : l'appli s'ouvre sans réseau.
    sourceSets["main"].assets.srcDir("../../web")
    // La clé de signature n'est pas dans le code : VINYLES_KEYSTORE et VINYLES_KEYSTORE_PASSWORD la désignent.
    val keystore = System.getenv("VINYLES_KEYSTORE")
    if (keystore != null) signingConfigs.create("perso") {
        storeFile = file(keystore)
        storePassword = System.getenv("VINYLES_KEYSTORE_PASSWORD")
        keyAlias = "vinyles"
        keyPassword = System.getenv("VINYLES_KEYSTORE_PASSWORD")
    }
    buildTypes.getByName("release") {
        isMinifyEnabled = false
        if (keystore != null) signingConfig = signingConfigs.getByName("perso")
    }
    buildFeatures.buildConfig = true
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
