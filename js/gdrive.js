/* Sauvegarde automatique facultative dans le Google Drive de la personne (dossier privé de l'appli, « appDataFolder »).
   Aucun serveur : le navigateur parle directement à Google avec un jeton de 1 h ; seul accès demandé : drive.appdata
   (l'appli ne voit aucun autre fichier du Drive). Le script Google n'est chargé qu'au clic sur « Se connecter ». */
(function(){
'use strict';
const SCOPE='https://www.googleapis.com/auth/drive.appdata',K='espace_drive',API='https://www.googleapis.com/',LS_STATE='espace_v1';
let token=null,tokenExp=0,client=null,gsi=null,timer=null,busy=false;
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
    client=google.accounts.oauth2.initTokenClient({client_id:cid(),scope:SCOPE+((window.gcalExtraScopes&&gcalExtraScopes())?' '+gcalExtraScopes():''),
      callback:r=>{if(r.error)return ko(new Error(r.error_description||r.error));token=r.access_token;tokenExp=Date.now()+((+r.expires_in||3600)-60)*1000;try{window.gcalAdopt&&gcalAdopt(r)}catch(e){}ok(token)},
      error_callback:e=>ko(new Error(e&&e.type==='popup_closed'?'Fenêtre fermée avant la fin.':'Connexion Google impossible ('+((e&&e.type)||'erreur')+').'))});
    client.requestAccessToken({prompt:meta().linked?'':'consent'})});
  /* si le script Google est déjà chargé, on ouvre la fenêtre tout de suite (Safari exige que ce soit dans le geste de l'utilisateur) */
  return(window.google&&google.accounts&&google.accounts.oauth2)?go():loadGsi().then(go)};
async function api(path,opt){
  if(!driveReady())throw new Error('Google Drive : reconnexion nécessaire.');
  const r=await fetch(API+path,Object.assign({},opt,{headers:Object.assign({authorization:'Bearer '+token},(opt||{}).headers)}));
  if(r.status===401){token=null;throw new Error('Google Drive : reconnexion nécessaire.')}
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
    m.linked=true;m.last=Date.now();setMeta(m);setStatus('Sauvegardé dans Google Drive à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}))}
  catch(e){setStatus(e.message)}finally{busy=false}};
/* lecture : renvoie {profile,state,date} et recopie les fichiers */
window.drivePull=async function(){
  const files=await list(),st=files.find(f=>f.name==='state.json');if(!st)return null;
  const o=JSON.parse(await(await get(st.id)).text());
  for(const f of files)if(f.name.startsWith('file_')){const id=f.name.slice(5);if(!await AppFiles.get(id))await AppFiles.putId(id,await get(f.id),'')}
  return o};
const setStatus=t=>{window.__driveStatus=t;const e=document.getElementById('drvst');if(e)e.textContent=t};
window.driveSchedule=function(){if(!driveLinked()||!driveReady())return;clearTimeout(timer);timer=setTimeout(drivePush,15000)};
window.driveEmail=()=>meta().email||'';
window.driveWho=async function(){const r=await(await api('drive/v3/about?fields=user(displayName,emailAddress)')).json();const m=meta();m.email=(r.user||{}).emailAddress||'';m.gname=(r.user||{}).displayName||'';setMeta(m);return m};
window.driveUnlink=function(){const t=token;token=null;meta().linked=false;localStorage.removeItem(K);try{t&&window.google&&google.accounts.oauth2.revoke(t,()=>{})}catch(e){}};
window.driveMeta=meta;
/* jeton obtenu par la connexion Google Agenda : repris s'il couvre aussi la sauvegarde Drive (une seule fenêtre Google) */
window.driveAdopt=function(r){try{if(r&&r.access_token&&meta().linked&&google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE)){token=r.access_token;tokenExp=Date.now()+((+r.expires_in||3600)-60)*1000;driveSchedule()}}catch(e){}};
/* première connexion sur cet appareil : proposer de restaurer si une sauvegarde existe déjà */
window.driveLink=async function(){
  await driveSignIn(true);const m=meta();m.linked=true;setMeta(m);
  const remote=await drivePull();
  if(remote){return{remote}}
  await drivePush();return{remote:null}};
window.driveRestoreApply=function(o){
  if(o.profile)setProfile(o.profile);
  localStorage.setItem(LS_STATE,JSON.stringify(o.state));location.reload()};
})();
