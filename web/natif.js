// Pont entre la page et l'appli Android : base, photos, sauvegarde, catalogue et caméra, offerts à la page par `claude.use(nom)`.
{
const N = window.VinylesNatif;
const attente = new Map(); let num = 0;
/** Appelle le natif, qui répond par natifRepond(numéro, valeur). `null` = échec ou annulation. */
const demande = f => new Promise(ok => { const n = String(++num); attente.set(n, ok); f(n); });
window.natifRepond = (n, v) => { attente.get(n)?.(v); attente.delete(n); };
const refus = code => { throw { code, message: code }; };

/* ---------- disques : une ligne SQLite par disque ---------- */
const lignes = new Map(), abonnes = new Set(); let prevu = false;
const gele = (id, d) => ({ id, exists: true, data: () => d, metadata: { fromCache: false, hasPendingWrites: false } });
const relire = () => { lignes.clear(); for (const [id, d] of JSON.parse(N.tout())) lignes.set(id, gele(id, d)); diffuse(); };
function diffuse() {
  if (prevu) return; prevu = true;
  setTimeout(() => { prevu = false; const q = { docs: [...lignes.values()], metadata: { fromCache: false } }; abonnes.forEach(f => f(q)); }, 0);
}
const pose = (id, d) => { if (!N.pose(id, JSON.stringify(d))) refus('quota_exceeded'); lignes.set(id, gele(id, d)); diffuse(); };
const doc = (id = crypto.randomUUID()) => ({
  id,
  set: async d => pose(id, structuredClone(d)),
  update: async d => { const o = lignes.get(id); if (!o) refus('unavailable'); pose(id, { ...o.data(), ...structuredClone(d) }); },
  delete: async () => { N.retire(id); lignes.delete(id); diffuse(); },
});
// Le premier affichage de la liste confirme à l'appli que cette version de la page marche.
let dite = false;
const affiche = f => q => { f(q); if (!dite) { dite = true; N.vivante(); } };
const db = { collection: () => ({ doc, onSnapshot(g) { const f = affiche(g); abonnes.add(f); relire(); return () => abonnes.delete(f); } }) };

/* ---------- photos ---------- */
const enTexte = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = ko; r.readAsDataURL(b); });
const enBlob = (b64, type) => new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type });
const assets = {
  upload: async b => { const id = crypto.randomUUID().replaceAll('-', ''); if (!N.photo(id, await enTexte(b))) refus('quota_or_state'); return { id, url: '/_blob/' + id }; },
  delete: async id => { N.oubliePhoto(id); return { deleted: true }; },
};
const sauvegarde = {
  ecrire: () => demande(n => N.sauvegarde(n)),
  relire: async () => { const r = await demande(n => N.restaure(n)); if (/^\d+$/.test(r)) relire(); return r; },
};

/* ---------- catalogue MusicBrainz et pochettes Cover Art Archive ---------- */
/* MusicBrainz n'accepte qu'une demande par seconde : elles font la queue, et celles que la personne attend passent devant.
   `signal` abandonne une demande devenue inutile, pour ne pas ralentir la suivante. */
