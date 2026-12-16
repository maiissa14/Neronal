/* Couche « services » : fournit les services de fichiers, de téléchargement et d’IA sous forme statique.
   - assets   : fichiers gardés dans le navigateur (IndexedDB), adresse interne /_blob/ID
   - downloads: téléchargement par le navigateur
   - sample   : IA Gemini avec la clé de la personne (18 ans et plus seulement)
   - db       : supprimé (plus de copie en ligne)  */
(function(){
'use strict';
const PROFILE_KEY='espace_profile_v1', KEY_KEY='espace_gemini_key', MODEL_KEY='espace_gemini_model', EXPORT_KEY='espace_last_export';

/* ---------- stockage durable ---------- */
const storage={persisted:null,
 async ask(){try{if(navigator.storage&&navigator.storage.persist){this.persisted=await navigator.storage.persisted()||await navigator.storage.persist()}}catch(e){this.persisted=null}return this.persisted},
 async estimate(){try{return await navigator.storage.estimate()}catch(e){return null}}};
window.AppStorage=storage;

/* ---------- profil et clé (localStorage) ---------- */
window.getProfile=()=>{try{return JSON.parse(localStorage.getItem(PROFILE_KEY)||'null')}catch(e){return null}};
window.setProfile=p=>localStorage.setItem(PROFILE_KEY,JSON.stringify(p));
window.isAdult=()=>{const p=getProfile();return !!p&&(p.A||{})['1.2']==='18 à 24 ans'||!!p&&(p.A||{})['1.2']==='25 ans et plus'};
window.aiKey=()=>localStorage.getItem(KEY_KEY)||'';
window.aiAvailable=()=>isAdult()&&!!aiKey()&&!!(getProfile()||{}).aiConsent;
window.aiVisible=()=>isAdult()&&((getProfile()||{}).wantAI!=='non'||aiAvailable());   // cachée pour les mineurs et pour qui a choisi « sans IA »
window.lastExport=()=>+localStorage.getItem(EXPORT_KEY)||0;
window.markExport=()=>localStorage.setItem(EXPORT_KEY,String(Date.now()));

/* ---------- fichiers : IndexedDB ---------- */
let dbp=null;
function idb(){return dbp||(dbp=new Promise((ok,ko)=>{const r=indexedDB.open('espace_files',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)}))}
async function tx(mode,fn){const d=await idb();return new Promise((ok,ko)=>{const t=d.transaction('f',mode),s=t.objectStore('f');const rq=fn(s);t.oncomplete=()=>ok(rq&&rq.result);t.onerror=()=>ko(t.error);t.onabort=()=>ko(t.error)})}
const Files={
 async put(blob,name){const id='f'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);await tx('readwrite',s=>s.put({blob,name:name||'',type:blob.type||''},id));return id},
 async putId(id,blob,name){return tx('readwrite',s=>s.put({blob,name:name||'',type:blob.type||''},id))},
 async get(id){return tx('readonly',s=>s.get(id))},
 async del(id){return tx('readwrite',s=>s.delete(id))},
 async all(){const d=await idb();return new Promise((ok,ko)=>{const o=[],r=d.transaction('f').objectStore('f').openCursor();r.onsuccess=()=>{const c=r.result;if(c){o.push([c.key,c.value]);c.continue()}else ok(o)};r.onerror=()=>ko(r.error)})},
 async clear(){return tx('readwrite',s=>s.clear())}
};
window.AppFiles=Files;
const urlCache=new Map();
async function blobUrl(u){const id=u.slice(7);if(urlCache.has(id))return urlCache.get(id);const rec=await Files.get(id);if(!rec)return null;const b=URL.createObjectURL(rec.blob);urlCache.set(id,b);return b}
const assets={async upload(f){
  const blob=f instanceof Blob?f:new Blob([f]);
  const id=await Files.put(blob,f.name||'');
  return{url:'/_blob/'+id,contentType:blob.type||''}}};

/* fetch('idb:…') et réécriture des liens/images idb: dans la page */
const _fetch=window.fetch.bind(window);
window.fetch=async function(u,o){if(typeof u==='string'&&u.startsWith('/_blob/')){const rec=await Files.get(u.slice(7));if(!rec)throw new Error('Fichier introuvable');return new Response(rec.blob)}return _fetch(u,o)};
function fix(el){const v=el.getAttribute&&el.getAttribute('src');if(v&&v.startsWith('/_blob/')){el.setAttribute('data-blob',v);blobUrl(v).then(b=>{if(b)el.setAttribute('src',b)})}}
new MutationObserver(ms=>{for(const m of ms){if(m.type==='attributes')fix(m.target);for(const n of m.addedNodes){if(n.nodeType!==1)continue;fix(n);n.querySelectorAll&&n.querySelectorAll('[src^="/_blob/"]').forEach(fix)}}})
 .observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});

