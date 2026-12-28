// Génère hamza/morceaux.json : la discographie de Hamza (albums, singles, feats).
// Usage : node scripts/generer-hamza.mjs      (Node 18+, sans clé, environ 2 min)
// Sources : API publique Deezer, puis Apple (iTunes) pour les titres absents de Deezer.
// Aucun lien d'extrait Deezer n'est stocké : ils expirent au bout de 15 minutes.
import { writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';

const HAMZA = 171998, APPLE_HAMZA = 1128462780;

// Artistes chez qui chercher des feats.
const ARTISTES = `Damso,SCH,Josman,Laylow,Aya Nakamura,Zed,Ateyaba,Joke,Ninho,Gazo,Tiakola,PLK,Dinos,Disiz,Zola,Koba LaD,Kaaris,Kekra,Caballero & JeanJass,Caballero,JeanJass,Roméo Elvis,Krisy,Shay,Green Montana,Alonzo,Leto,Guy2Bezbar,SDM,Werenoi,Sfera Ebbasta,Offset,Lomepal,Myth Syzer,Ikaz Boi,Prinzly,Ponko,Oxmo Puccino,Dosseh,Rim'K,Hayce Lemsi,Sofiane,Nemir,Luidji,Tayc,Enna,Kerchak,Ziak,Favé,Rsko,Houdi,Khali,La Fève,H JeuneCrack,TIF,Jäde,Lyna Mahyem,ElGrandeToto,Soolking,13 Block,Freeze Corleone,Central Cee,CKay,Headie One,Triplego,TripleGo,Sneazzy,Nekfeu,Alpha Wann,Hologram Lo',S.Pri Noir,Vald,Lefa,Dadju,Franglish,KeBlack,Naza,GIMS,Niska,Maes,Kalash,Kalash Criminel,Siboy,Benash,Booba,Bramsito,Jok'Air,Chily,Uzi,Timal,RK,Larry,Maka,ISK,Ashe 22,Lyonzon,Mussy,Zuukou Mayzie,Osirus Jack,Kaza,Captaine Roshi,Hatik,Slimane,Wejdene,Imen Es,Lous and The Yakuza,Angèle,Stromae,Swing,L'Or du Commun,Isha,Peet,YellowStraps,Le Motel,Zwangere Guy,Frenna,Jonna Fraser,Lijpe,Boef,Ufo361,Capital Bra,Luciano,Ghali,Capo Plaza,Tedua,Guè,Rkomi,Tony Effe,Morad,Beny Jr,Rvfv,Dystinct,Numidia,Inkonnu,7liwa,Stormy,Tagne,Small X,Madd,Oxlade,Tems,Rema,Ayra Starr,Burna Boy,Wizkid,Kaytranada,Skepta,Octavian,Slowthai,Pa Salieu,Unknown T,Digga D,Meryl,Shannon,Joé Dwèt Filé,Ronisia,Nej,Lynda,Vegedream,Yseult,Bonnie Banane,Rilès,Sébastien Tellier,Breakbot,DJ Snake,Mosimann,Kore,DJ Kore,Seezy,Binks Beatz,Junior Alaprod,Rosa Parks,Kobo,Frenetik,Geeeko,JMK$,DTF,Djadja & Dinaz,Lacrim,Jul,Soso Maness,Naps,Mister You,L'Algérino,Fianso,Dosseh,Sadek,Hornet La Frappe,Mig,Nahir,Zamdane,Tif,Jolagreen23,Bu$hi,Bushi,Thahomey,Realo,Rounhaa,Yvnnis,Implaccable,Lujipeka,Prince Waly,Veerus,Take A Mic,Hooss,Kpoint,XVBARBAR,Junior Bvndo,Ismo Z17,Bolémvn,Mac Tyer,Seth Gueko,Hös Copperfield,Youv Dee,Swag Man,Di-Meh,Makala,Slimka,Varnish La Piscine,Danitsa,Loveni,Ichon,Jorrdee,Lala &ce,Rowjay,Loud,FouKi,Enima,Tizzo,Souldia,White-B,Lost,MB,Zeu,Izzy-S,Ayo,PNL,Kodes,Beendo Z,Theodora,Nono La Grinta,L2B,Genezio,La Mano 1.9,Merveille,Triangle des Bermudes,R2,Timar,Himra,Didi B,Vacra,Nemzzz,Asake`.split(',');
// Feats confirmés par Apple mais sans crédit à Hamza chez Deezer.
const AJOUTS_DEEZER = [2022046037 /* Baby (Hamza Remix) */, 136525248 /* No Limit */, 643904272 /* Traphouse */, 137458852 /* Hooligan */, 2009126437 /* I Got You */, 1518557112 /* Goosebumps */, 1424343592 /* Window Shopper 2 */, 75640259 /* Le bruit du pe-pom */, 3177823861 /* Big Body */];
// « Pilotes crack musik » (Rim'K, 2007) : crédité à un autre Hamza.
const EXCLUS = /^pilotes crack musik$/;
// Remix, lives, éditions radio : ce sont des doublons d'un titre déjà présent.
const VERSION = /\b(re-?mix|live|radio edit|version ck|solo|extended|edit version|instrumental|mixed)\b/i;
const INTRO = /\b(intro|outro|interlude|skit|instrumental)\b|^boite vocale$/;

// Titres présents chez Apple seulement.
const AJOUTS_APPLE = [1176590613 /* Booska Baby Mama */];

// Les albums officiels passent avant les singles et les compilations.
const ALBUMS = [724976791, 801128691, 990968111, 799183971, 49824082, 88631082, 105541862, 123627782, 150344492, 204703402, 407866437, 514805132, 773205091, 987070351, 1136878371, 50755302];
// Deezer donne la date de remise en ligne : vraie année de sortie.
const ANNEE_ALBUM = {};
const ANNEE_TITRE = {};
// Même titre, morceaux différents : on garde les deux.
const HOMONYMES = /^(benzo|maudit)$/;
const ALIAS = {};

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

const artiste = await dz('/artist/' + HAMZA);
if (artiste.name !== 'Hamza') throw new Error("L'artiste 171998 n'est plus Hamza : " + artiste.name);

// 1. Collecte des identifiants
const ids = new Set(AJOUTS_DEEZER);
const albums = (await dz(`/artist/${HAMZA}/albums?limit=300`)).data;
await enParallele(albums, async a => (await dz(`/album/${a.id}/tracks?limit=100`)).data.forEach(t => ids.add(t.id)));
(await dz(`/artist/${HAMZA}/top?limit=100`)).data.forEach(t => ids.add(t.id));
const larges = ['hamza', 'feat hamza', 'artist:"hamza"', 'hamza remix', 'hamza saucegod', 'hamza rap'].flatMap(q => [0, 100, 200].map(i => [q, i]));
await enParallele(larges, async ([q, i]) => (await dz(`/search/track?limit=100&index=${i}&q=${encodeURIComponent(q)}`)).data?.forEach(t => ids.add(t.id)));
await enParallele([...new Set(ARTISTES)], async a => {
  const r = await dz('/search/track?limit=40&q=' + encodeURIComponent(a + ' hamza'));
  r.data?.forEach(t => { if (norm(t.artist.name) === norm(a) || /hamza/i.test(t.title)) ids.add(t.id); });
});
console.log(ids.size, 'candidats');

// 2. Tri
const pistes = (await enParallele([...ids], id => dz('/track/' + id))).filter(t => t.id && t.preview);
const estLui = t => AJOUTS_DEEZER.includes(t.id) || t.contributors.some(c => c.id === HAMZA);
const gardes = pistes.filter(t => estLui(t) && (!VERSION.test(t.title) || /^maghreb gang|hamza remix/i.test(t.title)) && !INTRO.test(norm(t.title)) && !/\((intro|outro)\)/i.test(t.title)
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
  if (ALBUMS.includes(t.album.id)) return 0;
  const a = infoAlbum.get(t.album.id);
  if (!a?.artist || a.artist.id === 5080 || a.record_type === 'compile') return 3;
  return a.record_type === 'album' ? 1 : 2;
};
const choisir = g => {
  const max = Math.max(...g.map(t => t.duration));
  return g.filter(t => t.duration >= max * .7 || ALBUMS.includes(t.album.id))
    .sort((a, b) => rang(a) - rang(b) || a.release_date.localeCompare(b.release_date) || b.rank - a.rank)[0];
};
const nomSeul = s => s.replace(/\s*[([](feat|avec|with|bonus)[^)\]]*[)\]]/gi, '').trim();
const pochette = md5 => `https://cdn-images.dzcdn.net/images/cover/${md5}/1000x1000-000000-80-0-0.jpg`;
const liste = [...groupes].map(([, g]) => {
  const t = choisir(g), c = cle(t.title);
  // Artiste principal affiché s'il ne s'agit pas de Hamza, puis les autres.
  const noms = [...new Set(t.contributors.map(x => x.name))].filter(n => n !== t.artist.name && n !== 'Hamza');
  return {
    id: t.id, titre: nomSeul(t.title), artiste: t.artist.name.trim(), invites: noms,
    album: nomSeul(t.album.title), annee: ANNEE_TITRE[c] ?? ANNEE_ALBUM[t.album.id] ?? +t.release_date.slice(0, 4),
    pochette: pochette(t.md5_image || t.album.md5_image), duree: t.duration,
  };
});

