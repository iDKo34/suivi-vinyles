package io.github.idko34.vinyles;

import static org.junit.Assert.*;

import android.app.Instrumentation;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;

import java.io.File;
import java.io.FileOutputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import org.junit.Test;
import org.junit.runner.RunWith;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

/** Parcours réel dans l'appli : ajout, appartenance, souhait, relance, bouton retour, catalogue. */
@RunWith(AndroidJUnit4.class)
public class PageTest {
    private final Instrumentation ins = InstrumentationRegistry.getInstrumentation();
    private MainActivity a;

    private void ouvre() {
        a = (MainActivity) ins.startActivitySync(new Intent(ins.getTargetContext(), MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
    }
    private String js(String code) throws Exception {
        String[] r = new String[1];
        CountDownLatch fini = new CountDownLatch(1);
        ins.runOnMainSync(() -> a.web.evaluateJavascript(code, v -> { r[0] = v; fini.countDown(); }));
        assertTrue("sans réponse : " + code, fini.await(30, TimeUnit.SECONDS));
        return r[0];
    }
    private void attend(String condition, int secondes) throws Exception {
        for (int i = 0; i < secondes * 4; i++) { if ("true".equals(js("!!(" + condition + ")"))) return; Thread.sleep(250); }
        photo("echec");
        fail("jamais vrai : " + condition + " ; texte : " + js("document.body.innerText.slice(0,900)"));
    }
    private void photo(String nom) throws Exception {
        Thread.sleep(700);
        File d = new File(ins.getTargetContext().getExternalFilesDir(null), "captures");
        d.mkdirs();
        try (FileOutputStream o = new FileOutputStream(new File(d, nom + ".png"))) { ins.getUiAutomation().takeScreenshot().compress(Bitmap.CompressFormat.PNG, 90, o); }
    }
    private static String clic(String id) { return "document.getElementById('" + id + "').click()"; }
    private static String mets(String id, String v) { return "(e=>{e.value='" + v + "';for(const t of['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))})(document.getElementById('" + id + "'))"; }

    @Test public void parcours() throws Exception {
        Context c = ins.getTargetContext();
        c.deleteDatabase("vinyles.db");
        ouvre();
        attend("document.getElementById('ht')?.textContent==='Pose ton premier disque'", 60);
        attend("[...document.fonts].some(f=>f.family==='Gabarito'&&f.status==='loaded')", 10);
        photo("1-vide");
        js(clic("add"));
        js(mets("f-artist", "Air")); js(mets("f-title", "Moon Safari")); js(mets("f-owner", "À ma copine"));
        assertNotEquals("la fiche doit avoir un fond", "\"rgba(0, 0, 0, 0)\"", js("getComputedStyle(document.getElementById('dform')).backgroundColor"));
        photo("2-fiche");
        js(clic("save"));
        attend("document.getElementById('cnt').textContent==='1 disque'", 10);
        // Nouvelle étiquette, sur un souhait.
        js(clic("add"));
        js(mets("f-title", "Zombie")); js(mets("f-list", "envies")); js(mets("f-owner", "+")); js(mets("f-other", "Mes parents"));
        js(clic("save"));
        attend("!document.getElementById('dform').open", 10);
        photo("3-collection");

        ins.runOnMainSync(() -> a.finish());
        ouvre();
        attend("document.getElementById('cnt')?.textContent==='1 disque'", 30);
        assertEquals("[\"À ma copine\"]", js("[...document.querySelectorAll('.card span:not(.cov)')].map(x=>x.textContent).filter(x=>x.startsWith('À'))"));
        js("location.hash='#envies'");
        attend("document.querySelector('.card strong')?.textContent==='Zombie'", 10);
        // Retour : la fiche se ferme, puis on revient à la collection.
        js("document.querySelector('.card').click()");
        attend("document.getElementById('ddet').open", 5);
        ins.runOnMainSync(() -> a.onBackPressed());
        attend("!document.getElementById('ddet').open", 5);
        ins.runOnMainSync(() -> a.onBackPressed());
        attend("location.hash==='#collection'", 5);
        js("location.hash='#chiffres'");
        attend("!document.getElementById('vsav').hidden", 5);
        photo("4-chiffres");
    }

    @Test public void catalogueEtPochette() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js(clic("add"));
        js("(e=>{e.value='daft punk discovry';e.dispatchEvent(new Event('input'))})(document.getElementById('look'))");
        attend("document.querySelectorAll('#found button').length", 90);
        assertEquals("\"Discovery\"", js("document.querySelector('#found strong').textContent"));
        attend("document.querySelector('#found img')?.naturalWidth>0", 30);
        photo("5-resultats");
        js("document.querySelector('#found button').click()");
        attend("document.getElementById('ph').textContent.startsWith('Fiche remplie')", 90);
        assertEquals("\"2001\"", js("document.getElementById('f-year').value"));
        attend("document.querySelector('#pv img')?.naturalWidth>0", 5);
        photo("6-remplie");
        js(clic("save"));
        attend("[...document.querySelectorAll('.card img')].some(i=>i.src.includes('/_blob/')&&i.naturalWidth>0)", 15);
        photo("7-pochette");
    }

    /** Un vrai code-barres de vinyle absent de MusicBrainz : l'autre base donne son nom, puis on retrouve l'album et sa pochette. */
    @Test public void codeAbsentDuCatalogue() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js("window.res=null;claude.use('catalogue').then(async c=>{const r=await c.code('602577587924');res={nom:r.nom,f:r.trouves[0]};const d=await c.details(r.trouves[0]);res.d={...d,photo:d.photo&&d.photo.size};res.fin=1}).catch(e=>res={fin:1,ko:String(e.message||e)})");
        attend("window.res&&res.fin", 150);
        String r = js("JSON.stringify(res)");
        android.util.Log.i("chromium", "CONSOLE code " + r);
        if (r.contains("ko")) {
            // La base des codes-barres limite le nombre de demandes par adresse, et celle de GitHub Actions est partagée : on ne juge l'appli que si la base répond.
            js("window.upc=null;(a=>window.natifRepond=(n,v)=>n==='upc'?upc=v?'oui':'non':a(n,v))(window.natifRepond);VinylesNatif.va('upc','https://api.upcitemdb.com/prod/trial/lookup?upc=602577587924')");
            attend("window.upc", 60);
            org.junit.Assume.assumeTrue("la base des codes-barres refuse de répondre", "\"oui\"".equals(js("upc")));
        }
        assertTrue(r, r.contains("Death Race") && r.toLowerCase().contains("juice"));
        assertEquals(r, "true", js("res.d.photo>5000"));
        js("window.res=null;claude.use('catalogue').then(async c=>{res=[(await c.pochette('Juice WRLD','Death Race for Love'))?.size>5000,(await c.pochette('Zzqx Inconnu','Disque qui n existe pas'))===null]}).catch(e=>res=String(e.message||e))");
        attend("window.res", 150);
        assertEquals("[true,true]", js("res"));
    }

