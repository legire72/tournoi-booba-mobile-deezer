// Génère morceaux.json : la discographie de Booba (solo, Lunatic, singles, feats).
// Usage : node scripts/generer.mjs      (Node 18+, sans clé, environ 2 min)
// Sources : API publique Deezer, puis Apple (iTunes) pour les titres absents de Deezer.
// Aucun lien d'extrait Deezer n'est stocké : ils expirent au bout de 15 minutes.
import { writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';

const BOOBA = 390, LUNATIC = 3574, APPLE_BOOBA = 26485617;

// Artistes chez qui chercher des feats.
const ARTISTES = `Kaaris,La Fouine,Rohff,Diam's,Sinik,Mokobé,113,Mala,Nessbeal,Dosseh,Benash,Shay,Damso,Siboy,Kalash,Christine and the Queens,Fally Ipupa,Sidiki Diabaté,Gradur,GIMS,Niska,Lacrim,Alonzo,Bramsito,Maes,SDM,Green Montana,JSX,Dala,GATO,Gato DaBato,Zed,Leto,Médine,Koba LaD,Soso Maness,Djadja & Dinaz,Timal,Uzi,Sicario,Elia,USKY,Hamza,Rim'K,Seth Gueko,Bushido,Mac Tyer,Tandem,Sir Doum's,Doum's,LIM,Ali,Oxmo Puccino,Les Sages Poètes de la Rue,Zoxea,Dany Dan,Cut Killer,DJ Mehdi,Busta Flex,Kayna Samet,Akon,Ryan Leslie,Rick Ross,2 Chainz,Future,Jeremih,Lino,Ärsenik,IAM,Tony Parker,Karlito,Ideal J,Intouchable,Kery James,Wallen,Matt Houston,Sadek,Vald,Black M,DJ Abdel,DJ Kore,DJ Goldfingers,DJ Poska,Kennedy,Despo Rutti,Alpha 5.20,Trade Union,Djé,Bram's,Tito Prince,Joke,Ateyaba,Jok'Air,Fababy,Bridjahting,Mavado,Demarco,twinsmatic,DJ Medi Med,DJ Whoo Kid,Fat Joe,Diddy,Mobb Deep,Cassidy,Ne-Yo,T-Pain,Gucci Mane,Stomy Bugsy,Passi,Doc Gynéco,Expression Direkt,Disiz,Le Rat Luciano,Salif,Zesau,Dicidens,Lord Kossity,Admiral T,Krys,Wizkid,Davido,Naza,KeBlack,Ninho,PNL,Werenoi,Gazo,Tiakola,Jul,SCH,Freeze Corleone,Ghenda,Joé Dwèt Filé,mademoiselle lou,Bilton,Neg'Marrons,K-Reen,Aïshé,Chaax,Keman,Vegedream,Cleverhead,Lartiste,Scred Connexion,Fabe,Sniper,Tunisiano,Sefyu,Mister You,Rockin' Squat,Kamelancien,Pit Baccardi,Hifi,X-Men,Ill,La Brigade,Manu Key,Ol'Kainry,KRN,Roni0block,Soolking,Zola,Sofiane,Fianso,Heuss L'enfoiré,Kaza,PLK,Rohff,Dry,Rim'k,Mafia K'1 Fry,Fonky Family,Akhenaton,Shurik'n,Kool Shen,JoeyStarr,NTM,Lalcko,Ol Kainry,Jacky Brown,Assia,Leslie,Singuila,Corneille,Amine,Cheb Khaled,Magic System,Meiway,Youssoupha,Kizito,Mac Kregor,Nubi,Sultan,Still Fresh,S.Pri Noir,Hornet La Frappe,Lefa,Franglish,Dadju,Tayc,Aya Nakamura,Nahir,Mig,Ziak,Kerchak,La Mano 1.9,Favé,Guy2Bezbar,Rsko,Houdi,Zamdane,Landy,Maureen,Bamby,Jahyanaï,Meryl,Shannon,Kalash Criminel,Lyrical School,Ikaz Boi,Le Motif,Street Fabulous,Animalsons,Therapy,Cassius,Busy P,Mr. Flash,TTC,Sidney,Kohndo,Dadoo,KDD,Faf Larage,Saïan Supa Crew,Rocca,La Cliqua,Triptik,Futuristiq,Morad,Capo Plaza,Sfera Ebbasta,Haftbefehl,Skepta,Popcaan,Vybz Kartel,Busy Signal`.split(',');

// Lunatic porte le nom d'autres groupes sur Deezer : liste vérifiée à la main.
const LUNATIC_OK = /^(groupe sanguin|le crime paie|civilise|hlm ?3|le silence n est pas un oubli|lunatic|lunatic chez lunatic|freestyle improvisation|freestyle|16 rimes|16 rymes|viens danser avec les lunatic|rentre dans mon dome|de larmes et de sangs?|hommes? de l ombre|movez lang|les vrais le savent|tetes brulees|lunatic feat arsenik)$/;
// Titres où Booba est bien là mais absent des crédits Deezer (confirmé par Apple ou par le titre).
const AJOUTS_DEEZER = [70066448 /* Sa Kap Fet La */, 9074728 /* Nu Lajan */, 1420910622 /* On contrôle la zone */, 2241050937 /* Mula */];
// Crédits douteux (faux feats) et morceaux qui n'en sont pas.
const EXCLUS = /cocolia|hard summa| vs booba|^boulbil$/;
// Remix, lives, éditions radio : ce sont des doublons d'un titre déjà présent.
const VERSION = /\b(re-?mix|live|radio edit|version ck|solo|extended|edit version|instrumental|mixed)\b/i;
const INTRO = /\b(intro|outro|interlude|skit|instrumental)\b|^boite vocale$/;

// Titres présents chez Apple seulement.
const AJOUTS_APPLE = [219784200 /* Bienvenue dans le Texas */, 1815286746 /* Carton rose */, 1880344794 /* Bâtiment C, Pt. II */, 281628644 /* Lourd Son */, 689939060 /* Tout est noir */, 1648343132 /* Les bidons veulent le guidon */];

// Les albums officiels passent avant les singles et les compilations.
const ALBUMS_BOOBA = [73913112, 124174, 42627531, 684714, 60061112, 6136532, 7160431, 52756662, 11853434, 15587272, 52475732, 211985622, 545304682, 992249561, 1121686522];
// Deezer donne la date de remise en ligne : vraie année de sortie.
const ANNEE_ALBUM = { 73913112: 2002, 42627531: 2006, 60061112: 2010 };
const ANNEE_TITRE = { mula: 2016, 'locked up': 2004, 'le crime paie': 1996, 'les vrais le savent': 1997, 'pucc fiction': 1997, 'groupe sanguin': 2000, 'hlm 3': 2000, 'tetes brulees': 2000, 'le silence n est pas un oubli': 2000, 'hommes de l ombre': 2000 };
// Même titre, morceaux différents : on garde les deux.
const HOMONYMES = /^(charbon|baby|lunatic|freestyle)$/;
const ALIAS = { '16 rymes': '16 rimes', 'homme de l ombre': 'hommes de l ombre', 'de larmes et de sangs': 'de larmes et de sang', hlm3: 'hlm 3', 'on sait le faire': 'on sait l faire', 'movez lang': 'movez lang 1997' };

const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe')
  .replace(/\s*[([].*?[)\]]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const cle = s => { const n = norm(s); return ALIAS[n] ?? n; };
const pause = ms => new Promise(r => setTimeout(r, ms));

// curl suit le proxy et les certificats de la machine.
const lire = url => new Promise((ok, ko) => execFile('curl', ['-sS', '-m', '20', url], { maxBuffer: 5e7 }, (e, s) => e ? ko(e) : ok(s)));
async function json(url) {
  for (let i = 0; i < 8; i++) {
    try {
      const j = JSON.parse(await lire(url));
      if (j.error?.code !== 4) return j;           // 4 = quota (50 requêtes / 5 s)
    } catch {}
    await pause(1500);
  }
  throw new Error('Pas de réponse : ' + url);
}
const dz = p => json('https://api.deezer.com' + p);
async function enParallele(xs, f, n = 8) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k]); } }));
  return out;
}

