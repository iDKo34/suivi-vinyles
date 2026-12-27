// Ouvre la page dans Chromium avec un faux téléphone et de faux catalogues, vérifie les gestes courants et enregistre des captures.
// Usage : NODE_PATH=$(npm root -g) node outils/apercu.js [dossier des captures]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const WEB = path.join(__dirname, '..', 'web'), SORTIE = process.argv[2] || path.join(require('os').tmpdir(), 'mes-vinyles');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json' };
const IMAGE = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#2340d9"/><circle cx="4.5" cy="4.5" r="3" fill="#ffd3da"/></svg>');

/** Remplace le pont Java. S'exécute dans la page. */
function fauxTelephone() {
  const D = new Map(JSON.parse(localStorage.disques || '[]')), garde = () => { localStorage.disques = JSON.stringify([...D]); };
  const album = (id, title, date, type = 'Album', secondaires = [], format = '12" Vinyl') => ({ id: 'r' + id + date, title, date, status: 'Official', 'artist-credit': [{ name: 'Air' }], 'label-info': [{ label: { name: 'Source' } }], media: [{ format }], 'release-group': { id, title, 'primary-type': type, 'secondary-types': secondaires, 'first-release-date': date } });
  const AIR = [album('g1', 'Moon Safari', '1998'), album('g1', 'Moon Safari', '2015'), album('g2', 'Premiers symptômes', '1997', 'EP'), album('g3', 'Talkie Walkie', '2004'), album('g4', 'Live à Paris', '2016', 'Album', ['Live']), album('g5', 'Pocket Symphony', '2007', 'Album', [], 'CD')];
  const reponse = u => {
    if (/version\.json/.test(u)) return { version: 1, dernierApk: 99 };
    if (/itunes/.test(u)) return { results: /air|safari/i.test(u) ? ['Moon Safari', 'Love 2'].map((t, i) => ({ collectionName: t, collectionId: i + 1, artistId: 7, artistName: 'Air', artworkUrl100: 'https://is1-ssl.mzstatic.com/a/100x100bb.jpg', releaseDate: '1998', primaryGenreName: 'Electronic' })) : [] };
    if (/\/2\/url/.test(u)) return { urls: [{ relations: [{ artist: { id: 'a1', name: 'Air', disambiguation: 'French band' } }] }] };
    if (/\/2\/artist/.test(u)) return { artists: [{ id: 'a1', name: 'Air', score: 100, disambiguation: 'French band' }, { id: 'a2', name: 'Air', score: 84, disambiguation: 'US jazz trio' }, { id: 'a3', name: 'Air Supply', score: 82 }] };
    if (/release-group\?artist/.test(u)) return { 'release-group-count': 1, 'release-groups': [AIR[0]['release-group']] };
    if (/catno/.test(u)) return { releases: [{ ...AIR[0], country: 'FR', 'label-info': [{ 'catalog-number': 'V 2848', label: { name: 'Source' } }] }] };
    if (/barcode/.test(u)) return { releases: /724384497828/.test(u) ? [AIR[0]] : [] };
    if (/upcitemdb/.test(u)) return {};
    if (/release-group\/\?/.test(u)) return { 'release-groups': /safari/i.test(u) ? [{ ...AIR[0]['release-group'], 'artist-credit': [{ name: 'Air' }], count: 30 }] : [] };
    if (/inc=recordings/.test(u)) return { media: [{ format: '12" Vinyl', tracks: [{ number: 'A1', title: 'La femme d’argent', length: 430000 }, { number: 'B1', title: 'All I Need', length: 268000 }] }] };
    if (/\/2\/release\?/.test(u)) return { 'release-count': AIR.length, releases: AIR };
    return { id: 'g1', 'first-release-date': '1998', genres: [{ name: 'downtempo', count: 5 }] };
  };
  window.VinylesNatif = {
    vivante() { }, version: () => 1, apk: () => 99, cherche: n => natifRepond(n, '1'), relance() { }, telecharge() { }, laisse() { }, vibre() { }, lien(u) { window.ouvert = u; },
    tout: () => JSON.stringify([...D]), pose: (i, c) => { D.set(i, JSON.parse(c)); garde(); return true; }, retire: i => { D.delete(i); garde(); }, photo: () => true, oubliePhoto() { },
    sauvegarde: n => natifRepond(n, 'ok'), restaure: n => natifRepond(n, 'non'),
    va: (n, u) => setTimeout(() => natifRepond(n, /mzstatic|coverart/.test(u) ? null : btoa(unescape(encodeURIComponent(JSON.stringify(reponse(u)))))), 40),
  };
}