/* ---------- téléchargement ---------- */
const downloads={async save({filename,data}){
  const b=data instanceof Blob?data:new Blob([data],{type:/\.json$/.test(filename)?'application/json':'text/plain'});
  const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}};

/* ---------- Gemini ---------- */
const API='https://generativelanguage.googleapis.com/v1beta/';
/* modèles de l'offre gratuite, du plus rapide et fiable au plus ancien */
const PREFERRED=['gemini-3.5-flash-lite','gemini-3.6-flash','gemini-3.8-flash','gemini-3.1-flash-lite','gemini-3-flash-preview','gemini-2.5-flash-lite'];
const PAIDONLY=/^gemini-(4-(carbon|neon)|3\.1-pro|3\.5-flash$|2\.5-flash$|2\.5-pro)/;
window.geminiModel=()=>{const m=localStorage.getItem(MODEL_KEY);return m&&!PAIDONLY.test(m)?m:PREFERRED[0]};
window.geminiSetModel=m=>localStorage.setItem(MODEL_KEY,m);
window.geminiSetKey=k=>{k?localStorage.setItem(KEY_KEY,k):localStorage.removeItem(KEY_KEY)};
function gerr(code,message,status){const e=new Error(message);e.code=code;e.status=status;return e}
async function b64(blob){return new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(blob)})}
/* réflexion limitée : réponses plus rapides (les modèles qui refusent ce réglage sont mémorisés) */
let NOTHINK={};try{NOTHINK=JSON.parse(localStorage.getItem('espace_nothink')||'{}')}catch(e){}
function thinkCfg(model,opt){
  if(NOTHINK[model])return null;const deep=opt&&opt.effort==='high',mid=opt&&opt.effort==='medium';
  if(deep)return null;
  if(/gemini-2\.5-flash/.test(model))return{thinkingBudget:mid?512:0};
  if(/gemini-2\.5-pro/.test(model))return{thinkingBudget:mid?1024:128};
  if(/gemini-([3-9]|\d\d)/.test(model))return{thinkingLevel:'low'};
  return null}
function abortErr(e,ac){
  const w=ac&&ac.__why;
  if(w==='cancel')return gerr('cancel','Demande annulée.');
  if(w==='first')return gerr('timeout','Google n’a rien renvoyé en '+Math.round((ac.__ms||25000)/1000)+' secondes avec le modèle '+(ac.__model||'')+'. Ce modèle est sans doute surchargé en ce moment.');
  if(w==='stall')return gerr('timeout','Gemini s’est arrêté en cours de réponse (rien reçu pendant 30 secondes). Réessaie.');
  if(e&&e.code)return e;
  return gerr('net','Connexion à Gemini impossible : vérifie ta connexion internet.')}
