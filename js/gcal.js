/* Synchronisation facultative avec Google Agenda.
   Envoi : tâches, révisions et routines vers un agenda « Neuronly » créé par l'appli dans le compte de la personne.
   Lecture : événements de son agenda principal, affichés (hachurés) dans le Calendrier.
   Aucun serveur : le navigateur parle directement à Google. Accès demandés, seulement quand l'option est activée :
   - calendar.app.created : créer l'agenda « Neuronly » et gérer ses événements (aucun autre agenda n'est modifiable) ;
   - calendar.events.owned.readonly : lire les événements des agendas dont la personne est propriétaire (lecture seule). */
(function(){
'use strict';
const SC_W='https://www.googleapis.com/auth/calendar.app.created',SC_R='https://www.googleapis.com/auth/calendar.events.owned.readonly',SC_D='https://www.googleapis.com/auth/drive.appdata';
const API='https://www.googleapis.com/calendar/v3/',K='espace_gcal',KE='espace_gcal_ev',BACK=7,AHEAD=60,RB=31,RA=120,GCOL='#4285f4';
const KIND={task:'Tâche',ch:'Révision',ses:'Séance',slot:'Révision',fc:'Flashcards',rt:'Routine'};
let token=null,tokenExp=0,busy=false,timer=null,pending=false,status='';
const KT='espace_gtok';
/* le jeton (valable 1 h) est gardé pour l'onglet en cours : un rechargement ou une mise à jour du site ne remet pas la synchro en pause */
function keep(r){token=r.access_token;tokenExp=Date.now()+((+r.expires_in||3600)-60)*1000;try{sessionStorage.setItem(KT,JSON.stringify({t:token,x:tokenExp,s:r.scope||''}))}catch(e){}}
function forget(){token=null;try{sessionStorage.removeItem(KT)}catch(e){}}
const DENIED='Tu as choisi « Revenir en lieu sûr ». Recommence, puis appuie sur « Paramètres avancés » et sur « Accéder à … (non sécurisé) ».';
const meta=()=>{try{return Object.assign({on:false,push:true,read:true},JSON.parse(localStorage.getItem(K)||'{}'))}catch(e){return{on:false,push:true,read:true}}};
const setMeta=m=>localStorage.setItem(K,JSON.stringify(m));
const cid=()=>(window.APP_CONFIG||{}).googleClientId||'';
const p2=n=>String(n).padStart(2,'0');
const ymd=x=>x.getFullYear()+'-'+p2(x.getMonth()+1)+'-'+p2(x.getDate());
const plus=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return ymd(x)};
const tz=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Paris'}catch(e){return'Europe/Paris'}};
/* empreinte courte (FNV-1a) : identifiants d'événements stables, en hexadécimal (accepté par Google) */
function fnv(s,seed){let h=seed>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(16).padStart(8,'0')}
const hash=s=>fnv(s,2166136261)+fnv(s,0x9747b28c);

window.gcalEnabled=()=>!!(window.driveEnabled&&driveEnabled());
window.gcalOn=()=>!!meta().on;
window.gcalReady=()=>!!token&&Date.now()<tokenExp;
window.gcalMeta=meta;
window.gcalSetOn=v=>{const m=meta();m.on=!!v;setMeta(m)};
/* portée demandée en plus par la connexion Drive, seulement si la personne coche les deux d'un coup dans le questionnaire :
   sinon la connexion Drive ne demande que drive.appdata, et Agenda ne peut jamais la bloquer */
window.gcalExtraScopes=()=>window.__gcalCombine&&meta().on?SC_W+' '+SC_R:'';
function granted(r,...s){try{return google.accounts.oauth2.hasGrantedAllScopes(r,...s)}catch(e){const g=' '+(r.scope||'')+' ';return s.every(x=>g.includes(' '+x+' '))}}
/* jeton obtenu par la connexion Drive : on le reprend s'il couvre l'agenda */
window.gcalAdopt=function(r){if(!r||!r.access_token||!meta().on)return;if(granted(r,SC_W,SC_R)){keep(r);const m=meta();m.granted=true;setMeta(m);setTimeout(()=>{syncAll().catch(()=>{})},50)}};
function loadGsi(){return new Promise((ok,ko)=>{if(window.google&&google.accounts&&google.accounts.oauth2)return ok();
  const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=()=>ko(new Error('Impossible de charger Google (réseau ou bloqueur de publicités).'));document.head.append(s)})}
window.gcalWarm=()=>{try{loadGsi().catch(()=>{})}catch(e){}};
window.gcalSignIn=function(){
  const go=()=>new Promise((ok,ko)=>{
    const sc=SC_W+' '+SC_R;/* Drive n'est pas redemandé : Google rend aussi les accès déjà donnés (include_granted_scopes), repris par driveAdopt */
    const c=google.accounts.oauth2.initTokenClient({client_id:cid(),scope:sc,
      callback:r=>{if(r.error)return ko(new Error(r.error==='access_denied'?DENIED:(r.error_description||r.error)));
        if(!granted(r,SC_W)||!granted(r,SC_R))return ko(new Error('Coche les deux accès à Google Agenda dans la fenêtre Google, puis réessaie.'));
        keep(r);const m=meta();m.granted=true;setMeta(m);
        try{window.driveAdopt&&driveAdopt(r)}catch(e){}ok(token)},
      error_callback:e=>ko(new Error(e&&e.type==='popup_closed'?'Fenêtre fermée avant la fin.':'Connexion Google impossible ('+((e&&e.type)||'erreur')+').'))});
    c.requestAccessToken({prompt:meta().granted?'':'consent'})});
  return(window.google&&google.accounts&&google.accounts.oauth2)?go():loadGsi().then(go)};

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function api(path,opt,tries){
  if(!gcalReady())throw new Error('Google Agenda : reconnexion nécessaire.');
  const o=Object.assign({},opt||{});o.headers=Object.assign({authorization:'Bearer '+token},o.body?{'content-type':'application/json'}:{},o.headers||{});
  const r=await window.__gcalFetch(API+path,o);
  if(r.status===401){forget();throw new Error('Google Agenda : reconnexion nécessaire.')}
  if((r.status===429||r.status===403||r.status>=500)&&(tries||0)<5){let why='';try{why=JSON.stringify(await r.clone().json())}catch(e){}
    if(r.status!==403||/rateLimit|quota/i.test(why)){await sleep(800*2**(tries||0)+Math.random()*300);return api(path,opt,(tries||0)+1)}}
  return r}
window.__gcalFetch=(u,o)=>fetch(u,o);
const okJson=async r=>{if(!r.ok){let m='';try{m=((await r.json()).error||{}).message||''}catch(e){}const e=new Error('Google Agenda : erreur '+r.status+(m?' ('+m+')':''));e.status=r.status;throw e}return r.status===204?{}:r.json()};

/* agenda dédié « Neuronly » : retrouvé par son identifiant (gardé ici et dans la sauvegarde), sinon créé */
const CAL_DESC='Tâches, révisions et routines envoyées par Neuronly (https://maiissa14.github.io/Neuronly/). Modifie-les dans Neuronly : les changements faits ici seraient remplacés.';
async function ensureCal(){
  const m=meta();let id=m.calId||(S.set&&S.set.gcalId)||'';
  if(id){const r=await api('calendars/'+encodeURIComponent(id));if(r.ok){if(m.calId!==id){m.calId=id;setMeta(m)}
    /* ancien nom de l'appli : l'agenda « Planner » déjà créé prend le nouveau nom, une seule fois */
    if(!m.renamed){try{const c=await r.json();if(c.summary==='Planner')await api('calendars/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({summary:'Neuronly',description:CAL_DESC})});m.renamed=1;setMeta(m)}catch(e){}}
    return id}
    if(r.status!==404&&r.status!==403&&r.status!==410)await okJson(r)}
  const c=await okJson(await api('calendars',{method:'POST',body:JSON.stringify({summary:'Neuronly',description:CAL_DESC,timeZone:tz()})}));
  m.calId=c.id;setMeta(m);try{S.set.gcalId=c.id;persist()}catch(e){}return c.id}

/* ce que l'appli doit envoyer : une entrée par élément et par jour, dans la fenêtre [-7 j ; +60 j] */
window.gcalDesired=function(){
  const t0=TODAY(),out=new Map(),Z=tz(),was=window.__inCal;window.__inCal=0;
  try{for(let i=-BACK;i<=AHEAD;i++){const d=plus(t0,i);let L=[];try{L=dayItems(d)||[]}catch(e){}
    for(const it of L){if(!KIND[it.k])continue;
      const key=it.k+':'+(it.k==='slot'?it.slot:it.id)+':'+d,id='pl'+hash(key);
      const sum=(it.done?'✓ ':'')+(it.k==='ch'?'Révision · ':it.k==='ses'&&it.sub?it.sub+' · ':'')+(it.t||KIND[it.k]);
      const ev={id,summary:sum.slice(0,250),description:(it.sub||KIND[it.k])+' · ajouté par Neuronly',
        extendedProperties:{private:{app:'planner',k:it.k}},reminders:{useDefault:true},transparency:it.done?'transparent':'opaque'};
      if(it.st!=null&&!it.all){const en=Math.max(it.st+5,it.en!=null?it.en:it.st+30);
        const at=m=>{const dd=plus(d,Math.floor(m/1440)),mm=m%1440;return{dateTime:dd+'T'+p2(Math.floor(mm/60))+':'+p2(mm%60)+':00',timeZone:Z}};
        ev.start=at(it.st);ev.end=at(en)}
      else{ev.start={date:d};ev.end={date:plus(d,1)}}
      ev.extendedProperties.private.h=hash(JSON.stringify([ev.summary,ev.description,ev.start,ev.end,ev.transparency]));
      out.set(id,ev)}}}
  finally{window.__inCal=was}
  return out};

async function listAll(path){const out=[];let pt='';do{const j=await okJson(await api(path+(pt?'&pageToken='+encodeURIComponent(pt):'')));out.push(...(j.items||[]));pt=j.nextPageToken}while(pt);return out}
async function pool(jobs,n){let i=0,err=null;await Promise.all(Array.from({length:Math.min(n,jobs.length)},async()=>{while(i<jobs.length){const j=jobs[i++];try{await j()}catch(e){if(e.status===401||/reconnexion/.test(e.message))throw e;err=err||e}}}));if(err)throw err}

window.gcalPush=async function(){
  const m=meta();if(!m.on||m.push===false)return{ins:0,upd:0,del:0};
  const cal=await ensureCal(),C='calendars/'+encodeURIComponent(cal)+'/events',want=gcalDesired();
  const t0=TODAY(),tmin=new Date(plus(t0,-BACK)+'T00:00:00').toISOString(),tmax=new Date(plus(t0,AHEAD+1)+'T00:00:00').toISOString();
  const have=await listAll(C+'?singleEvents=true&maxResults=2500&privateExtendedProperty='+encodeURIComponent('app=planner')+'&timeMin='+encodeURIComponent(tmin)+'&timeMax='+encodeURIComponent(tmax)+'&fields=nextPageToken,items(id,extendedProperties)');
  const hv=new Map(have.map(e=>[e.id,e])),jobs=[];let ins=0,upd=0,del=0;
  const put=ev=>api(C+'/'+encodeURIComponent(ev.id),{method:'PUT',body:JSON.stringify(Object.assign({status:'confirmed'},ev))}).then(okJson);
  for(const[id,ev]of want){const h=hv.get(id);
    if(!h)jobs.push(async()=>{const r=await api(C,{method:'POST',body:JSON.stringify(ev)});if(r.status===409)await put(ev);else await okJson(r);ins++});
    else if(((h.extendedProperties||{}).private||{}).h!==ev.extendedProperties.private.h)jobs.push(async()=>{await put(ev);upd++})}
  for(const e of have)if(!want.has(e.id))jobs.push(async()=>{const r=await api(C+'/'+encodeURIComponent(e.id),{method:'DELETE'});if(r.status!==404&&r.status!==410)await okJson(r);del++});
  await pool(jobs,3);return{ins,upd,del}};

/* lecture de l'agenda principal (lecture seule) */
window.gcalPull=async function(){
  const m=meta();if(!m.on||m.read===false)return 0;
  const t0=TODAY(),tmin=new Date(plus(t0,-RB)+'T00:00:00').toISOString(),tmax=new Date(plus(t0,RA)+'T00:00:00').toISOString();
  const L=await listAll('calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=2500&timeMin='+encodeURIComponent(tmin)+'&timeMax='+encodeURIComponent(tmax)+'&fields=nextPageToken,items(id,status,summary,location,htmlLink,start,end,transparency)');
  const ev=L.filter(e=>e.status!=='cancelled'&&e.start).map(e=>({i:e.id,t:e.summary||'(Sans titre)',l:e.location||'',u:e.htmlLink||'',
    s:e.start.dateTime||e.start.date,e:(e.end&&(e.end.dateTime||e.end.date))||'',a:!e.start.dateTime}));
  localStorage.setItem(KE,JSON.stringify({at:Date.now(),ev}));idx=null;return ev.length};

/* index par jour des événements Google lus */
let idx=null;
function index(){if(idx)return idx;idx={};let c={};try{c=JSON.parse(localStorage.getItem(KE)||'{}')}catch(e){}
  (c.ev||[]).forEach((e,n)=>{const id='gc_'+n;
    if(e.a){let d=e.s.slice(0,10);const end=(e.e||plus(d,1)).slice(0,10);let k=0;do{(idx[d]=idx[d]||[]).push({k:'gc',id,t:e.t,col:GCOL,all:1,st:null,en:null,done:false,sub:'Google Agenda'});d=plus(d,1)}while(d<end&&++k<62)}
    else{const s=new Date(e.s),en=new Date(e.e||e.s);let d=ymd(s);const last=ymd(new Date(en.getTime()-1));let k=0;
      while(d<=last&&k++<62){const st=d===ymd(s)?s.getHours()*60+s.getMinutes():0,fin=d===ymd(en)?en.getHours()*60+en.getMinutes():1440;
        if(fin>st||d===ymd(s))(idx[d]=idx[d]||[]).push({k:'gc',id,t:e.t,col:GCOL,all:false,st,en:Math.max(fin,st+15),done:false,sub:'Google Agenda'});d=plus(d,1)}}});
  return idx}
window.gcalEvent=n=>{try{return(JSON.parse(localStorage.getItem(KE)||'{}').ev||[])[n]}catch(e){return null}};
/* reprise du jeton gardé pour cet onglet (aussi pour la sauvegarde Drive s'il la couvre) */
try{const o=JSON.parse(sessionStorage.getItem(KT)||'null');if(o&&o.t&&o.x>Date.now()+60000&&meta().on){token=o.t;tokenExp=o.x;
  const r={access_token:o.t,expires_in:Math.round((o.x-Date.now())/1000)+60,scope:o.s};
  setTimeout(()=>{try{window.driveAdopt&&driveAdopt(r)}catch(e){}syncAll().catch(()=>{})},1500)}}catch(e){}
const di=window.dayItems;
window.dayItems=function(date){const L=di.apply(this,arguments);const m=meta();if(!window.__inCal||!m.on||m.read===false)return L;
  const g=index()[date];return g?L.concat(g.map(x=>Object.assign({},x))):L};

/* synchronisation complète : envoi puis lecture */
const setStatus=t=>{status=t;const e=document.getElementById('gcst');if(e)e.textContent=t};
async function syncAll(){
  if(!meta().on||!gcalReady())return;if(busy){pending=true;return}busy=true;setStatus('Synchronisation en cours…');
  try{const r=await gcalPush();const n=await gcalPull();const m=meta();m.last=Date.now();m.granted=true;m.dirty=false;setMeta(m);
    setStatus('À jour à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})+((r.ins||r.upd||r.del)?' · '+[r.ins&&r.ins+' ajouté(s)',r.upd&&r.upd+' modifié(s)',r.del&&r.del+' supprimé(s)'].filter(Boolean).join(', '):'')+(meta().read!==false?' · '+n+' événement(s) Google lus':''));
    if(window.__getView&&__getView()==='cal')render()}
  catch(e){setStatus(e.message||'Erreur de synchronisation')}
  finally{busy=false;if(pending){pending=false;schedule(3000)}}}
window.gcalSync=syncAll;
/* sans sauvegarde Drive : le prochain appui renouvelle l'accès quand des changements attendent (avec Drive, c'est la connexion Drive qui le fait) */
let lastTry=0;
document.addEventListener('pointerdown',()=>{try{const m=meta();
  if(!m.on||!m.granted||!m.dirty||busy||!gcalEnabled()||(window.driveLinked&&driveLinked()))return;
  if(gcalReady()&&tokenExp-Date.now()>300000)return;
  if(!(window.google&&google.accounts&&google.accounts.oauth2)){loadGsi().catch(()=>{});return}
  if(Date.now()-lastTry<120000)return;lastTry=Date.now();
  gcalSignIn().then(()=>syncAll()).catch(e=>setStatus(e.message||'Connexion Google impossible'))}catch(e){}},true);
function schedule(ms){const m0=meta();if(!m0.on)return;if(!gcalReady()){if(!m0.dirty){m0.dirty=true;setMeta(m0)}return}clearTimeout(timer);timer=setTimeout(syncAll,ms==null?15000:ms)}
window.gcalSchedule=schedule;
const _p=persist;persist=function(){_p.apply(this,arguments);schedule()};
/* lecture fraîche quand on ouvre le Calendrier (au plus toutes les 10 minutes) */
setInterval(()=>{const m=meta();if(m.on&&gcalReady()&&!busy&&Date.now()-(m.last||0)>600000)syncAll()},60000);

/* ---------- interface ---------- */
const st=document.createElement('style');st.textContent=`.chip[data-id^="gc_"],.blk[data-id^="gc_"],[data-a="rtday"][data-id^="gc_"]{background:repeating-linear-gradient(135deg,color-mix(in srgb,${GCOL} 34%,transparent) 0 5px,color-mix(in srgb,${GCOL} 16%,transparent) 5px 10px)!important;color:var(--fg)!important;box-shadow:inset 3px 0 0 ${GCOL}}
.gclg{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--fg2)}.gclg i{width:18px;height:10px;border-radius:3px;background:repeating-linear-gradient(135deg,color-mix(in srgb,${GCOL} 34%,transparent) 0 4px,color-mix(in srgb,${GCOL} 16%,transparent) 4px 8px);box-shadow:inset 2px 0 0 ${GCOL}}`;
document.head.append(st);
const rt=ACT.rtday;
ACT.rtday=function(el){const id=String(el.dataset.id||'');if(!id.startsWith('gc_'))return rt.apply(this,arguments);
  const e=gcalEvent(+id.slice(3));if(!e)return;
  const when=e.a?new Date(e.s.slice(0,10)+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})+' · toute la journée'
    :new Date(e.s).toLocaleString('fr-FR',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+(e.e?' – '+new Date(e.e).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'');
  dlg(`<div class="gclg"><i></i>Google Agenda</div><h2 style="margin:6px 0">${esc(e.t)}</h2><p class="mut" style="margin:0 0 6px">${esc(when)}</p>${e.l?`<p class="sm" style="margin:0 0 6px">${esc(e.l)}</p>`:''}<p class="tiny mut">Cet événement vient de ton agenda Google : il se modifie dans Google Agenda.</p>${/^https:\/\/(www\.)?google\.com\//.test(e.u)?`<p><a class="btn" href="${esc(e.u)}" target="_blank" rel="noopener">Ouvrir dans Google Agenda</a></p>`:''}`)};
const vc=VIEWS.cal;
VIEWS.cal=function(){const h=vc.apply(this,arguments),m=meta();if(!m.on||!gcalEnabled())return h;
  const ready=gcalReady();if(ready&&!busy&&Date.now()-(m.last||0)>600000)setTimeout(syncAll,0);
  if(!ready)return`<div class="banner">Synchronisation Google Agenda en pause (l’accès Google dure 1 heure). <button class="btn sm" data-a="gcnow">Reprendre</button><div class="tiny mut" style="margin-top:4px">Si Google affiche « Google n’a pas validé cette application », appuie sur « Paramètres avancés » puis « Accéder à … (non sécurisé) », pas sur « Revenir en lieu sûr ».</div></div>`+h;
  if(m.read===false)return h;
  const lg=`<div style="margin-top:6px"><span class="gclg"><i></i>Hachuré : événements de ton Google Agenda</span></div>`,r=/(<h1>Calendrier<\/h1><div class="sub">[^<]*<\/div>)/;
  return r.test(h)?h.replace(r,'$1'+lg):lg+h};
const sv=VIEWS.set;
VIEWS.set=function(){const h=sv.apply(this,arguments);if(!gcalEnabled())return h;window.gcalWarm();
  const m=meta(),rd=gcalReady(),ck=(k,l,s)=>`<label class="row" style="gap:8px;margin:4px 0;align-items:flex-start"><input type="checkbox" data-c="gcopt" data-k="${k}" ${m[k]!==false?'checked':''} style="width:18px;height:18px;margin-top:2px"><span><b class="sm">${l}</b><br><span class="tiny mut">${s}</span></span></label>`;
  const card=`<div class="card" id="gccard"><h2>Google Agenda</h2>
   <div class="sm mut">Facultatif. Tes tâches, révisions et routines (7 jours passés et 60 jours à venir) sont envoyées dans un agenda « Neuronly » créé dans ton compte Google, et mises à jour ou supprimées en même temps que dans l’appli. Tes événements Google s’affichent, hachurés, dans le Calendrier. L’appli ne peut modifier que l’agenda « Neuronly » : ton agenda principal est seulement lu. Aucun serveur de notre côté.</div>
   ${m.on?`<div style="margin-top:8px">${ck('push','Envoyer mes tâches, révisions et routines','Dans l’agenda « Neuronly » de ton compte Google.')}${ck('read','Afficher mes événements Google dans le Calendrier','Lecture seule de ton agenda principal.')}</div>
   <div class="sm" style="margin-top:6px">État : <b id="gcst">${esc(rd?(status||'connecté'):'en pause : reconnecte-toi pour reprendre')}</b>${m.last?' · dernière synchro '+esc(new Date(m.last).toLocaleString('fr-FR')):''}</div>
   <div class="row" style="margin-top:8px;flex-wrap:wrap">${`<button class="btn pri" data-a="gcnow">${rd?'Synchroniser maintenant':'Se reconnecter'}</button>`}<button class="btn" data-a="gcoff">Désactiver</button></div>`
   :`<div class="row" style="margin-top:8px"><button class="btn pri" data-a="gcon">Activer la synchronisation</button></div><div class="tiny mut" style="margin-top:6px">Google te demandera l’autorisation à ce moment-là. Si Google affiche « Google n’a pas validé cette application », c’est normal pour une appli personnelle : clique sur « Paramètres avancés » puis « Accéder à Neuronly ».</div>`}
   <div class="tiny mut" style="margin-top:8px">L’accès Google dure 1 heure : après une pause, un clic sur « Se reconnecter » (ou « Reprendre ») relance la synchro. Sur iPhone et iPad, pour voir ces agendas dans l’app Calendrier : Réglages > Calendrier > Comptes (ou Réglages > Apps > Calendrier > Comptes) > Ajouter un compte > Google, puis active « Calendriers ».</div></div>`;
  const i=h.indexOf('<div class="card" id="drvcard">');
  if(i<0)return h+card;const j=h.indexOf('</div></div>',i);return j<0?h+card:h.slice(0,j+12)+card+h.slice(j+12)};
ACT.gcon=async function(){const s=document.querySelector('#gccard .btn.pri');if(s)s.textContent='Connexion…';
  const m=meta();m.on=true;setMeta(m);
  try{await gcalSignIn();await syncAll();toast('Google Agenda connecté');render()}
  catch(e){const m2=meta();if(!m2.granted){m2.on=false;setMeta(m2)}toast(e.message||'Connexion impossible');render()}};
ACT.gcnow=async function(){try{if(!gcalReady())await gcalSignIn();await syncAll();render()}catch(e){toast(e.message||'Échec')}};
ACT.gcoff=async function(){
  const m=meta();const del=m.calId&&gcalReady()?await confirmDlg('Supprimer aussi l’agenda « Neuronly » de Google ?','La synchronisation s’arrête dans tous les cas. Si tu supprimes l’agenda, ses événements disparaissent de Google Agenda ; sinon ils restent tels quels. Tes données dans l’appli ne changent pas.','Supprimer l’agenda'):false;
  if(del){try{await okJson(await api('calendars/'+encodeURIComponent(m.calId),{method:'DELETE'}));m.calId='';try{S.set.gcalId='';persist()}catch(e){}}catch(e){toast(e.message)}}
  m.on=false;m.last=0;m.granted=false;setMeta(m);forget();localStorage.removeItem(KE);idx=null;clearTimeout(timer);
  toast(del?'Synchronisation arrêtée et agenda supprimé':'Synchronisation arrêtée');render()};
/* « Mon compte » : services Google connectés, avec leur interrupteur */
const va=VIEWS.acct;
if(va)VIEWS.acct=function(){const h=va.apply(this,arguments);if(!gcalEnabled())return h;
  const dl=window.driveLinked&&driveLinked(),dr=window.driveReady&&driveReady(),m=meta(),gr=gcalReady();
  const svc=[dl&&'Drive',m.on&&'Agenda'].filter(Boolean);
  const line=(n,state,btns)=>`<div class="row" style="gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><b style="min-width:130px">${n}</b><span class="mut sm grow">${state}</span>${btns}</div>`;
  const card=`<div class="card" id="acsvc"><h2 style="margin-top:0">Services Google</h2><p class="sm" style="margin:0">${svc.length?'Connecté à Google : '+svc.join(', '):'Aucun service Google activé'}</p>
   ${line('Google Drive',dl?(dr?'Sauvegarde automatique active':'Activé, en pause'):'Non activé',dl?'':'<button class="btn sm" data-a="acctlink">Activer</button>')}
   ${line('Google Agenda',m.on?(gr?'Synchronisé'+(m.last?' · '+esc(new Date(m.last).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})):''):'Activé, en pause'):'Non activé',
     m.on?(gr?'':'<button class="btn sm" data-a="gcnow">Reprendre</button>')+'<button class="btn sm" data-a="gcoff">Désactiver</button>':'<button class="btn sm pri" data-a="gcon">Activer</button>')}
   <p class="tiny mut" style="margin:10px 0 0">Google Agenda : tes tâches, révisions et routines vont dans un agenda « Neuronly » de ton compte, et tes événements Google s’affichent dans le Calendrier. Réglages détaillés dans Paramètres.</p></div>`;
  return (m.on&&!dl?h.replace('Aucun compte Google n’est connecté.','La sauvegarde Google Drive n’est pas activée.'):h)+card};
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset||el.dataset.c!=='gcopt')return;const m=meta();m[el.dataset.k]=el.checked;setMeta(m);
  if(el.dataset.k==='read'&&!el.checked){localStorage.removeItem(KE);idx=null}
  if(gcalReady())syncAll();else render()});
})();
