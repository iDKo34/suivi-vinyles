package io.github.idko34.vinyles;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.SQLException;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Les disques (une ligne JSON chacun), leurs photos et la sauvegarde. */
final class Disques extends SQLiteOpenHelper {
    private static final String LISTE = "disques.json", PHOTO = "[a-f0-9]{32}";
    private static final int MAX = 32 << 20; // taille d'un fichier de la sauvegarde
    private final File photos;

    Disques(Context c) {
        super(c, "vinyles.db", null, 1);
        photos = new File(c.getFilesDir(), "photos");
        photos.mkdirs();
    }
    @Override public void onCreate(SQLiteDatabase db) { db.execSQL("CREATE TABLE disques (id TEXT PRIMARY KEY, corps TEXT NOT NULL)"); }
    @Override public void onUpgrade(SQLiteDatabase db, int de, int a) { }

    /** Tableau de paires [id, disque]. */
    JSONArray tout() {
        JSONArray r = new JSONArray();
        try (Cursor c = getReadableDatabase().rawQuery("SELECT id, corps FROM disques", null)) {
            while (c.moveToNext()) try { r.put(new JSONArray().put(c.getString(0)).put(new JSONObject(c.getString(1)))); } catch (JSONException ignored) { }
        }
        return r;
    }
    boolean pose(String id, String corps) {
        ContentValues v = new ContentValues();
        v.put("id", id);
        v.put("corps", corps);
        try { return getWritableDatabase().insertWithOnConflict("disques", null, v, SQLiteDatabase.CONFLICT_REPLACE) >= 0; } catch (SQLException e) { return false; }
    }
    void retire(String id) { getWritableDatabase().delete("disques", "id = ?", new String[]{id}); }

    /** Le nom vient de la page ou d'une sauvegarde : seul un identifiant simple est accepté. */
    File photo(String id) { return id != null && id.matches(PHOTO) ? new File(photos, id) : null; }
    boolean posePhoto(String id, byte[] image) {
        File f = photo(id);
        if (f == null) return false;
        File neuf = new File(photos, id + ".tmp");
        try (OutputStream o = new FileOutputStream(neuf)) { o.write(image); } catch (IOException e) { neuf.delete(); return false; }
        return neuf.renameTo(f);
    }

    void sauvegarde(OutputStream sortie) throws IOException {
        try (ZipOutputStream z = new ZipOutputStream(sortie)) {
            z.putNextEntry(new ZipEntry(LISTE));
            z.write(tout().toString().getBytes(StandardCharsets.UTF_8));
            z.closeEntry();
            File[] L = photos.listFiles((d, n) -> n.matches(PHOTO));
            if (L != null) for (File f : L) {
                z.putNextEntry(new ZipEntry("photos/" + f.getName()));
                try (InputStream i = new FileInputStream(f)) { copie(i, z, MAX); }
                z.closeEntry();
            }
        }
    }
    /** Ajoute les disques de la sauvegarde à ceux du téléphone ; un même disque est remplacé. Rend leur nombre, ou -1. */
    int restaure(InputStream entree) throws IOException {
        int n = -1;
        try (ZipInputStream z = new ZipInputStream(entree)) {
            for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
                byte[] b = lit(z, MAX);
                if (e.getName().equals(LISTE)) {
                    JSONArray a = new JSONArray(new String(b, StandardCharsets.UTF_8));
                    SQLiteDatabase db = getWritableDatabase();
                    db.beginTransaction();
                    try {
                        for (int i = 0; i < a.length(); i++)
                            if (!pose(a.getJSONArray(i).getString(0), a.getJSONArray(i).getJSONObject(1).toString())) throw new IOException("base");
                        db.setTransactionSuccessful();
                    } finally { db.endTransaction(); }
                    n = a.length();
                } else if (n >= 0 && e.getName().startsWith("photos/") && !posePhoto(e.getName().substring(7), b) && photo(e.getName().substring(7)) != null) throw new IOException("photo");
            }
        } catch (JSONException e) { return -1; }
        return n;
    }

    static byte[] lit(InputStream i, int max) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); copie(i, o, max); return o.toByteArray(); }
    private static void copie(InputStream i, OutputStream o, int max) throws IOException {
        byte[] t = new byte[16384];
        for (int n, total = 0; (n = i.read(t)) > 0; ) { if ((total += n) > max) throw new IOException("trop gros"); o.write(t, 0, n); }
    }
    static byte[] base64(String s) { return Base64.decode(s, Base64.DEFAULT); }
}