(async () => {
  fs.mkdirSync(SORTIE, { recursive: true });
  const nav = await chromium.launch(), page = await nav.newPage({ viewport: { width: 393, height: 800 } }), fautes = [];
  page.setDefaultTimeout(15000); page.on('pageerror', e => fautes.push(e.message));
  await page.addInitScript(fauxTelephone);
  await page.route('**/*', r => {
    const u = new URL(r.request().url()), f = path.join(WEB, u.pathname);
    if (/mzstatic|coverart/.test(u.host)) return r.fulfill({ body: IMAGE, contentType: 'image/svg+xml' });
    if (u.host !== 'appassets.androidplatform.net' || !f.startsWith(WEB) || !fs.existsSync(f)) return r.fulfill({ status: 404 });
    // Même remplacement que dans l'APK : polices embarquées et pont natif.
    const corps = f.endsWith('.html') ? fs.readFileSync(f, 'utf8').replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, '<link rel="stylesheet" href="natif.css"><script src="natif.js"></script>') : fs.readFileSync(f);
    return r.fulfill({ body: corps, contentType: TYPES[f.split('.').pop()] || 'application/octet-stream' });
  });
  let n = 0; const photo = async nom => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(SORTIE, `${String(++n).padStart(2, '0')}-${nom}.png`) }); };
  const verifie = (quoi, ok) => { console.log(ok ? 'ok ' : 'KO ', quoi); if (!ok) fautes.push(quoi); };
  const texte = s => page.innerText(s), onglet = nom => page.click(`nav >> text=${nom}`);

  await page.goto('https://appassets.androidplatform.net/index.html'); await photo('vide');
  await page.click('#add'); await page.fill('#look', 'moon safari air'); await page.click('#found button >> nth=0');
  await page.waitForFunction(() => /Fiche remplie/.test(document.getElementById('ph').textContent)); await photo('fiche');
  await page.click('#save'); await page.waitForSelector('.card'); verifie('disque ajouté', /Moon Safari/.test(await texte('#wall')));
  await page.click('#mode'); await photo('liste'); verifie('vue en liste', await page.locator('#wall.rows').count() === 1);
  await page.waitForFunction(() => JSON.parse(localStorage.disques)[0][1].tracks?.length === 2); await page.fill('#q', 'femme d argent'); verifie('trouvé par un morceau', /Moon Safari/.test(await texte('#wall'))); await page.fill('#q', '');
  await page.click('.card'); await photo('detail'); await page.click('.lk');
  await page.waitForFunction(() => /4 vinyles/.test(document.getElementById('as').textContent)); await photo('artiste');
  verifie('vrais homonymes seulement', /jazz trio/.test(await texte('#ao')) && !/Supply/.test(await texte('#ao')));
  verifie('CD exclu', !/Pocket Symphony/.test(await texte('#al'))); verifie('disque reconnu', /Dans ta collection/.test(await texte('#al')));
  await page.click('.alb:has-text("Talkie Walkie") >> button >> nth=0'); await page.click('#al >> text=Discogs'); verifie('boutique', /discogs.*Talkie/.test(await page.evaluate(() => window.ouvert)));
  await page.selectOption('#al .who1', 'À ma copine'); await photo('pour-qui'); await page.click('#al >> text=Ajouter aux envies'); await page.waitForFunction(() => /Dans tes envies/.test(document.getElementById('al').textContent));
  await page.click('#dart .x'); await page.click('#ddet .x'); await onglet('Envies'); await photo('envies'); verifie('envie ajoutée', /Talkie Walkie/.test(await texte('#wall'))); verifie('envie de sa copine', /À ma copine/.test(await texte('#wall')));
  await page.click('.card:has-text("Talkie")'); await photo('envie'); await page.selectOption('#det .who1', 'À nous deux'); await page.waitForFunction(() => /À nous deux/.test(document.getElementById('wall').textContent)); verifie('envie passée à nous deux', true); await page.click('#ddet .x');
  await page.click('#add'); await page.fill('#look', 'v2848'); await page.waitForSelector('#found button'); await photo('reference'); verifie('trouvé par sa référence', /V 2848/.test(await texte('#found button >> nth=0')));
  await page.fill('#look', '7 24384 49782 8'); await page.waitForFunction(() => document.querySelectorAll('#found button').length === 1); verifie('trouvé par un code tapé', /Moon Safari/.test(await texte('#found')));
  await page.fill('#look', '198704182327'); await page.waitForFunction(() => /Aucun catalogue/.test(document.getElementById('lk').textContent)); await photo('code-inconnu');
  await page.fill('#f-title', 'Arcane'); await page.click('#save'); await page.waitForSelector('.card:has-text("Arcane")'); await page.click('#add'); await page.fill('#look', '198704182327'); await page.waitForFunction(() => /déjà celui/.test(document.getElementById('lk').textContent)); verifie('code reconnu ensuite', true); await page.click('#dform .x');
  await onglet('Idées'); await page.waitForSelector('#ib .alb'); await photo('idees'); verifie('huit idées', await page.locator('#ib .alb').count() === 8);
  await onglet('Chiffres'); await photo('chiffres');
  await page.emulateMedia({ colorScheme: 'dark' }); await onglet('Collection'); await photo('sombre');
  verifie('pas de débordement', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await nav.close(); console.log(fautes.length ? 'Échecs : ' + fautes.join(' ; ') : 'Tout passe. Captures : ' + SORTIE); process.exit(fautes.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
