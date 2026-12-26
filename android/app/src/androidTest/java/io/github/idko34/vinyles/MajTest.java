package io.github.idko34.vinyles;

import static org.junit.Assert.*;

import android.content.Context;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

@RunWith(AndroidJUnit4.class)
public class MajTest {
    private final Context c = InstrumentationRegistry.getInstrumentation().getTargetContext();
    private static final byte[] PAGE = "<p>neuve</p>".getBytes(StandardCharsets.UTF_8);

    @Before @After public void vide() { c.getSharedPreferences("maj", 0).edit().clear().commit(); }
    private static Maj.Source site(int version, int apk, String nom, String somme) {
        return u -> u.endsWith("version.json")
                ? ("{\"version\":" + version + ",\"apk\":" + apk + ",\"fichiers\":{\"index.html\":\"" + somme + "\",\"" + nom + "\":\"" + somme + "\"}}").getBytes(StandardCharsets.UTF_8)
                : PAGE;
    }
    private String page(Maj m) throws IOException { return new String(Disques.lit(m.ouvre("index.html"), 1 << 22), StandardCharsets.UTF_8); }

    @Test public void prendLaNouvelleVersionAuLancementSuivant() throws Exception {
        Maj m = new Maj(c);
        assertTrue(m.cherche(site(9999, 1, "natif.js", Maj.somme(PAGE))));
        assertTrue("pas de changement en cours de route", page(m).contains("Mes vinyles"));
        assertEquals("<p>neuve</p>", page(new Maj(c)));
        assertFalse("déjà prise", new Maj(c).cherche(site(9999, 1, "natif.js", Maj.somme(PAGE))));
    }
    @Test public void revientSiLaPageNeDemarrePas() throws Exception {
        new Maj(c).cherche(site(9999, 1, "natif.js", Maj.somme(PAGE)));
        Maj m = new Maj(c);
        m.vivante();
        new Maj(c); new Maj(c);
        assertTrue(page(new Maj(c)).contains("Mes vinyles"));
    }
    @Test public void refuseCeQuiCloche() throws Exception {
        String s = Maj.somme(PAGE);
        Maj m = new Maj(c);
        assertFalse(m.cherche(site(9999, 1, "natif.js", "00")));
        assertFalse(m.cherche(site(9999, 99, "natif.js", s)));
        assertFalse(m.cherche(site(0, 1, "natif.js", s)));
        assertFalse(m.cherche(site(9999, 1, "../../x.js", s)));
        assertFalse(m.cherche(u -> null));
        assertFalse(m.cherche(u -> "<html>".getBytes()));
        assertTrue(page(new Maj(c)).contains("Mes vinyles"));
    }
    @Test public void laListeEmbarqueeCorrespondAuxFichiers() throws Exception {
        JSONObject f = new JSONObject(new String(Disques.lit(c.getAssets().open("version.json"), 1 << 20), StandardCharsets.UTF_8)).getJSONObject("fichiers");
        assertEquals(f.getString("index.html"), Maj.somme(Disques.lit(c.getAssets().open("index.html"), 1 << 22)));
        assertEquals(f.getString("fonts/figtree.woff2"), Maj.somme(Disques.lit(c.getAssets().open("fonts/figtree.woff2"), 1 << 22)));
    }
}