const artiste = await dz('/artist/' + BOOBA);
if (artiste.name !== 'Booba') throw new Error("L'artiste 390 n'est plus Booba : " + artiste.name);

// 1. Collecte des identifiants
const ids = new Set(AJOUTS_DEEZER);
const albums = (await dz(`/artist/${BOOBA}/albums?limit=300`)).data;
await enParallele(albums, async a => (await dz(`/album/${a.id}/tracks?limit=100`)).data.forEach(t => ids.add(t.id)));
(await dz(`/artist/${BOOBA}/top?limit=100`)).data.forEach(t => ids.add(t.id));
const larges = ['booba', 'feat booba', 'artist:"booba"', 'lunatic booba', 'artist:"lunatic"', 'booba 92i', 'booba ali'].flatMap(q => [0, 100, 200].map(i => [q, i]));
await enParallele(larges, async ([q, i]) => (await dz(`/search/track?limit=100&index=${i}&q=${encodeURIComponent(q)}`)).data?.forEach(t => ids.add(t.id)));
await enParallele([...new Set(ARTISTES)], async a => {
  const r = await dz('/search/track?limit=40&q=' + encodeURIComponent(a + ' booba'));
  r.data?.forEach(t => { if (norm(t.artist.name) === norm(a) || /booba|lunatic/i.test(t.title)) ids.add(t.id); });
});
console.log(ids.size, 'candidats');