    /** Un disque saisi à la main reçoit sa pochette tout seul. */
    @Test public void pochetteToutSeule() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js(clic("add"));
        js(mets("f-artist", "Juice Wrld")); js(mets("f-title", "Death race for love"));
        js(clic("save"));
        attend("[...document.querySelectorAll('.card')].some(c=>c.textContent.includes('Death race')&&c.querySelector('img')?.naturalWidth>0)", 120);
        photo("8-toute-seule");
    }

    /** Titre seul, le cas qui échouait souvent. Cinq recherches de suite doivent répondre, même si un catalogue est débordé. */
    @Test public void rechercheQuiRepond() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js("window.res=null;claude.use('catalogue').then(async c=>{const o=[];for(const q of['toxicity','Toxicity','juice world death race','nevermind nirvana','toxicity system of a down']){const t=Date.now(),D=await c.chercher(q).catch(e=>String(e.message)),n=L=>L.slice?.(0,3).map?.(f=>f.title+' / '+f.artist+(f.groupe?'':' (secours)'))||L,t1=Date.now()-t;o.push([q,t1,n(D.suite&&await D.suite||D),n(D)])}res=o})");
        attend("window.res", 280);
        String r = js("JSON.stringify(res)");
        android.util.Log.i("chromium", "CONSOLE recherches " + r);
        assertEquals(r, "true", js("res.every(x=>Array.isArray(x[2])&&x[2].length>0)&&res[0][2].some(x=>/system of a down/i.test(x))&&/^nevermind/i.test(res[3][2][0])&&/^toxicity/i.test(res[4][2][0])"));
        js("window.itu=null;VinylesNatif.va('itu','https://itunes.apple.com/search?term=toxicity&entity=album&country=FR&limit=3');const ancien=window.natifRepond;window.natifRepond=(n,v)=>n==='itu'?itu=v?'oui':'non':ancien(n,v)");
        attend("window.itu", 40);
        assertEquals("le catalogue de secours répond", "\"oui\"", js("itu"));
    }

    /** Changer la pochette d'un disque enregistré en la choisissant parmi celles trouvées en ligne. */
    @Test public void choisitUnePochette() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js(clic("add"));
        js(mets("f-artist", "System of a Down")); js(mets("f-title", "Toxicity"));
        js(clic("pick"));
        attend("[...document.querySelectorAll('#cg img')].some(i=>i.naturalWidth>0)", 60);
        Thread.sleep(3000);
        photo("9-choix");
        js("document.querySelector('#cg button').click()");
        attend("!document.getElementById('dcov').open&&document.querySelector('#pv img')?.naturalWidth>0", 60);
        photo("9-fiche");
        js(clic("save"));
        attend("[...document.querySelectorAll('.card')].some(c=>c.textContent.includes('Toxicity')&&c.querySelector('img')?.src.includes('/_blob/'))", 20);
    }

    /** Un disque enregistré reçoit ses morceaux tout seul, et on le retrouve par le nom de l'un d'eux. */
    @Test public void morceaux() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js("window.res=null;claude.use('catalogue').then(async c=>{const o=[];for(const[artiste,titre]of[['Daft Punk','Discovery'],['Juice WRLD','Death Race for Love'],['Zzqx Inconnu','Disque qui n existe pas']])o.push(await c.morceaux({artiste,titre}).catch(e=>'ko '+e.message));res=o})");
        attend("window.res", 240);
        String r = js("JSON.stringify(res.map(L=>Array.isArray(L)?L.map(t=>t.s+' '+t.t+' '+t.d).join(' | '):L))");
        android.util.Log.i("chromium", "CONSOLE morceaux " + r);
        assertTrue(r, r.contains("One More Time") && r.contains("Veridis Quo") && r.contains("Robbery") && r.contains("Ring Ring"));
        js(clic("add"));
        js(mets("f-artist", "Daft Punk")); js(mets("f-title", "Homework"));
        js(clic("save"));
        attend("(e=>{e.value='around the world';e.dispatchEvent(new Event('input'));return [...document.querySelectorAll('.card')].some(c=>c.textContent.includes('Homework')&&c.querySelector('.song'))})(document.getElementById('q'))", 240);
        photo("10-recherche");
        js("[...document.querySelectorAll('.card')].find(c=>c.textContent.includes('Homework')).click()");
        attend("document.querySelectorAll('.trk li').length>10", 10);
        js("document.querySelector('.trk').scrollIntoView()");
        photo("10-morceaux");
    }

    /** L'écran Chiffres dit la version ; relancer recharge la page sans fermer l'appli ni toucher aux disques. */
    @Test public void versionEtRelance() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js("location.hash='#chiffres'");
        attend("/version \\d+/.test(document.getElementById('ver').textContent)", 60);
        photo("11-version");
        js("window.avant=1;document.getElementById('vver').scrollIntoView();claude.use('version').then(v=>v.relancer())");
        Thread.sleep(1500);
        attend("!window.avant&&document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js("window.res=null;claude.use('version').then(v=>v.lire()).then(v=>res=v)");
        attend("window.res", 60);
        assertEquals("true", js("res.apk===" + BuildConfig.VERSION_CODE + "&&res.page>0&&!res.prete"));
    }

    /** Les vrais vinyles d'un artiste, une envie ajoutée depuis la liste, puis la collection affichée en liste. */
    @Test public void vinylesParArtiste() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js("location.hash='#envies'");
        attend("[...document.querySelectorAll('#void button')].some(b=>b.textContent==='Chercher par artiste')", 20);
        js("[...document.querySelectorAll('#void button')].find(b=>b.textContent==='Chercher par artiste').click()");
        js("(e=>{e.value='daft punk';e.dispatchEvent(new Event('input'))})(document.getElementById('aq'))");
        attend("[...document.querySelectorAll('.alb strong')].some(x=>x.textContent==='Discovery')&&/^Daft Punk.* vinyles?/.test(document.getElementById('as').textContent)", 280);
        photo("12-artiste");
        js("[...document.querySelectorAll('.alb')].find(x=>x.querySelector('strong').textContent==='Discovery').querySelector('button').click()");
        attend("['Fnac','Discogs','eBay'].every(n=>[...document.querySelectorAll('.alb .act button')].some(b=>b.textContent===n))", 10);
        js("[...document.querySelectorAll('.alb button')].find(b=>b.textContent==='Ajouter à mes envies').click()");
        attend("[...document.querySelectorAll('.alb')].some(x=>x.textContent.includes('Discovery')&&x.textContent.includes('Dans tes envies'))", 20);
        js("document.querySelector('.alb [aria-expanded=true]').scrollIntoView()");
        photo("13-envie");
        js("document.getElementById('dart').close()");
        attend("[...document.querySelectorAll('.card')].some(c=>c.textContent.includes('Discovery')&&c.querySelector('img')?.naturalWidth>0)", 200);
        js("document.getElementById('mode').click()");
        attend("document.getElementById('wall').classList.contains('rows')&&localStorage.getItem('vue')==='liste'", 10);
        photo("14-liste");
        js("document.getElementById('mode').click()");
    }

    /** Les idées viennent des artistes déjà présents et des grands albums du même genre. */
    @Test public void ideesDeDisques() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js(clic("add")); js(mets("f-artist", "Daft Punk")); js(mets("f-title", "Homework")); js(mets("f-genre", "Électro")); js(clic("save"));
        attend("[...document.querySelectorAll('.card')].some(c=>c.textContent.includes('Homework'))", 20);
        js("location.hash='#idees'");
        attend("document.querySelectorAll('#ib .alb').length===8&&/Électro, comme/.test(document.getElementById('ib').textContent)", 30);
        attend("[...document.querySelectorAll('#ia .alb')].some(x=>x.textContent.includes('Tu as'))", 300);
        assertEquals("false", js("[...document.querySelectorAll('#ia .alb strong')].some(x=>x.textContent==='Homework')"));
        photo("15-idees");
        js("document.querySelector('#ib .alb button').click()");
        js("window.nom=document.querySelector('#ib .alb strong').textContent;[...document.querySelectorAll('#ib button')].find(b=>b.textContent==='Pas pour moi').click()");
        attend("![...document.querySelectorAll('#ib .alb strong')].some(x=>x.textContent===nom)", 10);
        js("location.hash='#collection'");
    }

    /** Sans scanner : une référence imprimée, puis un code-barres, écrits à la main avec le vrai catalogue. */
    @Test public void codeTape() throws Exception {
        ouvre();
        attend("document.getElementById('add')&&!document.getElementById('add').hidden", 60);
        js(clic("add"));
        js("(e=>{e.value='SHVL 804';e.dispatchEvent(new Event('input'))})(document.getElementById('look'))");
        attend("/Dark Side of the Moon/.test(document.querySelector('#found:not([hidden]) button')?.textContent)", 120);
        photo("16-reference");
        js("(e=>{e.value='5 099902 987613';e.dispatchEvent(new Event('input'))})(document.getElementById('look'))");
        attend("document.getElementById('f-ref').value==='5099902987613'&&/Touche/.test(document.getElementById('lk').textContent)&&/Dark Side of the Moon/.test(document.querySelector('#found:not([hidden]) button')?.textContent)", 120);
        js("window.res=null;claude.use('catalogue').then(c=>c.code('198704182327')).then(r=>res=JSON.stringify(r),e=>res='ko '+e.message)");
        attend("window.res", 120);
        android.util.Log.i("chromium", "CONSOLE arcane " + js("res"));
        js("document.getElementById('dform').close()");
    }
}
