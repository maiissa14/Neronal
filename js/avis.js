/* Page « Avis » : lecture publique, écriture avec connexion Google (vrai compte), nom masquable.
   Stockage : Firestore (plan gratuit) via l'API REST, sans bibliothèque. Un avis par compte (identifiant du document = uid).
   Données gardées : nom affiché choisi, texte, note facultative, date. Jamais le nom complet, l'e-mail ni la photo. */
(function(){
'use strict';
const cfg=()=>window.APP_CONFIG||{},fb=()=>cfg().firebase||{};
const cid=()=>fb().clientId||'';
const on=()=>!!(fb().apiKey&&fb().projectId&&cid())&&((getProfile()||{}).A||{})['1.2']!=='Moins de 15 ans';
window.avisEnabled=on;
const DB=()=>'https://firestore.googleapis.com/v1/projects/'+fb().projectId+'/databases/(default)/documents/avis';
const K='espace_avis_sess';
let sess=null,gsi=null,list=null,loading=false,msg='';
const load=()=>{try{sess=JSON.parse(sessionStorage.getItem(K)||'null')}catch(e){sess=null}};
const store=()=>{try{sess?sessionStorage.setItem(K,JSON.stringify(sess)):sessionStorage.removeItem(K)}catch(e){}};
load();
const b64=s=>JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))));
function loadGsi(){return gsi||(gsi=new Promise((ok,ko)=>{if(window.google&&google.accounts&&google.accounts.id)return ok();
  const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=()=>{gsi=null;ko(new Error('Impossible de charger Google (réseau ou bloqueur).'))};document.head.append(s)}))}
/* Masquage du nom : calculé ici, le nom complet n'est jamais envoyé */
function maskName(first,last,mode){first=(first||'').trim();last=(last||'').trim();const i=s=>s?s[0].toUpperCase()+'.':'';
  if(mode==='initiales')return (i(first)+' '+i(last)).trim()||'Anonyme';
  if(mode==='anonyme')return 'Anonyme';
  if(mode==='prenom')return first||'Anonyme';
  return (first+(last?' '+i(last):'')).trim()||'Anonyme'}
window.avisMask=maskName;
async function signIn(credential){
  const p=b64(credential.split('.')[1]);
  const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key='+fb().apiKey,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({postBody:'id_token='+credential+'&providerId=google.com',requestUri:location.origin,returnSecureToken:true,returnIdpCredential:true})});
  if(!r.ok)throw new Error('Connexion refusée par Firebase ('+r.status+'). Vérifie la configuration.');
  const j=await r.json();
  sess={uid:j.localId,idToken:j.idToken,refresh:j.refreshToken,exp:Date.now()+(+j.expiresIn||3600)*1000-60000,first:p.given_name||'',last:p.family_name||'',mode:(sess&&sess.mode)||'prenom-initiale'};
  sess.admin=await probeAdmin();store();return sess}
/* le serveur répond oui à la lecture de tous les avis (masqués compris) seulement pour le modérateur */
async function probeAdmin(){try{const r=await fetch(DB().replace('/avis','')+':runQuery?key='+fb().apiKey,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+sess.idToken},body:JSON.stringify({structuredQuery:{from:[{collectionId:'avis'}],limit:1}})});return r.ok}catch(e){return false}}
async function token(){if(!sess)throw new Error('Connecte-toi avec Google.');
  if(Date.now()<sess.exp)return sess.idToken;
  const r=await fetch('https://securetoken.googleapis.com/v1/token?key='+fb().apiKey,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(sess.refresh)});
  if(!r.ok){sess=null;store();throw new Error('Session expirée : reconnecte-toi.')}
  const j=await r.json();sess.idToken=j.id_token;sess.refresh=j.refresh_token||sess.refresh;sess.exp=Date.now()+(+j.expires_in||3600)*1000-60000;store();return sess.idToken}