const file = []; let dernier = 0, minuteur = 0;
const envoie = (url, signal) => new Promise(ok => {
  if (signal?.aborted) return ok(null);
  const n = String(++num); attente.set(n, ok); N.va(n, url);
  signal?.addEventListener('abort', () => { if (attente.delete(n)) { N.laisse?.(n); ok(null); } }, { once: true });
});
function avance() {
  if (minuteur) return;
  while (file[0]?.signal?.aborted) file.shift().ok(null);
  if (!file.length) return;
  minuteur = setTimeout(() => {
    minuteur = 0; while (file[0]?.signal?.aborted) file.shift().ok(null);
    const f = file.shift(); if (!f) return;
    dernier = Date.now(); envoie(f.url, f.signal).then(f.ok); avance();
  }, Math.max(0, dernier + 1050 - Date.now()));
}
function appel(url, { signal, presse } = {}) {
  if (!url.includes('//musicbrainz')) return envoie(url, signal);
  return new Promise(ok => { const f = { url, signal, presse, ok }; if (presse) { const i = file.findIndex(x => !x.presse); file.splice(i < 0 ? file.length : i, 0, f); } else file.push(f); avance(); });
}
/** Garde les dernières réponses, pour ne pas redemander la même chose. Un échec n'est pas gardé. */
const memoire = (f, max = 80) => { const M = new Map(); return (k, ...a) => { if (!M.has(k)) { const p = f(k, ...a); M.set(k, p); p.catch(() => M.delete(k)); if (M.size > max) M.delete(M.keys().next().value); } return M.get(k); }; };
const mb = async (chemin, p, options) => {
  const url = 'https://musicbrainz.org/ws/2/' + chemin + '?' + new URLSearchParams({ ...p, fmt: 'json' });
  const r = await appel(url, options); // le natif insiste déjà quand le serveur est débordé
  if (!r) refus('reseau');
  return JSON.parse(new TextDecoder().decode(await enBlob(r, '').arrayBuffer()));
};
const vinyle = r => (r.media || []).some(m => /vinyl/i.test(m.format || ''));
const formatDe = (r, t = r['release-group']?.['primary-type']) => {
  const m = (r.media || []).filter(x => /vinyl/i.test(x.format || '')), f = m[0]?.format || '';
  if (m.length > 3) return 'Coffret';
  if (/7"/.test(f)) return '45 tours';
  if (/10"/.test(f)) return '10"';
  if (t === 'EP') return 'EP';
  if (t === 'Single') return 'Maxi 12"';
  return m.length === 2 ? 'Double LP' : 'LP';
};
const credit = r => (r['artist-credit'] || []).map(a => (a.name || a.artist?.name || '') + (a.joinphrase || '')).join('');
const pochetteDe = (sorte, id, taille) => `https://coverartarchive.org/${sorte}/${id}/front-${taille}`;
/** Un pressage précis, trouvé par son code-barres. */
const fiche = r => ({
  id: r.id, groupe: r['release-group']?.id || '', artist: credit(r), title: r.title || '',
  year: (r.date || '').slice(0, 4), label: r['label-info']?.find(l => l.label?.name)?.label.name || '', format: formatDe(r), vinyle: vinyle(r), pays: r.country || '', ref: r['label-info']?.find(l => l['catalog-number'] && !/^\[none\]$/i.test(l['catalog-number']))?.['catalog-number'] || '',
  vignettes: [pochetteDe('release', r.id, 250), ...(r['release-group']?.id ? [pochetteDe('release-group', r['release-group'].id, 250)] : [])],
});
/** Les pressages vinyles d'abord, sans répéter deux fiches identiques. */
const range = L => { const vus = new Set(); return L.map(fiche).sort((a, b) => b.vinyle - a.vinyle).filter(f => { const k = [f.artist, f.title, f.year, f.label, f.vinyle].join('|').toLowerCase(); return !vus.has(k) && vus.add(k); }).slice(0, 15); };
/* Recherche libre : chaque mot peut être dans l'artiste ou le titre, avec une ou deux lettres fausses. */
const simple = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/ß/g, 'ss');
const mots = s => simple(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const VIDES = new Set(['the', 'a', 'an', 'of', 'and', 'le', 'la', 'les', 'l', 'd', 'de', 'du', 'des', 'et', 'un', 'une', 'vinyle', 'vinyl', 'lp']);
const utiles = s => { const m = mots(s), u = m.filter(x => !VIDES.has(x)); return u.length ? u : m; };
const fautes = m => m.length < 3 ? 0 : m.length < 7 ? 1 : 2;
/** Nombre de lettres à changer pour passer de `a` à `b`, abandonné au-delà de `max`. */
function ecart(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let avant2 = [], avant = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const l = [i];
    for (let j = 1; j <= b.length; j++) {
      l[j] = Math.min(avant[j] + 1, l[j - 1] + 1, avant[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) l[j] = Math.min(l[j], avant2[j - 2] + 1);
    }
    if (Math.min(...l) > max) return max + 1;
    avant2 = avant; avant = l;
  }
  return avant[b.length];
}
/** 1 si le mot y est, un peu moins s'il est incomplet ou mal écrit, 0 sinon. */
const presence = (m, L) => { let n = 0; for (const x of L) n = Math.max(n, x === m ? 1 : m.length > 1 && x.startsWith(m) ? .85 : ecart(m, x, fautes(m)) <= fautes(m) ? .7 : 0); return n; };
const requete = (M, lien) => M.map(m => { const f = fautes(m); return '(' + ['releasegroup', 'artist'].flatMap(c => [`${c}:"${m}"^3`, ...(m.length > 2 ? [`${c}:${m}*^2`] : []), ...(f ? [`${c}:${m}~${f}`] : [])]).join(' OR ') + ')'; }).join(lien);
const SORTES = { Compilation: 'compilation', Live: 'concert', Remix: 'remix', Soundtrack: 'bande originale', Demo: 'démos' };
/** Note d'un album pour les mots cherchés. `part` : part des mots retrouvés. `sorties` : nombre d'éditions, donc à quel point il est connu. */
function noter(M, titre, artiste, sorties, type, special) {
  const T = mots(titre), tout = [...T, ...mots(artiste)], P = M.map(m => presence(m, tout));
  const enTrop = T.filter(t => !VIDES.has(t) && !presence(t, M)).length;
  // Un album cherché par son seul artiste ne doit pas perdre de points pour son titre.
  const parTitre = M.some(m => presence(m, T) > .6);
  return { part: P.filter(Boolean).length / M.length, note: 2 * P.reduce((a, b) => a + b, 0) / M.length + Math.log2(1 + sorties) * .13 - (parTitre ? Math.min(.5, enTrop * .12) : 0)
    + (type === 'Album' ? .2 : type === 'EP' ? 0 : -.15) - (special ? .4 : 0) };
}
/** Les albums connus et bien orthographiés d'abord ; concerts, démos et remix ensuite. */
function classe(L, M, combien = 20) {
  const vus = new Set();
  return L.map(g => ({ g, ...noter(M, g.title, credit(g), g.count || 1, g['primary-type'], (g['secondary-types'] || []).some(x => x !== 'Soundtrack')) })).filter(x => x.part >= .6).sort((a, b) => b.note - a.note).map(({ g }) => ({
    id: '', groupe: g.id, artist: credit(g), title: g.title || '', year: (g['first-release-date'] || '').slice(0, 4), type: g['primary-type'] || '',
    sorte: (g['secondary-types'] || []).map(x => SORTES[x]).filter(Boolean)[0] || ({ Single: 'single', EP: 'EP' })[g['primary-type']] || 'album', vignettes: [pochetteDe('release-group', g.id, 250)],
  })).filter(f => { const k = [simple(f.artist), simple(f.title), f.year, f.type].join('|'); return !vus.has(k) && vus.add(k); }).slice(0, combien);
}
/** Deuxième catalogue (iTunes), quand MusicBrainz ne répond pas ou n'a pas l'image. */
const itunes = memoire(async texte => {
  // Bien des albums manquent dans une boutique et pas dans l'autre : on mêle les deux, dans leur ordre.
  const R = await Promise.all(['US', 'FR'].map(async pays => {
    const r = await appel('https://itunes.apple.com/search?' + new URLSearchParams({ term: texte, entity: 'album', country: pays, limit: 50 }));
    return r && (JSON.parse(new TextDecoder().decode(await enBlob(r, '').arrayBuffer())).results || []);
  }));
  if (!R.some(Boolean)) refus('reseau');
  const [A, B] = R.map(L => L || []), L = Array.from({ length: Math.max(A.length, B.length) }, (_, i) => [A[i], B[i]]).flat().filter(Boolean);
  return L.filter(a => a.collectionName && !/karaoke|tribute|in the style of|originally performed|made famous|performs\b|soundfont/i.test(a.collectionName + ' ' + a.artistName)).map(a => {
    const type = / - Single$/i.test(a.collectionName) ? 'Single' : / - EP$/i.test(a.collectionName) ? 'EP' : 'Album', art = t => (a.artworkUrl100 || '').replace(/\/100x100[^/]*$/, `/${t}x${t}bb.jpg`);
    return { id: '', groupe: '', artist: a.artistName || '', title: a.collectionName.replace(/ - (Single|EP)$/i, '').replace(/\s*[([][^)\]]*(deluxe|remaster|edition|édition|version|anniversary|expanded|bonus)[^)\]]*[)\]]/gi, '').trim(), year: (a.releaseDate || '').slice(0, 4), type, sorte: { Single: 'single', EP: 'EP' }[type] || 'album', genre: genreDe([{ name: a.primaryGenreName || '', count: 1 }]), album: a.collectionId, artisteId: a.artistId || 0, vignettes: a.artworkUrl100 ? [art(200)] : [], grande: a.artworkUrl100 ? art(600) : '' };
  });
});
const itunesClasse = (texte, M) => itunes(texte).then(L => L.map((f, i) => ({ f, ...noter(M, f.title, f.artist, 60 / (i + 1), f.type, false) })).filter(x => x.part >= .6).sort((a, b) => b.note - a.note));
const cle = f => simple(f.artist) + '|' + utiles(f.title).join(' ');
const sansDouble = L => { const vus = new Set(); return L.filter(f => !vus.has(cle(f)) && vus.add(cle(f))); };
/** Le disque a-t-il bien ce titre et cet artiste, à une faute de frappe près ? */
const meme = (f, artiste, titre) => { const T = utiles(titre).join(' '), max = T.length > 8 ? 2 : T.length > 4 ? 1 : 0; return ecart(T, utiles(f.title).join(' '), max) <= max && utiles(artiste).every(m => presence(m, mots(f.artist))); };
const albums = async (M, lien, options) => (await mb('release-group/', { query: requete(M, lien), limit: 60 }, options))['release-groups'] || [];
/* Le moteur de recherche de MusicBrainz est souvent débordé, pas le reste du site. On y entre donc aussi par le lien iTunes de l'artiste, puis on lit la liste de ses albums. */
const artisteParLien = memoire(async (cleNom, nom, o) => {
  const N = mots(nom).join(' '), f = (await itunes(nom)).find(f => f.artisteId && mots(f.artist).join(' ') === N); if (!f) return null;
  const i = f.artisteId, p = new URLSearchParams([...['us', 'fr'].flatMap(c => [`https://music.apple.com/${c}/artist/${i}`, `https://itunes.apple.com/${c}/artist/id${i}`]).map(u => ['resource', u]), ['inc', 'artist-rels'], ['fmt', 'json']]);
  const r = await appel('https://musicbrainz.org/ws/2/url?' + p, o); if (!r) refus('reseau');
  const j = JSON.parse(new TextDecoder().decode(await enBlob(r, '').arrayBuffer())), a = (j.urls || [j]).flatMap(u => u.relations || []).find(x => x.artist)?.artist;
  return a ? { id: a.id, nom: a.name, info: a.disambiguation || '' } : null;
});
const parLien = (nom, o) => artisteParLien(simple(nom), nom, o);
const albumsDe = memoire(async (id, o) => {
  const L = []; for (let n = 1, i = 0; i < Math.min(n, 500); i += 100) { const j = await mb('release-group', { artist: id, type: 'album|ep', limit: 100, offset: i }, o); n = j['release-group-count'] || 0; L.push(...(j['release-groups'] || [])); }
  return L;
});
/** L'album de MusicBrainz qui porte ce nom, ou ''. */
async function groupeDe(artiste, titre, o) {
  let panne = null;
  try {
    const a = await parLien(artiste, o), special = g => (g['secondary-types'] || []).length;
    const g = a && (await albumsDe(a.id, o)).filter(g => meme({ artist: artiste, title: g.title }, artiste, titre)).sort((x, y) => special(x) - special(y) || (y['primary-type'] === 'Album') - (x['primary-type'] === 'Album'))[0];
    if (g) return g.id;
  } catch (e) { panne = e; }
  const M = [...new Set([...utiles(artiste), ...utiles(titre)])].slice(0, 10);
  try { return classe(await albums(M, ' AND ', o), M, 50).find(f => meme(f, artiste, titre))?.groupe || ''; } catch (e) { throw panne || e; }
}
/** Pour un album, le pressage vinyle le plus ancien, ou à défaut la première sortie. */
const premier = L => [...L].sort((a, b) => vinyle(b) - vinyle(a) || (b.status === 'Official') - (a.status === 'Official') || (a.date || '9999').localeCompare(b.date || '9999'))[0];
const GENRES = [[/hip.?hop|rap\b|trap/, 'Hip-hop'], [/bande|soundtrack|score/, 'Bande originale'], [/chanson/, 'Chanson française'], [/metal/, 'Metal'], [/punk|hardcore/, 'Punk'], [/reggae|dub\b|ska\b|dancehall/, 'Reggae'], [/disco/, 'Disco'], [/funk/, 'Funk'], [/soul|r&b|motown/, 'Soul'], [/jazz|bop|swing/, 'Jazz'], [/blues/, 'Blues'], [/electro|house|techno|ambient|trip.?hop|downtempo|synth/, 'Électro'], [/classical|baroque|opera/, 'Classique'], [/afro|latin|bossa|samba|world/, 'Musiques du monde'], [/folk|country/, 'Folk'], [/rock|grunge|new wave|shoegaze/, 'Rock'], [/pop/, 'Pop']];
const genreDe = L => { for (const g of [...(L || [])].sort((a, b) => b.count - a.count)) { const t = GENRES.find(([r]) => r.test(g.name.toLowerCase())); if (t) return t[1]; } return ''; };
/** Nom d'un article d'après son code-barres, dans une base du commerce : elle connaît des vinyles absents de MusicBrainz. */
async function article(code) {
  const r = await appel('https://api.upcitemdb.com/prod/trial/lookup?upc=' + code);
  let t = ''; try { t = JSON.parse(new TextDecoder().decode(await enBlob(r, '').arrayBuffer())).items[0].title; } catch { return null; }
  return t ? nomArticle(t) : null;
}
/** « Juice Wrld - Death Race For Love (Vinyl) » → artiste, titre et format. */
function nomArticle(t) {
  const format = /\b7("|''| ?inch)/i.test(t) ? '45 tours' : /\b10("|''| ?inch)/i.test(t) ? '10"' : /\b2 ?x? ?-?lp\b|double (lp|vinyl)/i.test(t) ? 'Double LP' : /box ?set|\b[3-9] ?x? ?-?lp\b/i.test(t) ? 'Coffret' : '';
  const net = t.replace(/[([][^)\]]*(vinyl|lp|cd|explicit|edition|import|record|gram|inch|colou?red)[^)\]]*[)\]]/gi, ' ').replace(/\b(\d ?x? ?-?)?(lps?|vinyls?|vinyl records?|records?)\b(?=\W*$)/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–:,|/]+|[\s\-–:,|/]+$/g, '');
  const m = net.match(/^(.+?)\s*(?: [-–|] |: )\s*(.+)$/);
  return { artist: m ? m[1].trim() : '', title: (m ? m[2] : net).trim(), format };
}
const image = async (...urls) => { for (const u of urls) { const p = await appel(u); if (p) return enBlob(p, 'image/jpeg'); } return null; };
const pochetteSecours = async (artiste, titre) => { const L = await itunes(artiste + ' ' + titre).catch(() => []), f = L.find(f => f.grande && meme(f, artiste, titre)); return f ? image(f.grande) : null; };
/** Morceaux d'une édition : { t: titre, d: secondes, s: face }. La face vient des numéros « A1 », « B2 » des vinyles ; sinon elle manque. */
function morceauxDe(r) {
  const D = (r.media || []).filter(m => m.tracks?.length), P = [];
  if (!D.length) return null;
  let avant = 0; // chaque disque d'un coffret peut recommencer à la face A
  const faces = D.map(m => m.tracks.map(t => (String(t.number || '').match(/^([A-Z])[\d.-]*[a-z]?$/) || [])[1] || ''));
  const complet = faces.every(F => F.every(Boolean)), vues = new Set();
  D.forEach((m, i) => {
    const F = [...new Set(faces[i])], redite = complet && F.some(f => vues.has(f));
    m.tracks.forEach((t, j) => {
      const s = !complet ? '' : redite ? String.fromCharCode(65 + avant + F.indexOf(faces[i][j])) : faces[i][j];
      P.push({ t: t.title || t.recording?.title || '', d: Math.round((t.length || t.recording?.length || 0) / 1000), s });
    });
    if (complet) { F.forEach((f, k) => vues.add(redite ? String.fromCharCode(65 + avant + k) : f)); avant += Math.max(2, F.length); }
  });
  return P.filter(x => x.t).length ? P.filter(x => x.t) : null;
}
const morceauxItunes = async (artiste, titre) => {
  const f = (await itunes(artiste + ' ' + titre)).find(f => f.album && meme(f, artiste, titre)); if (!f) return null;
  for (const pays of ['US', 'FR']) {
    const r = await appel(`https://itunes.apple.com/lookup?id=${f.album}&entity=song&limit=200&country=${pays}`); if (!r) continue;
    const L = (JSON.parse(new TextDecoder().decode(await enBlob(r, '').arrayBuffer())).results || []).filter(x => x.wrapperType === 'track' && x.kind === 'song').sort((a, b) => a.discNumber - b.discNumber || a.trackNumber - b.trackNumber);
    if (L.length) return L.map(x => ({ t: x.trackName, d: Math.round((x.trackTimeMillis || 0) / 1000), s: '' }));
  }
  return null;
};
/* ---------- vinyles d'un artiste ---------- */
/** L'artiste demandé et ses homonymes : par un de ses disques s'il est connu du catalogue, sinon par son nom. */
async function artistes({ nom, groupe }, o) {
  if (groupe) {
    const g = await mb('release-group/' + groupe, { inc: 'artists' }, o).catch(() => null), a = g?.['artist-credit']?.[0]?.artist;
    if (a) return [{ id: a.id, nom: a.name, info: '' }];
  }
  const M = mots(nom); if (!M.length) return [];
  const flou = M.map(m => `artist:${m}` + (fautes(m) ? `~${fautes(m)}` : '')).join(' AND '), net = M.join(' ');
  const L = ((await mb('artist/', { query: `artist:"${net}"^4 OR alias:"${net}"^3 OR (${flou})`, limit: 12 }, o)).artists || []).map(a => ({ id: a.id, nom: a.name, info: a.disambiguation || '', note: a.score || 0, juste: mots(a.name).join(' ') === net }));
  // Un nom écrit exactement passe devant ; les autres doivent au moins ressembler à ce qui est tapé.
  return L.filter(a => a.juste || a.note > 80 || M.every(m => presence(m, mots(a.nom)))).sort((a, b) => b.juste - a.juste || b.note - a.note).slice(0, 6);
}
/** Ses albums et EP sortis en vinyle, un par album. `montre` reçoit la liste à chaque page. Rend { L, partiel }. */
async function vinylesDe(id, nom, montre, o) {
  const garde = 'artiste:' + id; try { const g = JSON.parse(localStorage.getItem(garde)); if (Date.now() - g.le < 2592e6) return montre(g.L), g; } catch { }
  const G = new Map(), MAX = 1200; let total = 1;
  const liste = () => [...G.values()].sort((a, b) => (a.year || '9999').localeCompare(b.year || '9999') || a.title.localeCompare(b.title));
  for (let i = 0; i < Math.min(total, MAX); i += 100) {
    let j; for (let essai = 0; !j; essai++) try { j = await mb('release', { artist: id, type: 'album|ep', status: 'official', inc: 'release-groups+media', limit: 100, offset: i }, o); } catch (e) { if (essai > 1 || o.signal?.aborted) throw e; }
    total = j['release-count'] || 0;
    for (const r of j.releases || []) {
      const g = r['release-group']; if (!g?.id || !vinyle(r)) continue;
      const an = (r.date || '').slice(0, 4), special = (g['secondary-types'] || []).find(x => x !== 'Soundtrack'), v = G.get(g.id);
      if (v) { v.editions++; if (an && (!v.year || an < v.year)) v.year = an; continue; }
      G.set(g.id, { id: '', groupe: g.id, artist: nom, title: g.title || r.title, year: (g['first-release-date'] || '').slice(0, 4) || an, type: g['primary-type'] || '', sorte: special ? SORTES[special] || 'version spéciale' : g['primary-type'] === 'EP' ? 'EP' : 'album', editions: 1, vinyle: true, vignettes: [pochetteDe('release-group', g.id, 250)] });
    }
    montre(liste());
  }
  const fin = { le: Date.now(), L: liste(), partiel: total > MAX };
  try { // une trentaine d'artistes au plus, les plus anciens s'effacent
    const K = Object.keys(localStorage).filter(k => k.startsWith('artiste:')).map(k => [JSON.parse(localStorage.getItem(k)).le, k]).sort((a, b) => a[0] - b[0]);
    for (const [, k] of K.slice(0, Math.max(0, K.length - 29))) localStorage.removeItem(k);
    localStorage.setItem(garde, JSON.stringify(fin));
  } catch { }
  return fin;
}
/** Les albums de MusicBrainz, avec l'image et le genre d'iTunes, bien plus rapides à venir, puis ce qu'iTunes est seul à connaître. */
function fusion(P, X) {
  const sorte = f => cle(f) + '|' + f.type, I = new Map(); for (const { f } of X) if (!I.has(sorte(f))) I.set(sorte(f), f);
  const L = P.map(p => { const a = I.get(sorte(p)); return a ? { ...p, vignettes: [...a.vignettes, ...p.vignettes], grande: a.grande, genre: a.genre } : p; }), deja = new Set(P.map(cle));
  const entiers = X.filter(x => x.part === 1), reste = sansDouble((P.length ? entiers : entiers.length ? entiers : X).map(x => x.f)).filter(f => !deja.has(cle(f)));
  return [...L, ...reste].slice(0, 25);
}
/** Une référence de disque, comme « SHVL 804 », « 88985422011 » ou « 7243 8 49606 1 6 » : au moins deux chiffres de suite et pas de vrai mot. */
const estReference = t => { const c = t.replace(/[^\p{L}\p{N}]/gu, ''); return c.length >= 4 && c.length <= 18 && /\d{2}/.test(c) && !/\p{L}{6}/u.test(t); };
/** Les pressages qui portent ce numéro. Le catalogue ignore les espaces et les majuscules. */
const parReference = async (t, o) => range((await mb('release/', { query: `catno:"${t.replace(/["\\]/g, '').trim()}"`, limit: 40 }, o)).releases || []);
let recherche = null, page = null; const trouves = new Map();
const catalogue = {
  /** Un disque du catalogue est-il celui-ci ? */
  meme,
  /** Vinyles d'un artiste ({ nom, groupe } ou { id, nom }). Appelle `montre({ artiste, autres, vinyles, autresAlbums, fini, partiel, panne })` à chaque avancée. */
  artiste: async (demande, montre) => {
    const etat = { artiste: null, autres: [], vinyles: [], autresAlbums: [], fini: false, partiel: false, panne: false };
    page?.abort(); const o = { signal: (page = new AbortController()).signal, presse: true };
    let boutique = [];
    const dit = () => {
      const T = new Set(etat.vinyles.map(f => utiles(f.title).join(' '))), I = new Map(boutique.map(f => [utiles(f.title).join(' '), f]));
      etat.vinyles = etat.vinyles.map(f => { const b = I.get(utiles(f.title).join(' ')); return b && !f.grande ? { ...f, grande: b.grande, genre: b.genre, vignettes: [...b.vignettes, ...f.vignettes] } : f; });
      etat.autresAlbums = sansDouble(boutique).filter(f => !T.has(utiles(f.title).join(' '))); montre({ ...etat });
    };
    // iTunes ne sait pas ce qui existe en vinyle, mais il connaît des albums absents de MusicBrainz et répond toujours.
    const deItunes = async nom => {
      const N = mots(nom).join(' ');
      boutique = (await itunes(nom).catch(() => [])).filter(f => f.type !== 'Single' && mots(f.artist).join(' ') === N && !/\b(live|remix(es|ed)?|instrumentals?|commentary)\b/i.test(f.title)).sort((a, b) => a.year.localeCompare(b.year)); dit();
    };
    const secours = demande.nom ? deItunes(demande.nom) : null;
    try {
      // Le plus rapide des deux chemins donne l'artiste ; la recherche apporte aussi les homonymes, même en retard.
      const cherche = demande.id ? Promise.resolve([demande]) : artistes(demande, o), nom = demande.nom || '';
      const trouve = p => p.then(a => a || Promise.reject('rien'));
      let a = await Promise.any([trouve(cherche.then(A => A[0])), ...(demande.id || demande.groupe ? [] : [trouve(parLien(nom, o))])]).catch(e => { if (e.errors?.every(x => x === 'rien')) return null; throw e; });
      cherche.then(A => { etat.autres = A.filter(x => x.id !== a?.id); if (etat.fini) dit(); }, () => {});
      if (a) {
        etat.artiste = { id: a.id, nom: a.nom, info: a.info || '' }; dit();
        // Nom mal écrit au départ : on redemande avec le bon.
        const encore = !secours || mots(a.nom).join(' ') !== mots(nom).join(' ') ? deItunes(a.nom) : null;
        etat.partiel = (await vinylesDe(a.id, a.nom, L => { etat.vinyles = L; dit(); }, o)).partiel;
        await encore;
      }
    } catch { etat.panne = true; }
    await secours; etat.fini = true; dit();
  },
  /** Petite image d'un album connu par son nom, ou ''. */
  vignette: async (artiste, titre) => (await itunes(artiste + ' ' + titre)).find(f => meme(f, artiste, titre))?.vignettes[0] || '',
  /** Ouvre une adresse dans le navigateur ; null avec les APK qui ne savent pas le faire. */
  lien: typeof N.lien === 'function' ? url => N.lien(url) : null,
  /** Rend les premiers résultats dès qu'un catalogue répond. `suite` promet la liste complète et mieux rangée, ou null si rien ne change. */
  chercher: async texte => {
    const M = utiles(texte).slice(0, 8); if (!M.length) return [];
    recherche?.abort(); const { signal } = recherche = new AbortController(), k = M.join(' ');
    if (trouves.has(k)) return trouves.get(k);
    const o = { signal, presse: true }, rejet = () => Promise.reject('rien'), net = X => sansDouble(X.map(x => x.f)).slice(0, 20);
    const reference = estReference(texte) ? parReference(texte, o) : Promise.resolve([]);
    const principal = (async () => { const L = classe(await albums(M, ' AND ', o), M); return L.length || M.length < 2 ? L : classe(await albums(M, ' OR ', o), M); })();
    const autre = itunesClasse(texte, M);
    const tout = Promise.allSettled([principal, autre, reference]).then(([p, a, r]) => {
      const L = [...(r.value || []), ...fusion(p.value || [], a.value || [])].slice(0, 30);
      if (!L.length && (r.status === 'rejected' || p.status === 'rejected' && a.status === 'rejected')) refus('reseau');
      if (p.value && a.value && r.value && L.length) { trouves.set(k, L); if (trouves.size > 60) trouves.delete(trouves.keys().next().value); }
      return L;
    });
    // Aucun mot dans le nom de l'artiste : ce sont souvent des reprises. On laisse alors une chance à MusicBrainz avant de les montrer.
    const douteux = X => M.length > 1 && !M.some(m => presence(m, mots(X[0].f.artist)) > .6);
    const L = await Promise.any([reference.then(L => L.length ? L : rejet()), principal.then(L => L.length ? L : rejet()), autre.then(async X => X[0]?.part !== 1 ? rejet() : (douteux(X) && await new Promise(ok => setTimeout(ok, 1500)), net(X)))]).catch(() => null);
    return L ? Object.assign([...L], { suite: tout.catch(() => null) }) : tout;
  },
  /** La personne a fini ou quitté : la recherche en cours ne sert plus. */
  arrete: () => { recherche?.abort(); page?.abort(); },
  /** Rend { trouves, nom } ; `nom` : ce que l'autre base sait d'un code que le catalogue ne connaît pas. */
  code: async c => {
    const court = c.replace(/^0+/, ''), formes = [...new Set([c, court, court.padStart(12, '0'), court.padStart(13, '0'), court.padStart(14, '0')])];
    let panne = null, L = [];
    try { L = range((await mb('release/', { query: formes.map(x => 'barcode:' + x).join(' OR '), limit: 25 }, { presse: true })).releases || []); } catch (e) { panne = e; }
    if (L.length) return { trouves: L };
    const o = await article(court.padStart(12, '0'));
    if (!o) { if (panne) throw panne; return { trouves: [] }; }
    const M = utiles(o.artist + ' ' + o.title);
    L = await catalogue.chercher(o.artist + ' ' + o.title).catch(() => []);
    // Le format écrit dans le nom de l'article est celui du disque scanné.
    L = L.filter(f => M.every(m => presence(m, mots(f.artist + ' ' + f.title)))).map(f => ({ ...f, ...(o.format ? { format: o.format } : {}) }));
    return { trouves: L.length ? L : [{ id: '', groupe: '', artist: o.artist, title: o.title, year: '', sorte: '', vignettes: [], format: o.format || 'LP' }], nom: [o.artist, o.title].filter(Boolean).join(', ') };
  },
  /** Genre, année de première sortie, label, format et pochette ; tout ce qui manque reste vide. `montre` reçoit la pochette dès qu'elle arrive. */
  details: async (f, montre = () => {}) => {
    const o = { presse: true };
    const photo = image(...(f.grande ? [f.grande] : []), ...(f.id ? [pochetteDe('release', f.id, 500)] : []), ...(f.groupe ? [pochetteDe('release-group', f.groupe, 500)] : [])).then(i => i || pochetteSecours(f.artist, f.title));
    photo.then(p => p && montre(p), () => {});
    const groupe = f.groupe || (f.id ? '' : await groupeDe(f.artist, f.title, o).catch(() => ''));
    const [g, L] = await Promise.all([
      groupe ? mb('release-group/' + groupe, { inc: 'genres' }, o).catch(() => null) : null,
      f.id || !groupe ? null : mb('release', { 'release-group': groupe, inc: 'labels+media', limit: 100 }, o).then(r => r.releases || []).catch(() => null),
    ]);
    const p = L?.length ? premier(L) : null;
    return { groupe, genre: genreDe(g?.genres) || f.genre || '', year: (g?.['first-release-date'] || '').slice(0, 4), photo: await photo.catch(() => null), ...(p ? { label: fiche(p).label, format: f.format || formatDe(vinyle(p) ? p : {}, f.type) } : {}) };
  },
  /** Pochette d'un disque déjà saisi. Seulement si l'artiste et le titre correspondent vraiment : mieux vaut aucune image qu'une fausse. */
  pochette: async (artiste, titre) => {
    if (!utiles(titre).length || !utiles(artiste).length) return null;
    const S = await pochetteSecours(artiste, titre); if (S) return S;
    const g = await groupeDe(artiste, titre);
    return g ? image(pochetteDe('release-group', g, 500)) : null;
  },
  /** Liste des morceaux : d'abord un pressage vinyle, pour avoir les faces, puis une autre édition, puis iTunes. Null si personne ne connaît le disque. */
  morceaux: async ({ artiste, titre, groupe, edition }) => {
    let panne = null;
    try {
      groupe ||= await groupeDe(artiste, titre);
      if (groupe) {
        const L = (await mb('release', { 'release-group': groupe, inc: 'media', limit: 100 })).releases || [];
        const exact = L.find(r => r.id === edition && vinyle(r)), p = exact || premier(L), liste = p && morceauxDe(await mb('release/' + p.id, { inc: 'recordings' }));
        if (liste) return liste;
      }
    } catch (e) { panne = e; }
    const liste = await morceauxItunes(artiste, titre).catch(e => { panne = e; return null; });
    if (!liste && panne) throw panne;
    return liste;
  },
  /** Pochettes au choix. Appelle `montre` avec chaque lot dès qu'un catalogue répond ; échoue si aucun ne répond. */
  pochettes: async (texte, montre) => {
    const M = utiles(texte).slice(0, 8); if (!M.length) return;
    const lot = (L, urls) => montre(L.map(f => ({ title: f.title, artist: f.artist, vignette: f.vignettes[0], urls: urls(f) })));
    const R = await Promise.allSettled([
      itunesClasse(texte, M).then(X => lot(X.map(x => x.f).filter(f => f.grande).slice(0, 18), f => [f.grande])),
      albums(M, ' AND ').then(L => lot(classe(L, M, 12), f => [pochetteDe('release-group', f.groupe, 500), ...f.vignettes])),
    ]);
    if (R.every(x => x.status === 'rejected')) refus('reseau');
  },
  image,
  proche: (texte, L) => { const T = mots(texte); return mots(L).every(m => presence(m, T)); },
  camera,
};