// 4. Apple : titres manquants, et identifiant de secours pour les autres
const pommes = new Map();
for (const q of [`lookup?id=${APPLE_HAMZA}&entity=song&limit=200`, `lookup?id=${APPLE_HAMZA}&entity=song&limit=200&sort=recent`, 'search?term=hamza&entity=song&limit=200']) {
  const r = await json('https://itunes.apple.com/' + q + '&country=fr');
  r.results.filter(x => x.kind === 'song' && x.previewUrl && /\bhamza\b(?! namira)/i.test(x.artistName + ' ' + x.trackName)).forEach(x => pommes.set(x.trackId, x));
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
    invites: [...x.artistName.split(/ featuring | & |, /i).slice(1), ...(x.trackName.match(/\(feat\. ([^)]+)\)/i)?.[1].split(/, | & /) ?? [])].filter(n => n !== 'Hamza'),
    album: nomSeul(x.collectionName.replace(/ - Single$/, '')), annee: +x.releaseDate.slice(0, 4),
    pochette: x.artworkUrl100.replace('100x100bb', '1000x1000bb'), secours: x.previewUrl });
}

if (process.env.DETAIL) writeFileSync(process.env.DETAIL, JSON.stringify(pistes.filter(estLui).map(t => ({ id: t.id, titre: t.title, artiste: t.artist.name, invites: t.contributors.map(c => c.name), album: t.album.title, duree: t.duration, isrc: t.isrc, date: t.release_date, garde: gardes.includes(t), cle: cle(t.title) }))));
liste.forEach(m => delete m.duree);
liste.sort((a, b) => a.annee - b.annee || a.album.localeCompare(b.album) || a.titre.localeCompare(b.titre));
writeFileSync(new URL('../hamza/morceaux.json', import.meta.url), '[\n' + liste.map(m => JSON.stringify(m)).join(',\n') + '\n]\n');
console.log(liste.length, 'morceaux,', liste.filter(m => m.secours).length, 'avec secours Apple');
