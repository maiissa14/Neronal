/* Sauvegarde automatique facultative dans le Google Drive de la personne (dossier privé de l'appli, « appDataFolder »).
   Aucun serveur : le navigateur parle directement à Google avec un jeton de 1 h ; seul accès demandé : drive.appdata
   (l'appli ne voit aucun autre fichier du Drive). Le script Google n'est chargé qu'au clic sur « Se connecter ». */
(function(){
'use strict';
const SCOPE='https://www.googleapis.com/auth/drive.appdata',K='espace_drive',API='https://www.googleapis.com/',LS_STATE='espace_v1';
let token=null,tokenExp=0,client=null,gsi=null,timer=null,busy=false;
const KT='espace_dtok';
/* le jeton (1 h) est gardé pour l'onglet : un rechargement ou une mise à jour du site ne met pas la sauvegarde en pause */
function keep(r){token=r.access_token;tokenExp=Date.now()+((+r.expires_in||3600)-60)*1000;try{sessionStorage.setItem(KT,JSON.stringify({t:token,x:tokenExp}))}catch(e){}}
try{const o=JSON.parse(sessionStorage.getItem(KT)||'null');if(o&&o.t&&o.x>Date.now()+60000){token=o.t;tokenExp=o.x}}catch(e){}
const meta=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch(e){return{}}};
const setMeta=m=>localStorage.setItem(K,JSON.stringify(m));
const cid=()=>(window.APP_CONFIG||{}).googleClientId||'';
window.driveEnabled=()=>!!cid()&&((getProfile()||{}).A||{})['1.2']!=='Moins de 15 ans';
window.driveLinked=()=>!!meta().linked;
window.driveReady=()=>!!token&&Date.now()<tokenExp;
function loadGsi(){return gsi||(gsi=new Promise((ok,ko)=>{if(window.google&&google.accounts&&google.accounts.oauth2)return ok();
  const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=()=>{gsi=null;ko(new Error('Impossible de charger Google (réseau ou bloqueur de publicités).'))};document.head.append(s)}))}
window.driveWarm=()=>{try{loadGsi().catch(()=>{})}catch(e){}};
window.driveSignIn=function(interactive){
  const go=()=>new Promise((ok,ko)=>{
    client=google.accounts.oauth2.initTokenClient({client_id:cid(),login_hint:meta().email||undefined,scope:SCOPE+((window.gcalExtraScopes&&gcalExtraScopes())?' '+gcalExtraScopes():''),
      callback:r=>{if(r.error)return ko(new Error(r.error_description||r.error));keep(r);try{window.gcalAdopt&&gcalAdopt(r)}catch(e){}ok(token)},
      error_callback:e=>ko(new Error(e&&e.type==='popup_closed'?'Fenêtre fermée avant la fin.':'Connexion Google impossible ('+((e&&e.type)||'erreur')+').'))});
    client.requestAccessToken({prompt:meta().linked?'':'consent'})});
  /* si le script Google est déjà chargé, on ouvre la fenêtre tout de suite (Safari exige que ce soit dans le geste de l'utilisateur) */
  return(window.google&&google.accounts&&google.accounts.oauth2)?go():loadGsi().then(go)};
async function api(path,opt){
  if(!driveReady())throw new Error('Google Drive : reconnexion nécessaire.');
  const r=await fetch(API+path,Object.assign({},opt,{headers:Object.assign({authorization:'Bearer '+token},(opt||{}).headers)}));
  if(r.status===401){token=null;try{sessionStorage.removeItem(KT)}catch(e){}throw new Error('Google Drive : reconnexion nécessaire.')}
  if(!r.ok)throw new Error('Google Drive : erreur '+r.status);
  return r}
async function list(){const out=[];let pt='';do{const r=await(await api('drive/v3/files?spaces=appDataFolder&pageSize=1000&fields=nextPageToken,files(id,name,modifiedTime)'+(pt?'&pageToken='+pt:''))).json();out.push(...r.files);pt=r.nextPageToken}while(pt);return out}
async function put(name,blob,id){
  if(id){await api('upload/drive/v3/files/'+id+'?uploadType=media',{method:'PATCH',headers:{'content-type':blob.type||'application/octet-stream'},body:blob});return id}
  const b='bnd'+Math.random().toString(36).slice(2),head=JSON.stringify({name,parents:['appDataFolder']});
  const body=new Blob(['--'+b+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+head+'\r\n--'+b+'\r\nContent-Type: '+(blob.type||'application/octet-stream')+'\r\n\r\n',blob,'\r\n--'+b+'--']);
  return (await(await api('upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'content-type':'multipart/related; boundary='+b},body})).json()).id}
const get=async id=>(await api('drive/v3/files/'+id+'?alt=media')).blob();

/* envoi : état + fichiers nouveaux */
window.drivePush=async function(){
  if(busy||!driveReady())return;busy=true;setStatus('Sauvegarde Drive en cours…');
  try{const files=await list(),byName=Object.fromEntries(files.map(f=>[f.name,f.id])),m=meta();
    const state=new Blob([JSON.stringify({app:'espace-revisions',version:1,date:new Date().toISOString(),profile:getProfile(),state:__getState()})],{type:'application/json'});
    m.stateId=await put('state.json',state,byName['state.json']);
    for(const[id,rec]of await AppFiles.all()){const n='file_'+id;if(byName[n])continue;await put(n,new Blob([rec.blob],{type:rec.type||'application/octet-stream'}));}
    m.linked=true;m.last=Date.now();m.dirty=false;m.fp=fp();setMeta(m);setStatus('Sauvegardé dans Google Drive à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}))}
  catch(e){setStatus(e.message)}finally{busy=false}};
/* lecture : renvoie {profile,state,date} et recopie les fichiers */
window.drivePull=async function(){
  const files=await list(),st=files.find(f=>f.name==='state.json');if(!st)return null;
  const o=JSON.parse(await(await get(st.id)).text());
  for(const f of files)if(f.name.startsWith('file_')){const id=f.name.slice(5);if(!await AppFiles.get(id))await AppFiles.putId(id,await get(f.id),'')}
  return o};
const setStatus=t=>{window.__driveStatus=t;const e=document.getElementById('drvst');if(e)e.textContent=t;try{dbStatus='Drive : '+t.replace(/^Sauvegardé dans Google Drive/,'sauvegardé');setStat(dbStatus)}catch(_){}};
const fp=()=>{try{const s=JSON.stringify(__getState());let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(36)+s.length}catch(e){return''}};
window.driveSchedule=function(){if(!driveLinked())return;const m=meta();if(!m.dirty){if(m.fp&&m.fp===fp())return;m.dirty=true;setMeta(m)}
  if(!driveReady()){setStatus('modifications en attente, envoyées au prochain appui');return}clearTimeout(timer);timer=setTimeout(drivePush,15000)};
/* sauvegarde automatique : sans serveur, Google ne donne un accès que pour 1 h, et seulement pendant un geste de la personne.
   Dès qu'il y a des modifications à envoyer et que l'accès est fini (ou presque), le prochain appui dans l'appli le renouvelle :
   Google ouvre puis referme tout seul une petite fenêtre (aucun choix à faire si le compte a déjà été autorisé). */
let lastTry=0;
document.addEventListener('pointerdown',()=>{try{
  if(!driveLinked()||!driveEnabled()||busy||!meta().dirty)return;
  if(!(window.google&&google.accounts&&google.accounts.oauth2)){loadGsi().catch(()=>{});return}
  if(driveReady()&&tokenExp-Date.now()>300000)return;
  if(Date.now()-lastTry<120000)return;lastTry=Date.now();
  driveSignIn(false).then(()=>drivePush()).catch(e=>setStatus('en attente : '+(e.message||'connexion Google impossible')))}catch(e){}},true);
/* au retour sur l'appli, et toutes les 5 minutes : envoi de ce qui attend si l'accès est valide */
const flush=()=>{if(driveLinked()&&driveReady()&&meta().dirty&&!busy)drivePush()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)flush()});setInterval(flush,300000);setTimeout(()=>{flush();if(driveLinked()&&driveEnabled())loadGsi().catch(()=>{})},4000);
window.driveEmail=()=>meta().email||'';
window.driveWho=async function(){const r=await(await api('drive/v3/about?fields=user(displayName,emailAddress)')).json();const m=meta();m.email=(r.user||{}).emailAddress||'';m.gname=(r.user||{}).displayName||'';setMeta(m);return m};
window.driveUnlink=function(){const t=token;token=null;meta().linked=false;localStorage.removeItem(K);try{t&&window.google&&google.accounts.oauth2.revoke(t,()=>{})}catch(e){}};
window.driveMeta=meta;
/* jeton obtenu par la connexion Google Agenda : repris s'il couvre aussi la sauvegarde Drive (une seule fenêtre Google) */
window.driveAdopt=function(r){try{if(r&&r.access_token&&meta().linked&&google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE)){keep(r);setTimeout(flush,100)}}catch(e){}};
/* première connexion sur cet appareil : proposer de restaurer si une sauvegarde existe déjà */
window.driveLink=async function(){
  await driveSignIn(true);const m=meta();m.linked=true;setMeta(m);
  const remote=await drivePull();
  if(remote){return{remote}}
  await drivePush();return{remote:null}};
window.driveRestoreApply=function(o){
  if(o.profile)setProfile(o.profile);
  localStorage.setItem(LS_STATE,JSON.stringify(o.state));location.reload()};
/* ---------- synchronisation entre appareils et entre l'appli de l'écran d'accueil et le site dans Safari ----------
   Sur iPhone et iPad, l'appli ajoutée à l'écran d'accueil et Safari gardent chacun leurs données à part : Drive sert de point commun.
   À l'ouverture et au retour sur l'appli, on regarde si Drive a une version plus récente que la dernière connue ici. */
let checking=false,lastCheck=0;
async function remoteState(){const files=await list();return files.find(f=>f.name==='state.json')||null}
window.driveCheckRemote=async function(why){
  if(checking||!driveLinked()||!driveReady())return'skip';checking=true;lastCheck=Date.now();
  try{const st=await remoteState();if(!st)return'none';
    const rt=Date.parse(st.modifiedTime||'')||0,m=meta(),known=m.last||0;
    if(rt<=known+5000)return'same';
    if(m.dirty){
      const keep=await new Promise(ok=>{const d=window.dlg?dlg('<h2 style="margin-top:0">Deux versions différentes</h2><p>Ton espace a été modifié ailleurs (autre appareil, ou le site dans le navigateur) le '+new Date(rt).toLocaleString('fr-FR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+', et aussi ici depuis.</p><p class="mut">Choisis la version à garder. L’autre sera remplacée.</p><div class="row"><button class="btn pri" data-x="remote">Prendre la version de l’autre appareil</button><button class="btn" data-x="local">Garder celle-ci</button></div>'):null;
        if(!d)return ok('local');d.addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(b){ok(b.dataset.x);try{d.close()}catch(_){}}})});
      if(keep==='local'){const m2=meta();m2.last=rt;setMeta(m2);await drivePush();return'kept'}}
    const o=await drivePull();if(!o||!o.state)return'none';
    const m3=meta();m3.last=rt;m3.dirty=false;setMeta(m3);
    try{toast('Mise à jour avec tes modifications faites ailleurs…')}catch(_){}
    setTimeout(()=>{if(o.profile){const cur=getProfile()||{},np=Object.assign({},o.profile);['aiConsent','aiKeyOk','storage'].forEach(k=>{if(cur[k]!=null&&np[k]==null)np[k]=cur[k]});setProfile(np)}
      localStorage.setItem(LS_STATE,JSON.stringify(o.state));location.reload()},700);
    return'pulled'}
  catch(e){setStatus(e.message);return'err'}finally{checking=false}};
/* avant d'envoyer, on vérifie qu'on n'écrase pas une version plus récente faite ailleurs */
const push0=window.drivePush;
window.drivePush=async function(){if(driveReady()){try{const st=await remoteState(),rt=st&&Date.parse(st.modifiedTime||'')||0;if(rt>(meta().last||0)+5000){const r=await driveCheckRemote('push');if(r==='pulled'||r==='kept')return}}catch(e){}}return push0.apply(this,arguments)};
const soon=()=>{if(Date.now()-lastCheck>20000)driveCheckRemote('show')};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(soon,300)});
window.addEventListener('pageshow',()=>setTimeout(soon,1500));
setTimeout(soon,2500);
/* sans accès valide (nouvelle ouverture de l'appli), le premier appui renouvelle l'accès puis vérifie */
document.addEventListener('pointerdown',()=>{try{
  if(!driveLinked()||!driveEnabled()||checking||Date.now()-lastCheck<60000)return;
  if(driveReady()){soon();return}
  if(!(window.google&&google.accounts&&google.accounts.oauth2)){loadGsi().catch(()=>{});return}
  lastCheck=Date.now();driveSignIn(false).then(()=>driveCheckRemote('tap')).catch(()=>{})}catch(e){}},true);
})();