/* ---------- caméra : code-barres ou pochette ---------- */
const chargeZxing = () => window.ZXing ? Promise.resolve(window.ZXing) : new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'vendor/zxing.min.js'; s.onload = () => ok(window.ZXing); s.onerror = ko; document.head.append(s); });
async function lecteur() {
  const Z = await chargeZxing(), r = new Z.MultiFormatReader(), c = document.createElement('canvas');
  r.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.UPC_A]], [Z.DecodeHintType.TRY_HARDER, true]]));
  return v => {
    const k = Math.min(1, 960 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k;
    c.getContext('2d', { willReadFrequently: true }).drawImage(v, 0, 0, c.width, c.height);
    try { return r.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))).getText(); } catch { return ''; }
  };
}
/** `mode` « code » rend le texte du code-barres, « photo » une image carrée. `null` si on ferme ; rejette sans caméra. */
async function camera(mode) {
  const flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
  const d = document.createElement('dialog'); d.setAttribute('aria-label', mode === 'code' ? 'Scanner un code-barres' : 'Photographier la pochette');
  d.innerHTML = `<div class="box"><div class="oeil ${mode}"><video muted playsinline></video><i></i></div><p>${mode === 'code' ? 'Place le code-barres, au dos de la pochette, dans le cadre.' : 'Cadre la pochette bien à plat.'}</p><div class="foot"><button type="button">Annuler</button>${mode === 'photo' ? '<button type="button" class="full">Prendre la photo</button>' : ''}</div></div>`;
  document.body.append(d); d.showModal();
  const v = d.querySelector('video'), [non, oui] = d.querySelectorAll('button');
  let vivant = true, res = null;
  const fin = new Promise(ok => { d.onclose = () => { vivant = false; flux.getTracks().forEach(t => t.stop()); d.remove(); ok(res); }; });
  non.onclick = () => d.close();
  v.srcObject = flux; await v.play().catch(() => {});
  if (oui) oui.onclick = () => {
    if (!v.videoWidth) return;
    const w = Math.min(v.videoWidth, v.videoHeight) * .9, c = document.createElement('canvas'); c.width = c.height = Math.min(1000, Math.round(w));
    c.getContext('2d').drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - w) / 2, w, w, 0, 0, c.width, c.height);
    c.toBlob(b => { res = b; d.close(); }, 'image/jpeg', .85);
  };
  else {
    const lis = await lecteur();
    // Deux lectures identiques de suite, pour ne pas chercher un code mal lu.
    let avant = ''; const tour = () => { if (!vivant) return; const t = v.videoWidth ? lis(v) : ''; if (/^\d{12,13}$/.test(t)) { if (t === avant) { res = t; N.vibre(); d.close(); return; } avant = t; } setTimeout(tour, 150); }; tour();
  }
  return fin;
}