// 2. Tri
const pistes = (await enParallele([...ids], id => dz('/track/' + id))).filter(t => t.id && t.preview);
const estLui = t => AJOUTS_DEEZER.includes(t.id) || t.contributors.some(c => c.id === BOOBA)
  || (t.contributors.some(c => c.id === LUNATIC) && LUNATIC_OK.test(norm(t.title)));
const gardes = pistes.filter(t => estLui(t) && !VERSION.test(t.title) && !INTRO.test(norm(t.title)) && !/\((intro|outro)\)/i.test(t.title)
  && !EXCLUS.test(norm(t.title)) && t.duration >= 60);

// 3. Doublons
const groupes = new Map();
for (const t of gardes) {
  const c = cle(t.title), k = HOMONYMES.test(c) ? c + '|' + norm(t.artist.name) : c;
  groupes.set(k, [...(groupes.get(k) ?? []), t]);
}
const infoAlbum = new Map();
const multi = [...new Set([...groupes.values()].filter(g => g.length > 1).flat().map(t => t.album.id))];
await enParallele(multi, async id => infoAlbum.set(id, await dz('/album/' + id)));
const rang = t => {
  if (ALBUMS_BOOBA.includes(t.album.id)) return 0;
  const a = infoAlbum.get(t.album.id);
  if (!a?.artist || a.artist.id === 5080 || a.record_type === 'compile') return 3;
  return a.record_type === 'album' ? 1 : 2;
};
const choisir = g => {
  const max = Math.max(...g.map(t => t.duration));
  return g.filter(t => t.duration >= max * .7 || ALBUMS_BOOBA.includes(t.album.id))
    .sort((a, b) => rang(a) - rang(b) || a.release_date.localeCompare(b.release_date) || b.rank - a.rank)[0];
};
const nomSeul = s => s.replace(/\s*[([](feat|avec|with|bonus)[^)\]]*[)\]]/gi, '').trim();
const pochette = md5 => `https://cdn-images.dzcdn.net/images/cover/${md5}/1000x1000-000000-80-0-0.jpg`;
const liste = [...groupes].map(([, g]) => {
  const t = choisir(g), c = cle(t.title);
  // Artiste principal affiché s'il ne s'agit pas de Booba, puis les autres.
  const noms = [...new Set(t.contributors.map(x => x.name))].filter(n => n !== t.artist.name && n !== 'Booba');
  return {
    id: t.id, titre: nomSeul(t.title), artiste: t.artist.name, invites: noms,
    album: nomSeul(t.album.title), annee: ANNEE_TITRE[c] ?? ANNEE_ALBUM[t.album.id] ?? +t.release_date.slice(0, 4),
    pochette: pochette(t.md5_image || t.album.md5_image), duree: t.duration,
  };
});

// 4. Apple : titres manquants, et identifiant de secours pour les autres
const pommes = new Map();
for (const q of [`lookup?id=${APPLE_BOOBA}&entity=song&limit=200`, `lookup?id=${APPLE_BOOBA}&entity=song&limit=200&sort=recent`, 'search?term=booba&entity=song&limit=200', `lookup?id=${AJOUTS_APPLE.join(',')}`]) {
  const r = await json('https://itunes.apple.com/' + q + '&country=fr');
  r.results.filter(x => x.kind === 'song' && x.previewUrl && !/booba[. (]/i.test(x.artistName)).forEach(x => pommes.set(x.trackId, x));
}
// Les extraits Apple n'expirent pas : on peut les garder.
for (const m of liste) {
  const x = [...pommes.values()].find(x => cle(x.trackName) === cle(m.titre) && Math.abs(x.trackTimeMillis / 1000 - m.duree) < 4 && !VERSION.test(x.trackName));
  if (x) m.secours = x.previewUrl;
}
for (const id of AJOUTS_APPLE) {
  const x = pommes.get(id);
  if (!x || liste.some(m => cle(m.titre) === cle(x.trackName))) { console.log('Apple ignoré :', id, x?.trackName); continue; }
  const principal = x.artistName.split(/ featuring | & |, /i)[0];
  liste.push({ id: 'a' + id, titre: nomSeul(x.trackName), artiste: principal,
    invites: [...x.artistName.split(/ featuring | & |, /i).slice(1), ...(x.trackName.match(/\(feat\. ([^)]+)\)/i)?.[1].split(/, | & /) ?? [])].filter(n => n !== 'Booba'),
    album: nomSeul(x.collectionName.replace(/ - Single$/, '')), annee: +x.releaseDate.slice(0, 4),
    pochette: x.artworkUrl100.replace('100x100bb', '1000x1000bb'), secours: x.previewUrl });
}

liste.forEach(m => delete m.duree);
liste.sort((a, b) => a.annee - b.annee || a.album.localeCompare(b.album) || a.titre.localeCompare(b.titre));
writeFileSync(new URL('../morceaux.json', import.meta.url), '[\n' + liste.map(m => JSON.stringify(m)).join(',\n') + '\n]\n');
console.log(liste.length, 'morceaux,', liste.filter(m => m.secours).length, 'avec secours Apple');