async function call(parts,opt,key,model){
  opt=opt||{};model=model||geminiModel();const P=opt.prog;
  const body={contents:[{role:'user',parts}],generationConfig:{temperature:opt.json?.2:.6}};
  if(opt.json)body.generationConfig.responseMimeType='application/json';
  const tc=thinkCfg(model,opt);if(tc)body.generationConfig.thinkingConfig=tc;
  const ac=new AbortController();ac.__model=model;ac.__ms=opt.firstMs||25000;
  const ctl=opt.ctl||{};ctl.abort=()=>{ac.__why='cancel';ac.abort()};if(P)P.ctl=ctl;
  let tm=setTimeout(()=>{ac.__why='first';ac.abort()},opt.firstMs||25000);
  const t0=performance.now();P&&P.step(1);
  let r;
  try{r=await _fetch(API+'models/'+model+':streamGenerateContent?alt=sse',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify(body),signal:ac.signal})}
  catch(e){clearTimeout(tm);throw abortErr(e,ac)}
  if(!r.ok){clearTimeout(tm);let m='';try{m=(await r.json()).error.message}catch(e){}
   if(r.status===400&&tc&&/think/i.test(m)){NOTHINK[model]=1;try{localStorage.setItem('espace_nothink',JSON.stringify(NOTHINK))}catch(e){}return call(parts,opt,key,model)}
   if(r.status===429){const z=/limit: ?0\b|free_tier/i.test(m)&&/limit: ?0\b/.test(m);throw gerr(z?'model':'quota',z?'Le modèle '+model+' n’est pas inclus dans l’offre gratuite de ta clé.':'Limite gratuite de Gemini atteinte pour le modèle '+model+'. Réessaie dans quelques minutes (ou demain). Message de Google : '+m.slice(0,140),429)}
   if(r.status===400&&/API key/i.test(m))throw gerr('key','Clé Gemini refusée : vérifie-la dans Paramètres.',400);
   if(r.status===403||r.status===401)throw gerr('key','Clé Gemini refusée ou non autorisée : vérifie-la dans Paramètres.',r.status);
   if(r.status===404)throw gerr('model','Le modèle '+model+' n’existe plus chez Google.',404);
   if(r.status>=500)throw gerr('busy','Le modèle '+model+' est surchargé chez Google ('+r.status+'). Réessaie dans un moment.',r.status);
   throw gerr('api','Erreur Gemini ('+r.status+') '+m.slice(0,160),r.status)}
  P&&P.step(2);
  let text='',fin='',buf='',first=0,apiErr=null;
  const eat=chunk=>{buf+=chunk;let i;
    while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i).trim();buf=buf.slice(i+1);
      if(!line.startsWith('data:'))continue;let j;try{j=JSON.parse(line.slice(5))}catch(e){continue}
      if(j.error){apiErr=gerr('api','Erreur Gemini : '+String(j.error.message||'').slice(0,160));continue}
      const c=j.candidates&&j.candidates[0];if(!c)continue;
      const t=((c.content&&c.content.parts)||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');
      if(t){if(!text){first=performance.now();P&&P.step(3)}text+=t;P&&P.text(text);try{opt.onText&&opt.onText(text)}catch(e){}}
      if(c.finishReason)fin=c.finishReason}};
  try{
    if(r.body&&r.body.getReader){const rd=r.body.getReader(),dec=new TextDecoder();
      for(;;){const x=await rd.read();if(x.done)break;
        if(text){clearTimeout(tm);tm=setTimeout(()=>{ac.__why='stall';ac.abort()},30000)}
        eat(dec.decode(x.value,{stream:true}))}
      eat('\n')}
    else eat((await r.text())+'\n')}
  catch(e){throw abortErr(e,ac)}
  finally{clearTimeout(tm)}
  if(apiErr&&!text)throw apiErr;
  if(!text)throw gerr('empty',fin==='SAFETY'||fin==='PROHIBITED_CONTENT'?'Gemini a refusé de répondre à cette demande (contenu jugé sensible).':'Gemini n’a rien répondu. Réessaie.');
  P&&P.step(4);
  window.__aiLast={model,thinking:tc,firstMs:Math.round((first||performance.now())-t0),totalMs:Math.round(performance.now()-t0),chars:text.length};
  return{text,truncated:fin==='MAX_TOKENS'}}