/** Bouton retour d'Android : ferme la fenêtre ouverte, sinon revient à la collection. Rend false s'il n'y a rien à fermer. */
window.natifRetour = () => {
  const d = [...document.querySelectorAll('dialog[open]')].at(-1);
  if (d) { d.close(); return true; }
  if (['#envies', '#idees', '#chiffres'].includes(location.hash)) { location.hash = '#collection'; return true; }
  return false;
};
/* ---------- version et mise à jour ---------- */
const SITE = 'https://idko34.github.io/suivi-vinyles/web/version.json';
const direct = typeof N.relance === 'function'; // APK 1.2 et suivants
const version = {
  /** { page, enLigne, apk, dernierApk, prete } ; `enLigne` vaut null hors connexion. `prete` : il suffit de relancer. */
  lire: async () => {
    const page = direct ? N.version() : (await (await fetch('version.json')).json()).version, apk = direct ? N.apk() : 0;
    const prete = direct ? +await demande(n => N.cherche(n)) : 0, r = await appel(SITE);
    let v = null; try { v = JSON.parse(new TextDecoder().decode(await enBlob(r, '').arrayBuffer())); } catch { }
    return { page, apk, enLigne: v?.version ?? null, dernierApk: v?.dernierApk ?? 0, prete: direct && prete > page };
  },
  relancer: direct ? () => N.relance() : null,
  telecharger: direct ? () => N.telecharge() : null,
};
const fournis = { db, assets, sauvegarde, catalogue, version };
window.claude = { use: async n => fournis[n] || null };
}