const val=d=>{const f=d.fields||{},o={id:d.name.split('/').pop()};for(const k in f){const v=f[k];o[k]=v.stringValue!==undefined?v.stringValue:v.integerValue!==undefined?+v.integerValue:v.booleanValue!==undefined?v.booleanValue:v.timestampValue!==undefined?v.timestampValue:null}return o};
async function fetchList(){
  loading=true;msg='';
  try{const h={'content-type':'application/json'};if(sess)h.authorization='Bearer '+await token();
    const admin=sess&&sess.admin;
    const q=admin?{structuredQuery:{from:[{collectionId:'avis'}],limit:200}}:{structuredQuery:{from:[{collectionId:'avis'}],where:{fieldFilter:{field:{fieldPath:'hidden'},op:'EQUAL',value:{booleanValue:false}}},limit:200}};
    const r=await fetch(DB().replace('/avis','')+':runQuery?key='+fb().apiKey,{method:'POST',headers:h,body:JSON.stringify(q)});
    if(r.status===403&&admin){sess.admin=false;store();return fetchList()}
    if(!r.ok)throw new Error('Lecture impossible ('+r.status+')');
    list=(await r.json()).filter(x=>x.document).map(x=>val(x.document)).sort((a,b)=>(b.date||'')<(a.date||'')?-1:1)}
  catch(e){msg=e.message;list=list||[]}
  loading=false;if(view==='avis')render()}
async function save(o){
  const t=await token(),body={fields:{name:{stringValue:o.name},text:{stringValue:o.text},rating:{integerValue:String(o.rating||0)},hidden:{booleanValue:false},date:{timestampValue:new Date().toISOString()}}};
  const r=await fetch(DB()+'/'+sess.uid+'?key='+fb().apiKey,{method:'PATCH',headers:{'content-type':'application/json',authorization:'Bearer '+t},body:JSON.stringify(body)});
  if(!r.ok)throw new Error(r.status===403?'Envoi refusé (avis masqué par la modération, ou texte trop long).':'Envoi impossible ('+r.status+')')}
async function del(id){const t=await token();const r=await fetch(DB()+'/'+id+'?key='+fb().apiKey,{method:'DELETE',headers:{authorization:'Bearer '+t}});if(!r.ok)throw new Error('Suppression impossible ('+r.status+')')}
async function hide(id,v){const t=await token();const r=await fetch(DB()+'/'+id+'?updateMask.fieldPaths=hidden&key='+fb().apiKey,{method:'PATCH',headers:{'content-type':'application/json',authorization:'Bearer '+t},body:JSON.stringify({fields:{hidden:{booleanValue:v}}})});if(!r.ok)throw new Error('Modération impossible ('+r.status+')')}