async function sampleOnce(input,opt){
  opt=opt||{};
  if(!aiAvailable())throw gerr('noai','L’IA n’est pas connectée. Va dans Paramètres > IA.');
  let text=typeof input==='string'?input:input.map(m=>m.content).join('\n');
  const parts=[{text}];
  for(const im of(opt.images||[]))parts.push({inline_data:{mime_type:im.type||'image/jpeg',data:await b64(im)}});
  const key=aiKey(),m0=geminiModel();
  try{return await call(parts,opt,key,m0)}
  catch(e){
    if(!['timeout','busy','model'].includes(e.code))throw e;
    /* plan B : un autre modèle gratuit, le plus léger disponible */
    let alt=null;
    try{const r=await _fetch(API+'models?pageSize=200',{headers:{'x-goog-api-key':key}});const names=((await r.json()).models||[]).map(x=>x.name.replace('models/',''));
      alt=PREFERRED.find(x=>x!==m0&&names.includes(x)&&/lite/.test(x))||PREFERRED.find(x=>x!==m0&&names.includes(x))}catch(_){}
    if(!alt)throw e;
    opt.prog&&opt.prog.note&&opt.prog.note('Le modèle '+m0+' ne répond pas : essai avec '+alt+'…');
    try{const r=await call(parts,Object.assign({},opt,{firstMs:40000}),key,alt);if(e.code==='model')geminiSetModel(alt);window.__aiFallback=[m0,alt];return r}
    catch(e2){if(e2.code==='cancel')throw e2;throw gerr(e2.code,e.message+' Essai avec '+alt+' : '+e2.message,e2.status)}}}
const sample=function(input,opt){
  opt=Object.assign({},opt||{});
  return new Promise((ok,ko)=>{
    const run=async()=>{
      const P=opt.quiet||!window.__aiProg?null:window.__aiProg(opt.label);
      try{const r=await sampleOnce(input,Object.assign({},opt,{prog:P}));P&&P.done();ok(r)}
      catch(e){
        if(!P||e.code==='cancel'||e.code==='noai'){P&&P.close();return ko(e)}
        P.fail(e.message,e.code==='key'||e.code==='model'?null:run,()=>ko(e))}};
    run()})};
sample.json=async function(prompt,opt){
  const r=await sample(prompt,Object.assign({},opt,{json:true}));
  try{return JSON.parse(r.text.replace(/^```(?:json)?\s*|\s*```$/g,''))}catch(e){throw gerr('invalid_json','Réponse illisible.')}};
window.geminiTest=async function(key,onStep){
  /* vérifie la clé et choisit un modèle disponible gratuitement : 2 appels légers, 15 s maximum chacun */
  const step=(n,t)=>{try{onStep&&onStep(n,t)}catch(e){}};
  const timed=async(url,o,what)=>{const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),15000);
    try{return await _fetch(url,Object.assign({},o,{signal:ac.signal}))}
    catch(e){if(e&&e.name==='AbortError')throw gerr('timeout','Google ne répond pas après 15 secondes ('+what+'). Vérifie ta connexion internet et réessaie.');throw gerr('net','Connexion à Google impossible : vérifie ta connexion internet.')}
    finally{clearTimeout(tm)}};
  step(1,'Vérification de la clé…');
  const r=await timed(API+'models?pageSize=200',{headers:{'x-goog-api-key':key}},'vérification de la clé');
  if(!r.ok)throw gerr('key',r.status===400||r.status===403?'Clé refusée par Google : vérifie que tu as copié toute la clé.':'Clé refusée par Google ('+r.status+').',r.status);
  const names=((await r.json()).models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>m.name.replace('models/',''));
  const pick=PREFERRED.find(p=>names.includes(p))||names.find(n=>/flash/.test(n)&&!/(preview|live|tts|image|audio|thinking)/.test(n))||names[0];
  if(!pick)throw gerr('model','Aucun modèle utilisable avec cette clé.');
  /* essai de génération sur le modèle qui servira vraiment ; s'il ne répond pas, on passe au suivant */
  step(2,'Connexion à Gemini…');
  const cands=[pick].concat(PREFERRED.filter(x=>x!==pick&&names.includes(x))).slice(0,3);let last=null;
  for(const m of cands){
    try{const g=await timed(API+'models/'+m+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{role:'user',parts:[{text:'Réponds seulement : ok'}]}],generationConfig:Object.assign({maxOutputTokens:16,temperature:0},thinkCfg(m,{})?{thinkingConfig:thinkCfg(m,{})}:{})})},'premier message');
      if(g.ok){step(3,'Réponse reçue');return m}
      let msg='';try{msg=(await g.json()).error.message}catch(e){}
      if(g.status===401||g.status===403)throw gerr('key','Clé refusée par Google : vérifie-la.',g.status);
      last=gerr(g.status===429?'quota':'api',g.status===429?'La clé marche, mais la limite gratuite de Gemini est atteinte pour l’instant ('+m+'). Réessaie dans quelques minutes.':'Erreur Gemini ('+g.status+') '+msg.slice(0,160),g.status)}
    catch(e){if(e.code==='key')throw e;last=e}
    step(2,'Le modèle '+m+' ne répond pas, essai d’un autre…')}
  throw last||gerr('api','Aucun modèle Gemini ne répond pour l’instant.')};


