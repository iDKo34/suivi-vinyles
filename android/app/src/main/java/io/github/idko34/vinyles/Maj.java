package io.github.idko34.vinyles;

import android.content.Context;
import android.content.SharedPreferences;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Iterator;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * Mise à jour de la page sans réinstaller. L'APK embarque une version complète ; une version plus récente publiée sur
 * GitHub Pages est téléchargée en arrière-plan, vérifiée, puis servie au lancement suivant.
 */
final class Maj {
    static final String SITE = "https://idko34.github.io/suivi-vinyles/web/";
    private static final String LISTE = "version.json", NOM = "[a-z0-9-]+(/[a-z0-9.-]+)?\\.(html|js|css|woff2)";
    private final Context c;
    private final SharedPreferences p;
    private final File racine;
    private final int embarquee;
    /** Fichiers plus récents que ceux de l'APK, ou null. Ne change pas pendant que la page est ouverte. */
    private File actif;

    Maj(Context c) {
        this.c = c;
        p = c.getSharedPreferences("maj", Context.MODE_PRIVATE);
        racine = new File(c.getFilesDir(), "maj");
        int v = Integer.MAX_VALUE;
        try { v = embarque().getInt("version"); } catch (IOException | JSONException ignored) { }
        embarquee = v;
        int prete = p.getInt("version", 0), essais = p.getInt("essais", 0);
        // Deux ouvertures sans que la page démarre : on revient à celle de l'APK et on n'y retourne plus.
        if (prete > embarquee && essais < 2) {
            actif = new File(racine, String.valueOf(prete));
            p.edit().putInt("essais", essais + 1).commit();
        }
        File[] L = racine.listFiles();
        if (L != null) for (File f : L) if (!f.equals(actif)) efface(f);
    }
    private JSONObject embarque() throws IOException, JSONException {
        try (InputStream i = c.getAssets().open(LISTE)) { return new JSONObject(new String(Disques.lit(i, 1 << 20), StandardCharsets.UTF_8)); }
    }
    private static void efface(File f) {
        File[] L = f.listFiles();
        if (L != null) for (File x : L) efface(x);
        f.delete();
    }

    InputStream ouvre(String nom) throws IOException {
        File f = actif == null || !nom.matches(NOM) ? null : new File(actif, nom);
        return f != null && f.exists() ? new FileInputStream(f) : c.getAssets().open(nom);
    }
    /** La page a démarré. */
    void vivante() { p.edit().putInt("essais", 0).apply(); }
    int version() { return actif == null ? embarquee : Integer.parseInt(actif.getName()); }

    interface Source { byte[] lit(String adresse) throws IOException; }
    /** Version à servir au prochain chargement de la page. */
    int prete() { return Math.max(embarquee, p.getInt("version", 0)); }
    /** Prépare la version publiée si elle est plus récente ; à la moindre anomalie, ne change rien. Rend vrai si elle est prête. */
    synchronized boolean cherche(Source s) {
        File d = null;
        try {
            byte[] liste = s.lit(SITE + LISTE);
            if (liste == null) return false;
            JSONObject neuve = new JSONObject(new String(liste, StandardCharsets.UTF_8)), ici = embarque().getJSONObject("fichiers"), F = neuve.getJSONObject("fichiers");
            int v = neuve.getInt("version");
            // « apk » : version de l'APK sans laquelle cette page ne marcherait pas.
            if (v <= embarquee || v <= p.getInt("version", 0) || neuve.getInt("apk") > BuildConfig.VERSION_CODE || !F.has("index.html")) return false;
            d = new File(racine, String.valueOf(v));
            efface(d);
            for (Iterator<String> i = F.keys(); i.hasNext(); ) {
                String nom = i.next(), somme = F.getString(nom);
                if (!nom.matches(NOM)) throw new IOException("nom");
                if (somme.equals(ici.optString(nom))) continue; // déjà dans l'APK
                byte[] b = s.lit(SITE + nom);
                if (b == null || !somme.equals(somme(b))) throw new IOException("somme");
                File f = new File(d, nom);
                f.getParentFile().mkdirs();
                try (OutputStream o = new FileOutputStream(f)) { o.write(b); }
            }
            return p.edit().putInt("version", v).putInt("essais", 0).commit();
        } catch (IOException | JSONException | NoSuchAlgorithmException e) {
            if (d != null) efface(d);
            return false;
        }
    }
    static String somme(byte[] b) throws NoSuchAlgorithmException {
        StringBuilder t = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) t.append(String.format("%02x", x));
        return t.toString();
    }
}