const MODES=[['prenom-initiale','Prénom + initiale du nom'],['prenom','Prénom seulement'],['initiales','Initiales'],['anonyme','Anonyme']];
const stars=n=>n?'★'.repeat(n)+'☆'.repeat(5-n):'';
const fdate=s=>{try{return new Date(s).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'})}catch(e){return''}};
function form(){
  if(!sess)return `<div class="card"><h2>Laisser un avis</h2><div class="sm mut">Connecte-toi avec Google pour prouver que tu es une vraie personne. Tu choisis comment ton nom s’affiche : on n’envoie jamais ton nom complet, ton e-mail ni ta photo.</div><div id="avgsi" style="margin-top:10px"></div><div class="tiny" id="avmsg">${esc(msg)}</div></div>`;
  const mine=(list||[]).find(x=>x.id===sess.uid);
  const prev=maskName(sess.first,sess.last,sess.mode);
  return `<div class="card"><h2>${mine?'Modifier mon avis':'Laisser un avis'}</h2>
   <div class="row" style="gap:8px;flex-wrap:wrap"><label class="sm">Mon nom affiché
    <select id="avmode" style="padding:8px">${MODES.map(m=>`<option value="${m[0]}" ${sess.mode===m[0]?'selected':''}>${m[1]}</option>`).join('')}</select></label>
    <span class="tag">Aperçu : <b id="avprev">${esc(prev)}</b></span></div>
   <label class="sm" style="display:block;margin-top:8px">Note (facultatif) <select id="avrate" style="padding:8px"><option value="0">Sans note</option>${[5,4,3,2,1].map(n=>`<option value="${n}" ${mine&&mine.rating===n?'selected':''}>${stars(n)}</option>`).join('')}</select></label>
   <textarea id="avtext" maxlength="1000" placeholder="Ton avis, ce qui t’aide, ce qui manque (1000 caractères maximum). N’écris rien de personnel ou de sensible." style="width:100%;min-height:110px;margin-top:8px">${esc(mine?mine.text:'')}</textarea>
   <label class="row" style="gap:8px;font-size:14px;margin-top:8px"><input type="checkbox" id="avcons" style="width:20px;height:20px">Je comprends que mon avis sera public (nom affiché, texte, note, date) et visible par tout le monde. Je peux le supprimer à tout moment.</label>
   <div class="row" style="margin-top:8px"><button class="btn pri" data-a="avsend">${mine?'Mettre à jour':'Publier mon avis'}</button>${mine?'<button class="btn bad" data-a="avdel">Supprimer mon avis</button>':''}<button class="btn" data-a="avout">Me déconnecter</button></div>
   <div class="tiny" id="avmsg">${esc(msg)}</div></div>`}
VIEWS.avis=function(){
  if(!on())return '<div class="top"><h1>Avis</h1></div><div class="card">La page Avis n’est pas activée.</div>';
  if(list===null&&!loading)fetchList();
  const isAdm=sess&&sess.admin;
  return `<div class="top"><div><h1>Avis</h1><div class="sub">Ce que les personnes qui utilisent l’appli en pensent. Chacun choisit comment son nom s’affiche.</div></div><a class="btn" href="${'https://github.com/maiissa14/Neuronly/discussions/categories/livre-d-or'}" target="_blank" rel="noopener">Livre d’or GitHub</a></div>
  ${form()}
  <div class="card"><h2>Les avis ${list?'<span class="tag">'+list.filter(x=>!x.hidden).length+'</span>':''}</h2>${loading&&!list?'<div class="mut">Chargement…</div>':''}
   ${(list||[]).map(x=>`<div class="li" style="align-items:flex-start;${x.hidden?'opacity:.5':''}"><span class="grow"><b>${esc(x.name)}</b> <span class="tag">${esc(fdate(x.date))}</span> ${x.rating?`<span class="tag" aria-label="${x.rating} sur 5">${stars(x.rating)}</span>`:''}${x.hidden?' <span class="tag">masqué</span>':''}<div style="white-space:pre-wrap;margin-top:4px">${esc(x.text)}</div></span>${isAdm?`<button class="btn sm" data-a="avhide" data-id="${esc(x.id)}" data-v="${x.hidden?0:1}">${x.hidden?'Réafficher':'Masquer'}</button><button class="btn sm bad" data-a="avrm" data-id="${esc(x.id)}">Supprimer</button>`:''}</span></div>`).join('')||(loading?'':'<div class="mut">Aucun avis pour l’instant. Sois le premier.</div>')}
   <div class="tiny" style="margin-top:8px">${esc(msg&&!sess?msg:'')}</div>
</div>`};
/* bouton Google rendu après le dessin de la page */
const _r=window.render;
window.render=function(){_r();if(view==='avis'&&on()&&!sess)mountBtn()};
async function mountBtn(){const el=document.getElementById('avgsi');if(!el||el.dataset.m)return;el.dataset.m=1;
  try{await loadGsi();google.accounts.id.initialize({client_id:cid(),callback:async r=>{try{await signIn(r.credential);list=null;msg='';render()}catch(e){msg=e.message;render()}}});
    google.accounts.id.renderButton(el,{theme:'outline',size:'large',text:'signin_with',locale:'fr'})}catch(e){msg=e.message;const m=document.getElementById('avmsg');if(m)m.textContent=msg}}
ACT.avsend=async function(){
  const text=($('#avtext')||{}).value.trim(),m=$('#avmsg');
  if(!$('#avcons').checked){m.textContent='Coche la case pour publier.';return}
  if(text.length<3){m.textContent='Écris au moins quelques mots.';return}
  const name=maskName(sess.first,sess.last,sess.mode);
  try{m.textContent='Envoi…';await save({name,text:text.slice(0,1000),rating:+$('#avrate').value});msg='Merci ! Ton avis est publié.';list=null;render()}catch(e){m.textContent=e.message}};
ACT.avdel=async function(){if(!await confirmDlg('Supprimer mon avis ?','Il disparaît du site immédiatement.','Supprimer'))return;try{await del(sess.uid);msg='Avis supprimé.';list=null;render()}catch(e){toast(e.message)}};
ACT.avout=function(){sess=null;store();list=null;msg='';render()};
ACT.avhide=async function(el){try{await hide(el.dataset.id,el.dataset.v==='1');list=null;render()}catch(e){toast(e.message)}};
ACT.avrm=async function(el){if(!await confirmDlg('Supprimer cet avis ?','Suppression définitive.','Supprimer'))return;try{await del(el.dataset.id);list=null;render()}catch(e){toast(e.message)}};
document.addEventListener('change',e=>{const t=e.target;if(t.id==='avmode'&&sess){sess.mode=t.value;store();const p=document.getElementById('avprev');if(p)p.textContent=maskName(sess.first,sess.last,sess.mode)}});
})();
