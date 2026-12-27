package io.github.idko34.vinyles;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.BooleanSupplier;

import org.json.JSONObject;

/** Affiche la page embarquée et lui donne la base, les fichiers, la caméra et le catalogue. */
public class MainActivity extends Activity {
    /** Adresse réservée par Android aux pages embarquées : rien n'y est demandé au réseau. */
    private static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
    private static final int FILE = 1, CAMERA = 2, BACKUP = 3, RESTORE = 4;
    private static final Map<String, String> TYPES = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css", "woff2", "font/woff2");

    private final ExecutorService fond = Executors.newFixedThreadPool(8);
    private final Set<String> laisses = ConcurrentHashMap.newKeySet();
    private Disques disques;
    private volatile Maj maj;
    WebView web; // lu par le test
    private ValueCallback<Uri[]> picking;
    private PermissionRequest asking;
    private String numero; // sauvegarde ou restauration en cours

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        disques = new Disques(this);
        maj = new Maj(this);
        fond.execute(() -> maj.cherche(MainActivity::octets));
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.red));
        View bas = new View(this);
        bas.setBackgroundColor(getColor(R.color.bg));
        root.addView(bas, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, Gravity.BOTTOM));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener((v, in) -> {
            Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) web.getLayoutParams();
            p.setMargins(i.left, i.top, i.right, i.bottom);
            web.setLayoutParams(p);
            bas.getLayoutParams().height = i.bottom;
            bas.requestLayout();
            return WindowInsets.CONSUMED;
        });

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Pont(), "VinylesNatif");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onDestroy() {
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        fond.shutdown();
        super.onDestroy();
    }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.natifRetour && natifRetour())", r -> { if (!"true".equals(r)) finish(); });
    }

    /** Répond à une demande de la page. */
    private void repond(String n, String valeur) {
        runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript("natifRepond(" + JSONObject.quote(n) + "," + (valeur == null ? "null" : JSONObject.quote(valeur)) + ")", null); });
    }

    private final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost()) || u.getPath() == null) return null;
            String p = u.getPath().substring(1);
            try {
                if (p.startsWith("_blob/")) {
                    File f = disques.photo(p.substring(6));
                    return f == null || !f.exists() ? absent() : reponse("image/jpeg", new FileInputStream(f));
                }
                String type = TYPES.get(p.substring(p.lastIndexOf('.') + 1));
                if (type == null || p.contains("..")) return absent();
                InputStream i = maj.ouvre(p);
                if (!p.equals("index.html")) return reponse(type, i);
                // Dans l'appli, la page reçoit le pont et les polices embarquées.
                String page = new String(Disques.lit(i, 4 << 20), StandardCharsets.UTF_8)
                        .replaceFirst("<link rel=\"stylesheet\" href=\"https://fonts[^>]*>", "<link rel=\"stylesheet\" href=\"natif.css\"><script src=\"natif.js\"></script>");
                return reponse(type, new ByteArrayInputStream(page.getBytes(StandardCharsets.UTF_8)));
            } catch (IOException e) { return absent(); }
        }
        private WebResourceResponse reponse(String type, InputStream i) { return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, i); }
        private WebResourceResponse absent() { return new WebResourceResponse("text/plain", "utf-8", 404, "Absent", Map.of(), new ByteArrayInputStream(new byte[0])); }
    }

    private final class Chrome extends WebChromeClient {
        @Override public void onPermissionRequest(PermissionRequest r) {
            boolean camera = false;
            for (String x : r.getResources()) camera |= PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(x);
            if (!camera || !HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
            if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { grant(r); return; }
            asking = r;
            requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA);
        }
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = cb;
            if (!ouvre("image/*", FILE)) { cb.onReceiveValue(null); picking = null; }
            return true;
        }
    }
    private static void grant(PermissionRequest r) { r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); }
    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code != CAMERA || asking == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) grant(asking); else asking.deny();
        asking = null;
    }

    private boolean ouvre(String type, int code) { return lance(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type), code); }
    private boolean cree(String nom, String type, int code) { return lance(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, nom), code); }
    private boolean lance(Intent i, int code) { try { startActivityForResult(i, code); return true; } catch (ActivityNotFoundException e) { return false; } }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == FILE) {
            if (picking != null) picking.onReceiveValue(u == null ? null : new Uri[]{u});
            picking = null;
            return;
        }
        String n = numero;
        numero = null;
        if (n == null) return;
        if (u == null) { repond(n, "non"); return; }
        fond.execute(() -> {
            String r = "erreur";
            try {
                if (code == RESTORE) try (InputStream i = getContentResolver().openInputStream(u)) { int k = disques.restaure(i); if (k >= 0) r = String.valueOf(k); }
                else try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
                    disques.sauvegarde(o);
                    r = "ok";
                }
            } catch (IOException | RuntimeException ignored) { }
            repond(n, r);
        });
    }

    /** Seuls le catalogue, les pochettes et les mises à jour sont joignables, toujours en https. */
    private static boolean permis(URL u) {
        String h = u.getHost();
        return "https".equals(u.getProtocol()) && (h.equals("idko34.github.io") || h.equals("musicbrainz.org") || h.equals("api.upcitemdb.com") || h.equals("itunes.apple.com") || h.endsWith(".mzstatic.com") || h.equals("coverartarchive.org") || h.equals("archive.org") || h.endsWith(".archive.org"));
    }
    private static byte[] octets(String adresse) { return octets(adresse, () -> false); }
    /** `inutile` : la page n'attend plus la réponse, on cesse d'insister. */
    private static byte[] octets(String adresse, BooleanSupplier inutile) {
        try {
            URL u = new URL(adresse);
            for (int saut = 0, reprises = 0; saut < 6; saut++) {
                if (!permis(u) || inutile.getAsBoolean()) return null;
                HttpURLConnection c = (HttpURLConnection) u.openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(12000);
                c.setReadTimeout(20000);
                c.setRequestProperty("User-Agent", "MesVinyles/1.0 (application Android personnelle)");
                boolean fini = false; // réponse lue en entier : la connexion resservira, ce qui évite de la rouvrir à chaque demande
                try {
                    int code = c.getResponseCode();
                    if (code == 200) try (InputStream i = c.getInputStream()) { byte[] b = Disques.lit(i, 8 << 20); fini = true; return b; }
                    try (InputStream i = code < 400 ? c.getInputStream() : c.getErrorStream()) { if (i != null) Disques.lit(i, 1 << 20); fini = true; }
                    // MusicBrainz refuse la plupart des demandes quand il est chargé, avec « retry-after: 1 » : on insiste, une fois par seconde.
                    if (code == 503 && reprises < 12) { saut--; reprises++; Thread.sleep(1100); continue; }
                    String suite = c.getHeaderField("Location");
                    if (code < 300 || code > 399 || suite == null) return null;
                    u = new URL(new URL(u, suite).toString().replaceFirst("^http:", "https:"));
                } catch (IOException e) {
                    if (reprises++ > 1) return null; // une coupure passagère : on retente
                    saut--;
                } finally { if (!fini) c.disconnect(); }
            }
        } catch (IOException ignored) {
        } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        return null;
    }

    /** Appelé depuis la page, hors du fil d'affichage. */
    private final class Pont {
        @JavascriptInterface public void vivante() { maj.vivante(); }
        /** Version de la page ouverte. */
        @JavascriptInterface public int version() { return maj.version(); }
        @JavascriptInterface public int apk() { return BuildConfig.VERSION_CODE; }
        /** Cherche une mise à jour et rend la version prête à servir, égale à version() s'il n'y a rien de neuf. */
        @JavascriptInterface public void cherche(String n) { fond.execute(() -> { Maj m = maj; m.cherche(MainActivity::octets); repond(n, String.valueOf(m.prete())); }); }
        /** Recharge la page dans sa version la plus récente, sans fermer l'appli. */
        @JavascriptInterface public void relance() { runOnUiThread(() -> { if (!isDestroyed()) { maj = new Maj(MainActivity.this); web.loadUrl(HOME); } }); }
        /** Ouvre la page de téléchargement de l'APK dans le navigateur. */
        @JavascriptInterface public void telecharge() { runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://idko34.github.io/suivi-vinyles/vinyles.apk"))); } catch (ActivityNotFoundException ignored) { } }); }
        /** Ouvre une page dans le navigateur, par exemple la recherche d'une boutique. */
        @JavascriptInterface public void lien(String url) {
            Uri u = Uri.parse(url);
            if (!"https".equals(u.getScheme())) return;
            runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException ignored) { } });
        }
        @JavascriptInterface public String tout() { return disques.tout().toString(); }
        @JavascriptInterface public boolean pose(String id, String corps) { return disques.pose(id, corps); }
        @JavascriptInterface public void retire(String id) { disques.retire(id); }
        @JavascriptInterface public boolean photo(String id, String image) { return disques.posePhoto(id, Disques.base64(image)); }
        @JavascriptInterface public void oubliePhoto(String id) { File f = disques.photo(id); if (f != null) f.delete(); }
        /** La page n'a plus besoin de la réponse `n`, par exemple parce que la recherche a changé. */
        @JavascriptInterface public void laisse(String n) { laisses.add(n); }
        @JavascriptInterface public void va(String n, String url) { fond.execute(() -> { byte[] b = octets(url, () -> laisses.contains(n)); laisses.remove(n); repond(n, b == null ? null : Base64.encodeToString(b, Base64.NO_WRAP)); }); }
        @JavascriptInterface public void sauvegarde(String n) { choisit(n, () -> cree("mes-vinyles-" + java.time.LocalDate.now() + ".zip", "application/zip", BACKUP)); }
        @JavascriptInterface public void restaure(String n) { choisit(n, () -> ouvre("*/*", RESTORE)); }
        @JavascriptInterface public void vibre() { getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(60, VibrationEffect.DEFAULT_AMPLITUDE)); }
        private void choisit(String n, java.util.function.BooleanSupplier ouvrir) {
            runOnUiThread(() -> {
                if (numero != null) repond(numero, "non");
                numero = n;
                if (!ouvrir.getAsBoolean()) { numero = null; repond(n, "erreur"); }
            });
        }
    }
}
