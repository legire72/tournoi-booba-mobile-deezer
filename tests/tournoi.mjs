// node tests/tournoi.mjs <webkit|chromium> <url> <complet|secours|tailles>   (Playwright requis)
import {createRequire} from 'module';import fs from 'fs';import {execFileSync} from 'child_process';
const pw=createRequire(import.meta.url)('playwright');
const [,,nav,url,sc]=process.argv;const S=new URL('../captures/'+(process.env.DOSSIER||''),import.meta.url).pathname;fs.mkdirSync(S,{recursive:true});
const dev=pw.devices[process.env.APPAREIL||(nav==='webkit'?'iPhone 14':'Pixel 7')];const {defaultBrowserType,...d}=dev;
const b=await pw[nav].launch({proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined});
const cx=await b.newContext({...d,locale:'fr-FR'});const p=await cx.newPage();
const errs=[];p.on('pageerror',e=>errs.push('JS '+e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text().slice(0,160)));
p.on('requestfailed',r=>errs.push('NET '+r.url().slice(0,80)+' '+r.failure()?.errorText));
let ko=0;const ok=(c,t)=>{if(!c)ko++;console.log(`[${nav}] ${c?'OK ':'KO '} ${t}`)};
const J=JSON.parse(fs.readFileSync(new URL(url.includes('/hamza/')?'../hamza/morceaux.json':'../morceaux.json',import.meta.url)));const M=new Map(J.map(m=>[String(m.id),m]));
await p.addInitScript(()=>{window.__a=[];const A=window.Audio;window.Audio=function(...x){const a=new A(...x);window.__a.push(a);return a};});
const jouent=()=>p.evaluate(()=>window.__a.map(a=>({p:!a.paused,t:a.currentTime,s:a.currentSrc,r:a.readyState})));
await p.goto(url);
await p.waitForSelector('.tailles button:not([disabled])');
if(sc==='complet'){
  await p.screenshot({path:S+nav+'_accueil.png'});
  await p.tap('.tailles button:nth-child(2)');await p.waitForSelector('.carte');
  await p.waitForFunction(()=>window.__a.slice(0,2).every(a=>a.readyState>=2),null,{timeout:20000}).then(()=>ok(1,'extraits préchargés avant tout appui')).catch(()=>ok(0,'préchargement'));
  await p.waitForFunction(()=>[...document.querySelectorAll('.carte>img')].every(i=>i.complete&&i.naturalWidth>400));
  await p.screenshot({path:S+nav+'_duel.png'});
  // pochette et extrait conformes à Deezer
  for(const c of await p.$$('.carte')){const id=await c.getAttribute('data-id'),m=M.get(id);const img=await c.$eval('img',i=>i.src);
    if(!id.startsWith('a')){const t=JSON.parse(execFileSync('curl',['-sS','https://api.deezer.com/track/'+id]));ok(img.includes(t.md5_image)||img.includes(t.album.md5_image),`pochette = celle de Deezer : ${m.titre}`)}}
  // lecture + coupure à 20 s
  const t0=Date.now();await p.tap('.carte:nth-child(1) .lire');
  await p.waitForFunction(()=>window.__a[0].currentTime>.05);ok(1,`son parti ${Date.now()-t0} ms après l'appui`);
  await p.waitForTimeout(3000);await p.screenshot({path:S+nav+'_lecture.png'});
  await p.tap('.carte:nth-child(2) .lire');await p.waitForFunction(()=>window.__a[1].currentTime>.3);
  let j=await jouent();ok(!j[0].p&&j[1].p,'un seul son à la fois');
  const max=await p.evaluate(()=>new Promise(r=>{const a=window.__a[1];let m=0;const i=setInterval(()=>{m=Math.max(m,a.currentTime);if(a.paused){clearInterval(i);r(m)}},20)}));
  ok(max>19.6&&max<20.4,`coupure à ${max.toFixed(2)} s`);
  ok(await p.$eval('.carte:nth-child(2) .lire',b=>b.dataset.e==='pret'),'bouton revenu à « lecture »');
  await p.tap('.carte:nth-child(2) .lire');await p.waitForFunction(()=>!window.__a[1].paused&&window.__a[1].currentTime>.2);ok(1,'réécoute possible');
  // vote, annulation, reprise
  const ids=()=>p.$$eval('.carte',c=>c.map(x=>x.dataset.id).join());const d1=await ids();
  await p.tap('.carte:nth-child(1) .choix');await p.waitForTimeout(400);j=await jouent();ok(j.every(x=>!x.p),'le vote coupe le son');
  ok(await ids()!==d1,'duel suivant');await p.tap('#annuler');await p.waitForTimeout(200);ok(await ids()===d1,'Annuler ramène le duel');
  await p.tap('.carte:nth-child(1) .choix');await p.waitForTimeout(400);const d2=await ids();
  await p.reload();await p.waitForSelector('.carte');ok(await ids()===d2,'tournoi repris après fermeture');
  // 16 en entier : écoute à chaque duel
  let n=1,muets=0,mal=0;const vus=new Set();
  while(await p.isVisible('#duel')){
    const i=1+(n%2),t=await p.textContent('#tour');vus.add(t);
    const cur=(await ids()).split(',');
    await p.tap(`.carte:nth-child(${i}) .lire`);
    await p.waitForFunction(k=>{const a=window.__a[k];return !a.paused&&a.currentTime>.1},i-1,{timeout:9000}).catch(()=>{muets++;console.log('muet',M.get(cur[i-1]).titre)});
    for(const [k,c] of (await p.$$('.carte')).entries()){const im=await c.$eval('img',x=>x.src);if(im!==M.get(cur[k]).pochette)mal++}
    await p.tap(`.carte:nth-child(${i}) .choix`);await p.waitForTimeout(330);n++;
    if(n>30)break;
  }
  ok(n===15,`tournoi de 16 joué : ${n} duels (${[...vus].join(', ')})`);ok(!muets,`extraits muets : ${muets}`);ok(!mal,`pochettes fausses : ${mal}`);
  ok(await p.$$eval('#liste .r',x=>x.length)===15,'classement complet, 1 + 15');
  await p.waitForTimeout(1800);await p.screenshot({path:S+nav+'_fin.png'});await p.screenshot({path:S+nav+'_fin_tout.png',fullPage:true});
  let mu=0;const bs=await p.$$('#fin .lire');
  for(const x of bs){await x.scrollIntoViewIfNeeded();await p.waitForTimeout(350);await x.tap();await p.waitForFunction(()=>{const a=window.__a[2];return !a.paused&&a.currentTime>.1&&document.querySelectorAll('#fin .lire[data-e=joue]').length===1},null,{timeout:9000}).catch(()=>mu++)}
  ok(!mu,`${bs.length} titres réécoutables, muets : ${mu}`);
}
if(sc==='secours'){
  // Deezer coupé : Apple prend le relais ; titre sans secours : votable quand même
  await p.route(/api\.deezer\.com/,r=>r.abort());
  const sec=J.filter(m=>m.secours),ap=J.find(m=>typeof m.id==='string')||sec[0],s=J.filter(m=>typeof m.id==='number'&&m.secours)[5],x=J.filter(m=>!m.secours)[0];
  await p.evaluate(t=>localStorage.setItem(window.location.href.includes('/hamza/')?'tournoi-hamza-v1':'tournoi-booba-v1',JSON.stringify({tirage:t,votes:[]})),[ap.id,s.id,x.id,s.id===J[0].id?J[1].id:J[0].id]);
  await p.reload();await p.waitForSelector('.carte');
  await p.waitForFunction(()=>window.__a.slice(0,2).every(a=>a.readyState>=2),null,{timeout:25000}).catch(()=>{});
  for(const k of [1,2]){await p.tap(`.carte:nth-child(${k}) .lire`);const r=await p.waitForFunction(k=>window.__a[k].currentTime>.2,k-1,{timeout:8000}).then(()=>1,()=>0);ok(r,`secours Apple joue : ${[ap,s][k-1].titre}`)}
  const i=await p.$eval('.carte img',i=>i.naturalWidth);ok(i>400,'pochette affichée '+i+' px');
  await p.tap('.carte:nth-child(1) .choix');await p.waitForTimeout(6500);ok(await p.$eval('.carte .lire',b=>b.dataset.e)==='mort','sans extrait : bouton grisé');
  await p.tap('.carte:nth-child(1) .choix');await p.waitForTimeout(400);ok(await p.textContent('#tour')==='Finale','vote possible quand même');
}
if(sc==='tailles')for(const [i,n] of [8,16,32,64].entries()){
  await p.tap(`.tailles button:nth-child(${i+1})`);await p.waitForSelector('.carte');
  const r=await p.evaluate(()=>{const e=etat;const q=JSON.parse(JSON.stringify(e));while(!lireTournoi(q).rang)q.votes.push(Math.random()<.5?0:1);const t=lireTournoi(q);return [new Set(e.tirage).size,q.votes.length,new Set(t.rang).size]});
  ok(r[0]===n&&r[1]===n-1&&r[2]===n,`${n} morceaux distincts, ${r[1]} duels, classement de ${r[2]}`);
  await p.tap('#quitter');await p.waitForTimeout(100);
}
if(errs.length&&sc!=='secours')console.log(nav,'erreurs',[...new Set(errs)].slice(0,8));
console.log(`[${nav}/${sc}] échecs : ${ko}`);await b.close();