window.appSvc={async use(n){
  if(n==='assets')return assets;
  if(n==='downloads')return downloads;
  if(n==='sample')return aiVisible()?sample:false;
  return null}};   // 'db' : plus de copie en ligne

/* ---------- sauvegarde complète (état + fichiers) ---------- */
window.buildBackup=async function(){
  const files={};let size=0;
  for(const[id,rec]of await Files.all()){size+=rec.blob.size;files[id]={name:rec.name,type:rec.type,b64:await b64(rec.blob)}}
  return{app:'espace-revisions',version:1,date:new Date().toISOString(),profile:getProfile(),state:window.__getState(),files}};
window.restoreBackup=async function(o){
  if(!o||o.app!=='espace-revisions'||!o.state)throw new Error('Fichier de sauvegarde invalide');
  await Files.clear();
  for(const[id,f]of Object.entries(o.files||{})){const bin=atob(f.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
   await tx('readwrite',s=>s.put({blob:new Blob([u],{type:f.type}),name:f.name,type:f.type},id))}
  if(o.profile){/* la clé IA et les connexions restent celles de cet appareil : on garde leur accord et l'âge déclaré */
    const cur=getProfile()||{},np=Object.assign({},o.profile);np.A=Object.assign({},(o.profile||{}).A||{});
    ['aiConsent','aiKeyOk','storage'].forEach(k=>{if(cur[k]!=null&&np[k]==null)np[k]=cur[k]});
    if(cur.wantAI==='oui'&&localStorage.getItem(KEY_KEY))np.wantAI='oui';
    if(cur.A&&cur.A['1.2']&&!np.A['1.2'])np.A['1.2']=cur.A['1.2'];
    setProfile(np)}
  return o.state};
storage.ask();
})();

window.goalsLabel=()=>((getProfile()||{}).concours?'Objectifs et concours':'Objectifs');

/* barre de progression du test de clé Gemini */
window.__keyProg=function(el){if(!el)return()=>{};
  if(!document.getElementById('kprogcss')){const st=document.createElement('style');st.id='kprogcss';st.textContent='.kprog{display:flex;flex-direction:column;gap:6px;margin-top:6px}.kbar{height:6px;border-radius:3px;background:color-mix(in srgb,var(--fg,#f5f5f7) 14%,transparent);overflow:hidden}.kbar i{display:block;height:100%;width:0;border-radius:3px;background:var(--ac,#8e8e93);transition:width 1.2s cubic-bezier(.2,.8,.2,1)}.kprog small{font-size:13px;opacity:.85}@media(prefers-reduced-motion:reduce){.kbar i{transition:none}}';document.head.appendChild(st)}
  el.innerHTML='<div class="kprog" role="progressbar" aria-valuemin="0" aria-valuemax="3" aria-valuenow="0"><div class="kbar"><i></i></div><small>Préparation…</small></div>';
  const bar=el.querySelector('.kbar i'),lab=el.querySelector('small'),pb=el.querySelector('.kprog');let t0=Date.now(),tick=null;
  const W={1:45,2:90,3:100};
  tick=setInterval(()=>{if(!lab.isConnected){clearInterval(tick);return}const s=Math.round((Date.now()-t0)/1000);if(s>=4&&lab&&!/s\)$/.test(lab.textContent))lab.textContent=lab.textContent.replace(/…$/,'… ('+s+' s)');else if(lab)lab.textContent=lab.textContent.replace(/\(\d+ s\)$/,'('+s+' s)')},1000);
  return (n,t)=>{requestAnimationFrame(()=>{bar.style.width=W[n]+'%'});lab.textContent=t;pb.setAttribute('aria-valuenow',n);if(n>=3)clearInterval(tick)}};

