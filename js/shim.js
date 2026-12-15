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
const PREFERRED=['gemini-3.5-flash','gemini-3.1-flash-lite','gemini-2.5-flash','gemini-2.5-flash-lite','gemini-3.8-flash'];
window.geminiModel=()=>localStorage.getItem(MODEL_KEY)||PREFERRED[0];
window.geminiSetModel=m=>localStorage.setItem(MODEL_KEY,m);
window.geminiSetKey=k=>{k?localStorage.setItem(KEY_KEY,k):localStorage.removeItem(KEY_KEY)};
function gerr(code,message,status){const e=new Error(message);e.code=code;e.status=status;return e}
async function b64(blob){return new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(blob)})}
async function call(parts,opt,key,model){
  const body={contents:[{role:'user',parts}],generationConfig:{temperature:opt&&opt.json?.2:.6}};
  if(opt&&opt.json)body.generationConfig.responseMimeType='application/json';
  const r=await _fetch(API+'models/'+(model||geminiModel())+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify(body)});
  if(!r.ok){let m='';try{m=(await r.json()).error.message}catch(e){}
   if(r.status===429)throw gerr('quota','Limite gratuite de Gemini atteinte. Réessaie dans quelques minutes (ou demain).',429);
   if(r.status===400&&/API key/i.test(m))throw gerr('key','Clé Gemini refusée : vérifie-la dans Paramètres.',400);
   if(r.status===403||r.status===401)throw gerr('key','Clé Gemini refusée ou non autorisée : vérifie-la dans Paramètres.',r.status);
   if(r.status===404)throw gerr('model','Modèle Gemini introuvable : change de modèle dans Paramètres.',404);
   throw gerr('api','Erreur Gemini ('+r.status+') '+m.slice(0,160),r.status)}
  const j=await r.json(),c=j.candidates&&j.candidates[0];
  if(!c||!c.content)throw gerr('empty','Gemini n’a pas répondu (contenu bloqué ?).');
  return{text:(c.content.parts||[]).map(p=>p.text||'').join(''),truncated:c.finishReason==='MAX_TOKENS'}}
const sample=async function(input,opt){
  if(!aiAvailable())throw gerr('noai','L’IA n’est pas connectée. Va dans Paramètres > IA.');
  opt=opt||{};let text=typeof input==='string'?input:input.map(m=>m.content).join('\n');
  const parts=[{text}];
  for(const im of(opt.images||[]))parts.push({inline_data:{mime_type:im.type||'image/jpeg',data:await b64(im)}});
  return call(parts,opt,aiKey())};
sample.json=async function(prompt,opt){
  const r=await sample(prompt,Object.assign({},opt,{json:true}));
  try{return JSON.parse(r.text.replace(/^```(?:json)?\s*|\s*```$/g,''))}catch(e){throw gerr('invalid_json','Réponse illisible.')}};
window.geminiTest=async function(key){
  /* vérifie la clé et choisit un modèle disponible gratuitement */
  const r=await _fetch(API+'models?pageSize=200',{headers:{'x-goog-api-key':key}});
  if(!r.ok)throw gerr('key','Clé refusée par Google ('+r.status+').',r.status);
  const names=((await r.json()).models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>m.name.replace('models/',''));
  const pick=PREFERRED.find(p=>names.includes(p))||names.find(n=>/flash/.test(n)&&!/(preview|live|tts|image|audio|thinking)/.test(n))||names[0];
  if(!pick)throw gerr('model','Aucun modèle utilisable avec cette clé.');
  await call([{text:'Réponds seulement : ok'}],{},key,pick);
  return pick};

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
  if(o.profile)setProfile(o.profile);
  return o.state};
storage.ask();
})();

window.goalsLabel=()=>((getProfile()||{}).concours?'Objectifs et concours':'Objectifs');
