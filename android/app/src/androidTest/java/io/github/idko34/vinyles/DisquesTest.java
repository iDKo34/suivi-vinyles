package io.github.idko34.vinyles;

import static org.junit.Assert.*;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

@RunWith(AndroidJUnit4.class)
public class DisquesTest {
    private static final String P = "0123456789abcdef0123456789abcdef";
    private Disques d;
    @Before public void vide() {
        InstrumentationRegistry.getInstrumentation().getTargetContext().deleteDatabase("vinyles.db");
        ouvre();
    }
    private void ouvre() { d = new Disques(InstrumentationRegistry.getInstrumentation().getTargetContext()); }

    @Test public void gardeRemplaceEtRetire() throws Exception {
        assertTrue(d.pose("a", "{\"title\":\"L’été d'Air \\\"live\\\"\"}"));
        assertTrue(d.pose("a", "{\"title\":\"Moon Safari\"}"));
        d.pose("b", "{\"title\":\"Zombie\"}");
        d.close();
        ouvre(); // comme après une relance de l'appli
        assertEquals(2, d.tout().length());
        assertEquals("Moon Safari", d.tout().getJSONArray(0).getJSONObject(1).getString("title"));
        d.retire("a");
        assertEquals(1, d.tout().length());
    }
    @Test public void refuseLesNomsDePhotoDangereux() {
        for (String s : new String[]{"../vinyles.db", "a/b", "", null, P + "0", P + "\n"}) assertNull(d.photo(s));
        assertNotNull(d.photo(P));
    }
    @Test public void sauvegardePuisRestaure() throws Exception {
        d.pose("a", "{\"title\":\"Été\",\"cover\":\"" + P + "\"}");
        assertTrue(d.posePhoto(P, new byte[]{1, 2, 3}));
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        d.sauvegarde(o);
        d.retire("a");
        d.photo(P).delete();
        d.pose("b", "{\"title\":\"Ajouté depuis\"}");
        assertEquals(1, d.restaure(new ByteArrayInputStream(o.toByteArray())));
        assertEquals(2, d.tout().length());
        assertArrayEquals(new byte[]{1, 2, 3}, Files.readAllBytes(d.photo(P).toPath()));
    }
    @Test public void ignoreUnAutreFichier() throws Exception {
        assertEquals(-1, d.restaure(new ByteArrayInputStream("pas un zip".getBytes())));
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        try (ZipOutputStream z = new ZipOutputStream(o)) { z.putNextEntry(new ZipEntry("disques.json")); z.write("[[\"a\",{}],[\"b\"]]".getBytes()); }
        assertEquals(-1, d.restaure(new ByteArrayInputStream(o.toByteArray())));
        assertEquals("rien n'est gardé d'une sauvegarde abîmée", 0, d.tout().length());
    }
}