/* ---------- heures : on les tape (« 9 », « 9h10 », « 9,10 », « 910 ») au lieu de la molette ---------- */
(function(){
function norm(v){v=String(v||'').trim().toLowerCase();if(!v)return'';
  if(!/\d/.test(v))return null;
  let h,m;const p=v.replace(/\s*(h|:|\.|,|\s)\s*/g,':').replace(/[^0-9:]/g,'');
  if(p.includes(':')){const a=p.split(':').filter(x=>x!=='');h=+a[0];m=a[1]!=null?+a[1].slice(0,2):0}
  else if(p.length<=2){h=+p;m=0}else if(p.length===3){h=+p[0];m=+p.slice(1)}else if(p.length===4){h=+p.slice(0,2);m=+p.slice(2)}else return null;
  if(!(h>=0&&h<24&&m>=0&&m<60))return null;return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')}
window.normTime=norm;
function conv(i){if(i.dataset.tt)return;i.dataset.tt=1;const v=i.value;i.type='text';i.setAttribute('inputmode','numeric');i.setAttribute('autocomplete','off');i.maxLength=5;
  i.placeholder='__:__';i.value=v;i.classList.add('ttin');if(!i.title)i.title='Tape l’heure : 9, 9h10, 9,10 ou 910'}
function fix(i,fire){const raw=i.value,n=norm(raw);
  if(n===null){i.setAttribute('aria-invalid','true');return false}
  i.removeAttribute('aria-invalid');if(n!==raw){i.value=n;if(fire)i.dispatchEvent(new Event('input',{bubbles:true}))}return true}
window.addEventListener('change',e=>{const i=e.target;if(i&&i.classList&&i.classList.contains('ttin'))fix(i,false)},true);
/* masque : on tape seulement les chiffres, les deux-points se placent tout seuls ; 4 chiffres → champ d'heure suivant */
window.addEventListener('input',e=>{const i=e.target;if(!i||!i.classList||!i.classList.contains('ttin'))return;
  const v=i.value;if(/[^0-9:]/.test(v))return;           // saisie libre (9h10, 9,10) : normalisée en sortant du champ
  const del=/^delete/.test(e.inputType||'');let d=v.replace(/\D/g,'').slice(0,4);
  if(d.length===1&&+d>2)d='0'+d;                          // 9 → 09:
  if(d.length>=3&&+d.slice(0,2)>23&&+d[0]<=9&&d.length===3)d='0'+d.slice(0,3);
  let out=d.length<2?d:d.slice(0,2)+(d.length>2||!del?':':'')+d.slice(2);
  if(out!==v){i.value=out;try{i.setSelectionRange(out.length,out.length)}catch(_){}}
  i.removeAttribute('aria-invalid');
  if(d.length===4&&!del&&norm(out)){const box=i.closest('.edtr,.row,dialog,#modal,form,.q')||document;const L=[...box.querySelectorAll('input.ttin')];const n=L[L.indexOf(i)+1];if(n){setTimeout(()=>{n.focus();try{n.select()}catch(_){}},0)}}},true);
window.addEventListener('focusout',e=>{const i=e.target;if(i&&i.classList&&i.classList.contains('ttin')&&!fix(i,true)){try{(window.toast||alert)('Heure non comprise : écris par exemple 9, 9h10 ou 9,10')}catch(_){}}},true);
const st=document.createElement('style');st.textContent='input.ttin{width:7.5em;max-width:100%;font-variant-numeric:tabular-nums}input.ttin[aria-invalid=true]{outline:2px solid var(--bad,#e5484d);outline-offset:1px}';
const go=()=>{document.head.appendChild(st);document.querySelectorAll('input[type=time]').forEach(conv);
  new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1)continue;if(n.matches&&n.matches('input[type=time]'))conv(n);else if(n.querySelectorAll)n.querySelectorAll('input[type=time]').forEach(conv)}}).observe(document.documentElement,{childList:true,subtree:true})};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
