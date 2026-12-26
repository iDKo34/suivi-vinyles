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
let dernier = 0;
async function appel(url) {
  if (url.includes('musicbrainz')) { const t = Date.now(), quand = Math.max(t, dernier + 1100); dernier = quand; await new Promise(r => setTimeout(r, quand - t)); }
  return demande(n => N.va(n, url));
}
const mb = async (chemin, p) => {
  const r = await appel('https://musicbrainz.org/ws/2/' + chemin + '?' + new URLSearchParams({ ...p, fmt: 'json' }));
  if (!r) refus('reseau');
  return JSON.parse(new TextDecoder().decode(await enBlob(r, '').arrayBuffer()));
};
const echappe = s => s.replace(/[\\"]/g, '\\$&');
const vinyle = r => (r.media || []).some(m => /vinyl/i.test(m.format || ''));
const formatDe = r => {
  const m = (r.media || []).filter(x => /vinyl/i.test(x.format || '')), t = r['release-group']?.['primary-type'], f = m[0]?.format || '';
  if (m.length > 3) return 'Coffret';
  if (/7"/.test(f)) return '45 tours';
  if (/10"/.test(f)) return '10"';
  if (t === 'EP') return 'EP';
  if (t === 'Single') return 'Maxi 12"';
  return m.length === 2 ? 'Double LP' : 'LP';
};
const fiche = r => ({
  id: r.id, artist: (r['artist-credit'] || []).map(a => (a.name || a.artist?.name || '') + (a.joinphrase || '')).join(''), title: r.title || '',
  year: (r.date || '').slice(0, 4), label: r['label-info']?.find(l => l.label?.name)?.label.name || '', format: formatDe(r), vinyle: vinyle(r), pays: r.country || '',
  vignette: `https://coverartarchive.org/release/${r.id}/front-250`,
});
/** Les pressages vinyles d'abord, sans répéter deux fiches identiques. */
const range = L => { const vus = new Set(); return L.map(fiche).sort((a, b) => b.vinyle - a.vinyle).filter(f => { const k = [f.artist, f.title, f.year, f.label, f.vinyle].join('|').toLowerCase(); return !vus.has(k) && vus.add(k); }).slice(0, 15); };
const GENRES = [[/hip.?hop|rap\b|trap/, 'Hip-hop'], [/bande|soundtrack|score/, 'Bande originale'], [/chanson/, 'Chanson française'], [/metal/, 'Metal'], [/punk|hardcore/, 'Punk'], [/reggae|dub\b|ska\b|dancehall/, 'Reggae'], [/disco/, 'Disco'], [/funk/, 'Funk'], [/soul|r&b|motown/, 'Soul'], [/jazz|bop|swing/, 'Jazz'], [/blues/, 'Blues'], [/electro|house|techno|ambient|trip.?hop|downtempo|synth/, 'Électro'], [/classical|baroque|opera/, 'Classique'], [/afro|latin|bossa|samba|world/, 'Musiques du monde'], [/folk|country/, 'Folk'], [/rock|grunge|new wave|shoegaze/, 'Rock'], [/pop/, 'Pop']];
const genreDe = L => { for (const g of [...(L || [])].sort((a, b) => b.count - a.count)) { const t = GENRES.find(([r]) => r.test(g.name.toLowerCase())); if (t) return t[1]; } return ''; };
const catalogue = {
  chercher: async (artiste, titre) => { const q = [artiste && `artist:"${echappe(artiste)}"`, titre && `release:"${echappe(titre)}"`].filter(Boolean).join(' AND '); return range((await mb('release', { query: q, limit: 100 })).releases || []); },
  code: async c => { const L = c.length === 13 && c[0] === '0' ? [c, c.slice(1)] : c.length === 12 ? [c, '0' + c] : [c]; return range((await mb('release', { query: L.map(x => 'barcode:' + x).join(' OR '), limit: 25 })).releases || []); },
  /** Genre, année de première sortie et pochette ; tout ce qui manque reste vide. */
  details: async id => {
    const [d, p] = await Promise.all([mb('release/' + id, { inc: 'release-groups+genres' }).catch(() => null), appel(`https://coverartarchive.org/release/${id}/front-500`)]);
    const g = d?.['release-group'] || {};
    const p2 = p || (g.id ? await appel(`https://coverartarchive.org/release-group/${g.id}/front-500`) : null);
    return { genre: genreDe([...(g.genres || []), ...(d?.genres || [])]), year: (g['first-release-date'] || '').slice(0, 4), photo: p2 ? enBlob(p2, 'image/jpeg') : null };
  },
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
  if (['#envies', '#chiffres'].includes(location.hash)) { location.hash = '#collection'; return true; }
  return false;
};
const fournis = { db, assets, sauvegarde, catalogue };
window.claude = { use: async n => fournis[n] || null };
}
