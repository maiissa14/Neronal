/* Colle entre l'appli d'origine et les services statiques : sauvegarde complète, rappels d'export,
   réglages IA, protection du stockage, accessibilité. Chargé après le script principal. */
(function(){
'use strict';
const day=864e5;
const fmtD=t=>t?new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):'jamais';

/* ---------- apparence : texte, contraste, IA cachée pour les mineurs ---------- */
const _at=applyTheme;
function mixHex(a,b,t){const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const x=p(a),y=p(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')}
function lum(h){return[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4)).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0)}
function applyBg(r,s){const keys=['--bg','--bg2','--bg3','--glass','--fg2','--fg3'];
  let b=s.bg;if(b&&window.BGS&&BGS[b]){b=BGS[b][0]}
  const sysDark=matchMedia('(prefers-color-scheme: dark)').matches,want=s.theme==='auto'?(sysDark?'dark':'light'):s.theme;
  /* le thème choisi prime : un fond personnalisé de l'autre famille est ignoré */
  if(/^#[0-9a-f]{6}$/i.test(b||'')&&(lum(b)<.4?'dark':'light')!==want)b='';
  let U=s.fxu||{};if(!s.fx)s.fx={};
  /* 3 couleurs du fond animé réglées pour l'autre mode (ex. noires alors que le thème est clair) : ignorées pour ce mode */
  if(/^#[0-9a-f]{6}$/i.test(U.bg||'')&&(lum(U.bg)<.4?'dark':'light')!==want){U={};if(/^#[0-9a-f]{6}$/i.test(s.fx.bg||'')&&(lum(s.fx.bg)<.4?'dark':'light')!==want)s.fx={}}Object.keys(U).forEach(k=>{if(/^#[0-9a-f]{6}$/i.test(U[k]||'')&&s.fx[k]!==U[k])s.fx[k]=U[k]});
  if(!/^#[0-9a-f]{6}$/i.test(b||'')){keys.forEach(k=>r.style.removeProperty(k));if(s.bgFx){['bg','ink'].forEach(k=>{if(U[k])s.fx[k]=U[k];else delete s.fx[k]});s.bgFx=0;window.fxApply&&fxApply()}return}
  const dark=lum(b)<.4;
  const ink=dark?mixHex(b,'#ffffff',.85):mixHex(b,'#000000',.8),nb=U.bg||b,ni=U.ink||ink;
  if(s.fx.bg!==nb||s.fx.ink!==ni||!s.bgFx){s.fx.bg=nb;s.fx.ink=ni;s.bgFx=1;window.fxApply&&fxApply()}r.setAttribute('data-theme',dark?'dark':'light');
  const up=dark?'#ffffff':'#000000';
  r.style.setProperty('--bg',b);r.style.setProperty('--bg2',dark?mixHex(b,up,.06):mixHex(b,'#ffffff',.55));
  r.style.setProperty('--bg3',mixHex(b,up,dark?.12:.07));
  if(dark&&b.toLowerCase()==='#000000'){r.style.removeProperty('--fg2');r.style.removeProperty('--fg3')}else if(dark){r.style.setProperty('--fg2',mixHex(b,'#ffffff',.66));r.style.setProperty('--fg3',mixHex(b,'#ffffff',.56))}else{r.style.setProperty('--fg2',mixHex(b,'#000000',.64));r.style.setProperty('--fg3',mixHex(b,'#000000',.57))}
  r.style.setProperty('--glass',dark?mixHex(b,'#ffffff',.08)+'b8':mixHex(b,'#ffffff',.4)+'b8')}
window.__applyBg=applyBg;window.__lum=lum;window.__mix=mixHex;
applyTheme=function(){_at();const r=document.documentElement,s=S.set||{};
  applyBg(r,s);window.fxApply&&fxApply();
  r.classList.toggle('big',s.textSize==='big');r.classList.toggle('hc',!!s.contrast);
  r.classList.toggle('noai',!window.aiVisible());r.classList.toggle('nobrain',s.brain3d===false)};
const st=document.createElement('style');st.textContent=`
html.big{zoom:1.12}
html.hc .mut,html.hc .tiny,html.hc .sub,html.hc .sm{color:var(--fg)!important;opacity:1!important}
html.nobrain #brainslot{display:none}
html.hc{--line:rgba(128,128,128,.55)}
html.noai [data-acc="conv"],html.noai [data-a="aibilan"]{display:none!important}
.lk-card input[type=password],.lk-card input[type=text]{width:100%;padding:9px 11px}
`;document.head.append(st);

/* ---------- sauvegarde complète (état + fichiers) ---------- */
window.doExport=async function(){
  try{const o=await buildBackup();const json=JSON.stringify(o);
    await (await appSvc.use('downloads')).save({filename:'espace-revisions-'+TODAY()+'.json',data:json});
    markExport();toast('Sauvegarde téléchargée. Garde le fichier en lieu sûr.');if(view==='set'||view==='dash')render()}
  catch(e){toast('Export impossible : '+(e.message||'erreur'))}};
ACT.doimport=function(){
  const f=($('#impf')||{}).files&&$('#impf').files[0];
  const go=async txt=>{try{const o=JSON.parse(txt);let state;
    if(o&&o.app==='espace-revisions'){if(!await confirmDlg('Remplacer tes données actuelles ?','Le planning, les fichiers et les réglages actuels seront remplacés par ceux de la sauvegarde. Ta clé IA et ta connexion Google, propres à cet appareil, sont gardées.','Remplacer'))return;state=await restoreBackup(o)}
    else if(o&&o.set&&o.cs)state=o;else throw 0;
    window.__reloadState(state);toast('Sauvegarde importée')}catch(e){toast('Fichier invalide')}};
  if(f){const r=new FileReader();r.onload=()=>go(r.result);r.readAsText(f)}else go(($('#impt')||{}).value||'')};

/* ---------- rappel d'export ---------- */
function exportDue(){const n=(S.set||{}).backupEvery;if(!n)return false;
  const last=lastExport()||((getProfile()||{}).created||0);return Date.now()-last>n*day}
const dash0=VIEWS.dash;
VIEWS.dash=function(){
  const ban=exportDue()?`<div class="banner"><b>Pense à sauvegarder :</b> dernière sauvegarde ${esc(fmtD(lastExport()))}. Tes données sont seulement dans ce navigateur. <button class="btn sm" data-a="export">Exporter ma sauvegarde</button></div>`:'';
  return ban+dash0()};

/* ---------- carte Paramètres : données, IA ---------- */
const set0=VIEWS.set;
VIEWS.set=function(){
  const ai=aiVisible(),on=aiAvailable();
  const noAi=isAdult()&&!ai,aiOff=noAi?`<div class="card lk-card"><h2>IA (Gemini)</h2><div class="sm mut">Tu as choisi d’utiliser l’appli sans IA. Les fonctions IA sont masquées. Tu peux les activer quand tu veux : un guide t’explique comment créer ta clé gratuite (18 ans et plus).</div><div class="row" style="margin-top:8px"><button class="btn" data-a="aienable">Activer l’IA</button></div></div>`:'';
  const aiCard=ai?`<div class="card lk-card"><h2>IA (Gemini)</h2>
   <div class="sm mut">${on?'Connectée. Modèle : '+esc(geminiModel())+'. Les textes envoyés partent directement vers Google avec ta clé ; sur l’offre gratuite Google peut les utiliser pour améliorer ses produits. N’envoie rien de sensible.':'Non connectée. L’IA est facultative : l’appli fonctionne entièrement sans elle.'}</div>
   <ol class="sm mut" style="padding-left:20px"><li>Ouvre <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:var(--ac-t)">aistudio.google.com/apikey</a> et connecte-toi avec Google.</li><li>Clique sur « Créer une clé API », copie-la.</li><li>Colle-la ci-dessous. Réservé aux 18 ans et plus.</li></ol>
   <label class="row" style="gap:8px;font-size:14px;margin:6px 0"><input type="checkbox" id="kcons" ${(getProfile()||{}).aiConsent?'checked':''} style="width:20px;height:20px">Je comprends que l’offre gratuite de Google peut utiliser mes textes pour améliorer ses produits et que des personnes peuvent les lire.</label>
   ${!on&&window.aiKey&&aiKey()?'<div class="banner" style="margin:6px 0">Ta clé Gemini est toujours enregistrée sur cet appareil. Coche la case ci-dessous puis « Tester et enregistrer » pour la réactiver, sans la recoller.</div>':''}<input type="password" id="kin" value="${!on&&window.aiKey&&aiKey()?esc(aiKey()):''}" placeholder="${on?'Clé enregistrée (colle une nouvelle clé pour la remplacer)':'Colle ta clé Gemini'}" autocomplete="off">
   <div class="row" style="margin-top:8px"><button class="btn pri" data-a="keysave">Tester et enregistrer</button>${on?'<button class="btn" data-a="keydel">Supprimer ma clé</button>':''}</div>
   <div id="kmsg" class="tiny" style="margin-top:6px"></div>
   <div class="tiny">Ne partage pas ta clé et efface-la si tu utilises un ordinateur partagé.</div></div>`:'';
  const persisted=AppStorage.persisted;
  return set0()+`<div class="card" id="tourcard"><h2>Visite guidée</h2><div class="tiny">Un tour de toutes les pages, étape par étape. Tu peux tout revoir ou reprendre à une rubrique.</div><div class="row" style="margin-top:8px"><button class="btn pri" data-a="tour" data-s="">Tout revoir</button>${(window.TOUR_SECTIONS||[]).map(s=>`<button class="btn sm" data-a="tour" data-s="${s}">${s}</button>`).join('')}</div></div><div class="card" id="mydata"><h2>Mes données et leur sécurité</h2>
   <div class="sm">Dernière sauvegarde exportée : <b>${esc(fmtD(lastExport()))}</b>.</div>
   <div class="sm mut" style="margin-top:6px">Tout est gardé dans ton navigateur (réponses, planning, fichiers, clé). Tu retrouves tout en revenant avec le même navigateur sur le même appareil. Tu perds tout si tu vides les données du site, si tu changes d’appareil ou de navigateur, ou si <b>Safari sur iPhone</b> efface un site peu visité. Le fichier de sauvegarde est ta vraie protection : exporte-le régulièrement.</div>
   <div class="sm" style="margin-top:6px">Protection du stockage demandée au navigateur : <b>${persisted===true?'accordée':persisted===false?'non accordée (exporte souvent)':'inconnue'}</b>.</div>
   <div class="row" style="margin-top:8px"><button class="btn pri" data-a="export">Exporter ma sauvegarde</button><button class="btn" data-a="importbox">Importer une sauvegarde</button></div>
   <div class="row" style="margin-top:8px"><label class="row" style="gap:8px;font-size:14px">Rappel d’export <select data-c="bkev" style="padding:6px"><option value="7" ${S.set.backupEvery===7?'selected':''}>chaque semaine</option><option value="30" ${S.set.backupEvery===30?'selected':''}>chaque mois</option><option value="0" ${!S.set.backupEvery?'selected':''}>jamais</option></select></label></div></div>
  ${aiCard}${aiOff}<div class="card lk-card"><h2>Objectifs et concours</h2><div class="sm mut">${(getProfile()||{}).concours?'La partie concours est affichée dans la page Objectifs.':'La page Objectifs n’affiche pas la partie concours.'}</div><div class="row" style="margin-top:8px"><button class="btn" data-a="concours">${(getProfile()||{}).concours?'Masquer la partie concours':'Afficher la partie concours'}</button></div></div>
  <div class="card"><h2>Questionnaire et effacement</h2><div class="row"><button class="btn pri" data-a="editq">Modifier mes réponses</button><button class="btn" data-a="redoq">Refaire le questionnaire</button><button class="btn bad" data-a="wipeall">Effacer toutes mes données sur cet appareil</button></div><div class="tiny" style="margin-top:6px">« Modifier mes réponses » rouvre le questionnaire déjà rempli et n’efface rien : seuls tes changements sont appliqués. « Refaire le questionnaire » repart de zéro et remplace ton planning : exporte une sauvegarde avant.</div></div>`};
document.addEventListener('change',e=>{const el=e.target;if(el.dataset&&el.dataset.c==='bkev')mut(()=>{S.set.backupEvery=+el.value},'Rappel d’export')});
ACT.keysave=async function(){
  const m=$('#kmsg'),k=($('#kin')||{}).value.trim(),cons=($('#kcons')||{}).checked;
  if(!cons){m.textContent='Coche d’abord la case de compréhension.';return}
  if(!k){m.textContent='Colle ta clé.';return}
  const pg=window.__keyProg(m);
  try{const model=await geminiTest(k,pg);geminiSetKey(k);geminiSetModel(model);const p=getProfile()||{};p.aiConsent=Date.now();setProfile(p);toast('IA connectée');render()}
  catch(e){m.textContent='Échec : '+(e.message||'clé refusée')}};
ACT.keydel=function(){geminiSetKey('');const p=getProfile()||{};delete p.aiConsent;setProfile(p);SAMPLE=null;toast('Clé supprimée');render()};
ACT.redoq=async function(){
  if(!await confirmDlg('Refaire le questionnaire ?','Ton planning, tes cases cochées et tes fichiers seront remplacés. Exporte une sauvegarde avant si tu veux pouvoir revenir en arrière.','Refaire'))return;
  await wipe(false)};
ACT.wipeall=async function(){
  if(!await confirmDlg('Tout effacer sur cet appareil ?','Réponses, planning, fichiers et clé seront supprimés de ce navigateur. Cette action est définitive : exporte une sauvegarde avant.','Tout effacer'))return;
  await wipe(true)};
async function wipe(all){
  try{await AppFiles.clear()}catch(e){}
  for(const k of Object.keys(localStorage))if(k.startsWith('espace_')){if(!all&&(k==='espace_gemini_key'||k==='espace_gemini_model'||k==='espace_last_export'))continue;localStorage.removeItem(k)}
  try{sessionStorage.clear()}catch(e){}
  location.reload()}

/* ---------- appels depuis le questionnaire ---------- */
window.__applyAI=function(o){
  window.__mutState(()=>{
    S.instr.push({id:uid(),t:'Ton '+o.tone+', réponses '+o.len+'s, '+(o.vous==='Vous'?'vouvoiement':'tutoiement')+'.'});
    if(o.know)S.mem.push({id:uid(),t:o.know})},'Style de l’assistant')};
window.__aiProgram=async function(){
  const p=getProfile()||{},sm=await appSvc.use('sample');if(!sm)return;
  const A=p.A||{},lvl=A['2.1']||'',empty=S.subjects.filter(x=>!S.custom.some(c=>c.s===x.k));
  for(const sj of empty){
    try{const r=await sm.json('Propose la liste des chapitres du programme de la matière « '+sj.name+' », niveau « '+lvl+' » ('+(A['1.5']||'France')+'). Titres courts, dans l’ordre du programme, 8 à 25 titres. Réponds uniquement en JSON : {"chapters":["titre", ...]}',{label:'Chapitres proposés pour « '+sj.name+' »'});
      const L=(r.chapters||[]).map(x=>String(x).slice(0,120)).slice(0,30);
      window.__mutState(()=>{const si=S.subjects.indexOf(sj);L.forEach((t,n)=>{const id='C'+(si+1)+'_'+(n+1)+'_'+uid().slice(0,3);S.custom.push({id,s:sj.k,n:n+1,t,o:'',th:'',res:[],custom:1,ord:si*1000+n,goals:[(S.goals[0]||{}).id],code:(sj.name[0]||'?').toUpperCase()+(n+1)});S.cs[id]={s:sj.k}})},'Programme proposé par l’IA')}
    catch(e){}}
  window.__mutState(()=>{window.SCHEDULE(S,A,!!((A['3.2']||{}).date))},'Planning')};
window.__afterOnboarding=function(again){AppStorage.ask().then(()=>{if(view==='set')render()});setTimeout(()=>{try{render()}catch(e){}if(!again&&!(getProfile()||{}).tourDone)setTimeout(()=>window.startTour&&startTour(),400)},50)};
ACT.tour=function(el){const s=el&&el.dataset?el.dataset.s:'';setTimeout(()=>startTour(s||undefined),100)};


/* ---------- Objectifs liés : matières, chapitres, fichiers, tâches, projets, échéances ---------- */
const goals0=VIEWS.goals;
VIEWS.goals=function(){
  const html=goals0();const g=S.goals.find(x=>x.id===(tab.goals||{}).g)||S.goals[0];if(!g)return html;
  const ids=allIds().filter(id=>goalsOf(id).includes(g.id));
  const chFiles=ids.filter(id=>(S.files&&S.files[id]||[]).length);
  const k='goal:'+g.id,nT=S.tasks.filter(x=>x.goal===g.id).length,nD=S.deadlines.filter(x=>x.goal===g.id).length,RT=(S.routines||[]).filter(x=>x.goal===g.id);
  const card=`<div class="card" style="margin-top:12px"><div class="row"><h2 class="grow" style="margin:0">Relier à cet objectif</h2><button class="btn pri" data-a="lkopen" data-id="${esc(g.id)}">Choisir ce qui est relié</button></div>
   <div class="sm mut" style="margin-top:6px">${ids.length} chapitre(s) · ${nT} tâche(s) ou projet(s) · ${nD} échéance(s) · ${RT.length} routine(s) · ${(S.files&&S.files[k]||[]).length+chFiles.reduce((a,id)=>a+S.files[id].length,0)} fichier(s). Choisis ou crée une matière, des chapitres, des tâches, des échéances ou des routines.</div>
   ${RT.length?'<h3 style="margin-top:12px">Routines reliées</h3>'+RT.map(r=>{const p=window.__routPct?__routPct(r,7):null;return `<div class="row" style="gap:10px;align-items:center;margin:4px 0"><span class="grow">${esc(r.name)}</span><span class="tiny mut">7 derniers jours</span><span class="tag">${p==null?'–':p+' %'}</span></div><div style="height:4px;border-radius:2px;background:var(--bg3)"><div style="height:100%;width:${p||0}%;border-radius:2px;background:var(--ac)"></div></div>`}).join(''):''}
   <h3 style="margin-top:12px">Fichiers de l’objectif</h3>${media(k)||'<div class="mut sm">Aucun fichier pour l’instant.</div>'}${addM(k,'+ Fichier, photo ou vidéo')}
   ${chFiles.length?`<h3 style="margin-top:12px">Fichiers des chapitres reliés</h3>${chFiles.map(id=>`<div class="sm"><b>${esc(chCode(id)+' '+chTitle(id))}</b> : ${S.files[id].map(f=>/^(\/_blob\/|https:\/\/)/.test(f.u||'')?`<a href="${esc(f.u)}" target="_blank" rel="noopener" style="color:var(--ac-t)">${esc(f.n)}</a>`:esc(f.n)).join(', ')}</div>`).join('')}`:''}</div>`;
  const i=html.lastIndexOf('</div>');return i>0?html.slice(0,i)+card+html.slice(i):html+card};
ACT.lkopen=function(el){linkDlg(el.dataset.id)};window.__linkDlg=linkDlg;
window.goalLinksBlock=function(gid){const ids=allIds().filter(id=>goalsOf(id).includes(gid)),sk=[...new Set(ids.map(id=>chSubjKey(id)))],nT=S.tasks.filter(x=>x.goal===gid).length,nD=S.deadlines.filter(x=>x.goal===gid).length,nR=(S.routines||[]).filter(x=>x.goal===gid).length,nF=((S.files||{})['goal:'+gid]||[]).length;
  return '<div class="q" style="margin-top:14px"><b>Ce qui est relié à cet objectif</b><p class="mut" style="margin:4px 0 8px">'+sk.length+' matière(s) · '+ids.length+' chapitre(s) · '+nT+' tâche(s) · '+nD+' échéance(s) · '+nR+' routine(s) · '+nF+' fichier(s)</p><button type="button" class="btn" data-a="lkopen" data-id="'+esc(gid)+'">Ajouter ou retirer des liens</button></div>'};
function linkDlg(gid){
  const g=S.goals.find(x=>x.id===gid);if(!g)return;
  const d=dlg('<div id="lkb"></div>');d.style.width='min(640px,96vw)';const body=d.querySelector('#lkb');let q='',open=new Set();
  const on=id=>goalsOf(id).includes(gid);
  const setCh=(list,v)=>mut(()=>{for(const id of list){const x=cst(id),cur=goalsOf(id).slice();x.g=v?[...new Set([...cur,gid])]:cur.filter(z=>z!==gid)}},'Objectif relié');
  const draw=()=>{
    const all=allIds();
    body.innerHTML=`<h2 style="margin-top:0">Relier à « ${esc(g.name)} »</h2>
    <div class="row" style="gap:8px;align-items:center;margin-top:16px"><h3 style="margin:0" class="grow">Matières entières</h3><button type="button" class="btn sm" data-lknew="subj">+ Nouvelle matière</button></div>${S.subjects.map(s=>{const l=all.filter(id=>chSubjKey(id)===s.k),n=l.filter(on).length;return`<label class="row" style="gap:8px;margin:4px 0"><input type="checkbox" data-k="subj" data-id="${s.k}" ${l.length&&n===l.length?'checked':''} ${l.length?'':'disabled'} style="width:20px;height:20px"><span class="dot" style="background:${colOf(s.k)}"></span><span class="grow">${esc(s.name)}</span><span class="tag">${n}/${l.length}</span></label>`}).join('')||'<div class="mut sm">Aucune matière.</div>'}
    <div class="row" style="gap:8px;align-items:center;margin-top:16px"><h3 style="margin:0" class="grow">Chapitres</h3><button type="button" class="btn sm" data-lknew="ch">+ Nouveau chapitre</button></div><input type="text" id="lkq" placeholder="Rechercher un chapitre" value="${esc(q)}" style="width:100%;padding:8px">
    ${S.subjects.map(s=>{const l=all.filter(id=>chSubjKey(id)===s.k).filter(id=>!q||(chCode(id)+' '+chTitle(id)).toLowerCase().includes(q.toLowerCase()));if(!l.length)return'';
      return`<details ${open.has(s.k)||q?'open':''} data-s="${s.k}"><summary>${esc(s.name)} <span class="tag">${l.filter(on).length}/${l.length}</span></summary>${l.slice(0,300).map(id=>`<label class="row" style="gap:8px;margin:3px 0"><input type="checkbox" data-k="ch" data-id="${esc(id)}" ${on(id)?'checked':''} style="width:18px;height:18px"><span class="grow sm">${esc(chCode(id)+' '+chTitle(id))}</span></label>`).join('')}</details>`}).join('')}
    <div class="row" style="gap:8px;align-items:center;margin-top:16px"><h3 style="margin:0" class="grow">Tâches et projets</h3><button type="button" class="btn sm" data-lknew="task">+ Nouvelle tâche</button></div>${S.tasks.filter(x=>!(x.rec&&x.rec.f)).slice(0,200).map(x=>`<label class="row" style="gap:8px;margin:3px 0"><input type="checkbox" data-k="task" data-id="${x.id}" ${x.goal===gid?'checked':''} style="width:18px;height:18px"><span class="grow sm">${esc(x.t)}</span><span class="tag">${esc(x.cat||'')}</span></label>`).join('')||'<div class="mut sm">Aucune tâche pour l’instant.</div>'}<div class="row" style="gap:8px;align-items:center;margin-top:16px"><h3 style="margin:0" class="grow">Routines</h3><button type="button" class="btn sm" data-lknew="rout">+ Nouvelle routine</button></div>${(S.routines||[]).map(r=>`<label class="row" style="gap:8px;margin:3px 0"><input type="checkbox" data-k="rout" data-id="${esc(r.id)}" ${r.goal===gid?'checked':''} style="width:18px;height:18px"><span class="grow sm">${esc(r.name)}</span><span class="tag">${r.time||''}</span></label>`).join('')||'<div class="mut sm">Aucune routine.</div>'}
    <h3>Échéances</h3>${S.deadlines.map(x=>`<label class="row" style="gap:8px;margin:3px 0"><input type="checkbox" data-k="dl" data-id="${x.id}" ${x.goal===gid?'checked':''} style="width:18px;height:18px"><span class="grow sm">${esc(x.t)}</span><span class="tag">${x.date?fmt(x.date):'sans date'}</span></label>`).join('')||'<div class="mut sm">Aucune échéance.</div>'}
    <h3 style="margin-top:16px">Fichiers de l’objectif</h3>${media('goal:'+gid)||'<div class="mut sm">Aucun fichier.</div>'}${addM('goal:'+gid,'+ Fichier, photo ou vidéo')}`};
  body.addEventListener('change',e=>{const el=e.target,k=el.dataset.k,id=el.dataset.id;if(!k)return;
    const keep=d.scrollTop;
    if(k==='subj'){setCh(allIds().filter(c=>chSubjKey(c)===id),el.checked)}
    else if(k==='ch')setCh([id],el.checked);
    else if(k==='task')mut(()=>{const t=S.tasks.find(x=>x.id===id);if(t)t.goal=el.checked?gid:''},'Tâche reliée');
    else if(k==='dl')mut(()=>{const t=S.deadlines.find(x=>x.id===id);if(t)t.goal=el.checked?gid:''},'Échéance reliée');
    else if(k==='rout')mut(()=>{const t=S.routines.find(x=>x.id===id);if(t)t.goal=el.checked?gid:''},'Routine reliée');
    draw();d.scrollTop=keep});
  body.addEventListener('input',e=>{if(e.target.id==='lkq'){q=e.target.value;const p=e.target.selectionStart;draw();const n=body.querySelector('#lkq');n.focus();n.setSelectionRange(p,p)}});
  body.addEventListener('click',e=>{const b=e.target.closest('[data-lknew]');if(!b)return;e.preventDefault();window.__lkNew(b.dataset.lknew,gid,()=>{if(d.open)draw();else linkDlg(gid)})});
  body.addEventListener('toggle',e=>{const s=e.target.dataset&&e.target.dataset.s;if(s)e.target.open?open.add(s):open.delete(s)},true);
  draw()}


/* ---------- Avis (sans serveur) : lien GitHub Discussions + rappel poli ---------- */
const AVIS_URL='https://github.com/maiissa14/Neuronly/discussions/categories/livre-d-or',AVIS_K='espace_avis';
const avis=()=>{try{return JSON.parse(localStorage.getItem(AVIS_K)||'{}')}catch(e){return{}}};
function avisDue(){const a=avis(),p=getProfile()||{};if(!p.created||((p.A||{})['1.2']==='Moins de 15 ans'))return false;
  if(a.s==='done'||a.s==='never'||(a.n||0)>=2)return false;
  if(Date.now()-p.created<day)return false;return !a.until||Date.now()>a.until}
const dash2=VIEWS.dash;
VIEWS.dash=function(){const ban=avisDue()?`<div class="banner"><b>Ton avis compte.</b> Si l’appli t’aide, dis-nous ce que tu en penses et ce qui manque. C’est facultatif. Les avis sont publics. <span class="tiny">${window.avisEnabled&&avisEnabled()?'Sur la page Avis (compte Google) ou sur GitHub (compte GitHub).':'Sur GitHub, avec ton compte GitHub.'}</span> ${window.avisEnabled&&avisEnabled()?'<button class="btn sm pri" data-a="avisgo">Page Avis</button> ':''}<a href="${AVIS_URL}" target="_blank" rel="noopener" class="btn sm" data-a="avisdone">Sur GitHub</a> <button class="btn sm" data-a="avislater">Plus tard</button> <button class="btn sm" data-a="avisno">Non merci</button></div>`:'';return ban+dash2()};
ACT.avisgo=function(){ACT.avisdone();__setView('avis')};
ACT.avisdone=function(){localStorage.setItem(AVIS_K,JSON.stringify(Object.assign(avis(),{s:'done'})));setTimeout(render,200)};
ACT.avislater=function(){const a=avis();a.n=(a.n||0)+1;a.until=Date.now()+14*day;localStorage.setItem(AVIS_K,JSON.stringify(a));render()};
ACT.avisno=function(){localStorage.setItem(AVIS_K,JSON.stringify(Object.assign(avis(),{s:'never'})));render()};
const set2=VIEWS.set;
VIEWS.set=function(){return set2()+((((getProfile()||{}).A||{})['1.2']!=='Moins de 15 ans')?`<div class="card"><h2>Donner mon avis</h2><div class="sm mut">Une idée, un problème, un merci ? Écris-le dans le livre d’or public sur GitHub (compte GitHub nécessaire). Ton avis sera visible par tout le monde et lié à ton compte GitHub.</div><div class="row" style="margin-top:8px">${window.avisEnabled&&avisEnabled()?'<button class="btn pri" data-a="avisgo">Écrire sur la page Avis (Google)</button>':''}<a class="btn pri" href="${AVIS_URL}" target="_blank" rel="noopener">Donner mon avis</a></div></div>`:'')};

/* ---------- Google Drive (facultatif) ---------- */
const _persist=persist;persist=function(){_persist();driveSchedule()};
const set1=VIEWS.set;
VIEWS.set=function(){
  let card='';
  if(driveEnabled()){window.driveWarm&&driveWarm();const lk=driveLinked(),rd=driveReady();
   card=`<div class="card" id="drvcard"><h2>Sauvegarde automatique Google Drive</h2>
   <div class="sm mut">Facultatif. Une copie de tes données (envoyée en HTTPS) est gardée dans un dossier privé de ton Google Drive, réservé à cette appli : elle ne voit aucun autre fichier de ton Drive. Pratique si tu vides ton navigateur ou changes d’appareil. Aucun serveur de notre côté : tes données vont de ton navigateur vers ton propre Drive. Tu peux retirer l’accès à tout moment dans ton compte Google.</div>
   <div class="sm" style="margin-top:6px">État : <b id="drvst">${lk?(rd?(window.__driveStatus||'connecté'):'connecté, en pause : reconnecte-toi pour reprendre'):'non connecté'}</b>${lk&&driveMeta().last?' · dernière sauvegarde '+esc(new Date(driveMeta().last).toLocaleString('fr-FR')):''}</div>
   <div class="row" style="margin-top:8px">${lk?`<button class="btn pri" data-a="drvnow">${rd?'Sauvegarder maintenant':'Se reconnecter'}</button><button class="btn" data-a="drvunlink">Déconnecter</button>`:'<button class="btn pri" data-a="drvlink">Se connecter avec Google</button>'}</div>
   <div class="tiny" style="margin-top:6px">Sauvegarde automatique : chaque modification est envoyée au Drive. L’accès Google dure 1 heure ; quand il est fini et que des modifications attendent, ton prochain appui dans l’appli le renouvelle (une petite fenêtre Google s’ouvre et se ferme toute seule). Garde aussi un export de fichier de temps en temps.</div></div>`}
  return set1()+card};
window.driveWarm&&driveEnabled()&&0;
ACT.drvlink=async function(){
  const m=document.getElementById('drvst');if(m)m.textContent='Connexion…';
  try{const r=await driveLink();
    if(r.remote){const when=r.remote.date?new Date(r.remote.date).toLocaleString('fr-FR'):'date inconnue';
      if(await confirmDlg('Une sauvegarde existe déjà dans ton Drive','Sauvegarde du '+when+'. La restaurer remplace tes données actuelles sur cet appareil. Sinon, la sauvegarde actuelle de cet appareil remplacera celle du Drive.','Restaurer celle du Drive')){driveRestoreApply(r.remote);return}
      await drivePush()}
    toast('Google Drive connecté');render()}
  catch(e){toast(e.message||'Connexion impossible');try{render()}catch(_){}}};
ACT.drvnow=async function(){try{if(!driveReady())await driveSignIn(true);await drivePush();render()}catch(e){toast(e.message)}};
ACT.drvunlink=function(){driveUnlink();toast('Google Drive déconnecté (ta copie reste dans le Drive)');render()};
const dash1=VIEWS.dash;
VIEWS.dash=function(){const ban=(driveEnabled()&&driveLinked()&&!driveReady()&&driveMeta().dirty)?`<div class="banner">Modifications en attente de sauvegarde sur Google Drive. <button class="btn sm" data-a="drvnow">Reprendre</button></div>`:'';return ban+dash1()};
})();

/* ---------- couleur de fond (Paramètres) ---------- */
ACT.aienable=function(){const p=getProfile()||{};p.wantAI='oui';setProfile(p);applyTheme();render();toast('IA activée : colle ta clé Gemini dans la carte IA')};
ACT.fxcol=function(el){mut(()=>{(S.set.fxu=S.set.fxu||{})[el.dataset.k]=el.value;(S.set.fx=S.set.fx||{})[el.dataset.k]=el.value},'Fond 3D');window.fxApply&&fxApply()};ACT.fxreset=function(){mut(()=>{const dkc=(S.set.theme||'dark')!=='light'&&(!S.set.bg||(window.BGS&&BGS[S.set.bg]&&BGS[S.set.bg][1]==='dark'));S.set.fxu=dkc?{bg:'#000000',ink:'#111111',ac:'#222222'}:{};S.set.fx=Object.assign({},S.set.fxu);S.set.bgFx=0},'Fond 3D');applyTheme();window.fxApply&&fxApply()};
ACT.concours=function(){const p=getProfile()||{};p.concours=!p.concours;setProfile(p);toast(p.concours?'Partie concours activée':'Partie concours masquée');setTimeout(()=>location.reload(),600)};
ACT.setbg=function(el){mut(()=>{const v=el.dataset.v||'';S.set.bg=v;if(v&&window.BGS&&BGS[v])S.set.theme=BGS[v][1];applyTheme()},'Fond modifié');render()};
ACT.bgc=function(el){mut(()=>{S.set.bg=el.value;if(/^#[0-9a-f]{6}$/i.test(el.value))S.set.theme=window.__lum(el.value)<.4?'dark':'light';applyTheme()},'Fond modifié')};
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(S.set&&S.set.theme==='auto')applyTheme()})}catch(e){}

/* ---------- tableau de bord : un grand carré à pages (cerveau, aujourd'hui, semaine) ---------- */
(function(){
let page=0;
const _d=VIEWS.dash;
VIEWS.dash=function(){
  const t=document.createElement('template');t.innerHTML=_d();
  const hero=t.content.querySelector('.hero.hb'),dash=t.content.querySelector('.dash');
  if(!hero||!dash)return _d();
  const cards=[...dash.children];
  const find=re=>cards.find(c=>re.test((c.querySelector('h2')||{}).textContent||''));
  const today=find(/^À faire aujourd/),week=find(/^Cette semaine/);
  const pages=[['Bonjour',hero]];
  const rest=[week,today,...cards.filter(c=>c!==today&&c!==week)].filter(Boolean);
  {const sd=(tab.dash&&tab.dash.day)||TODAY();const nm=fmtY?fmtY(sd):sd;
   const pl=(k,cat,lab)=>'<button type="button" class="dplus" data-a="caladd" data-k="'+k+'"'+(cat?' data-cat="'+cat+'"':'')+' data-date="'+sd+'" aria-label="'+lab+'" title="'+lab+'">+</button>';
   const KS={c:['ch','','Ajouter un chapitre le '],j:['ses','','Ajouter une séance le '],e:['task','','Ajouter une tâche le '],p:['task','Vie personnelle','Ajouter une tâche perso le '],w:['task','Professionnel','Ajouter une tâche pro le '],r:['rout','','Ajouter une routine le ']};
   rest.forEach(c=>{const h=c.querySelector('h2');if(h&&c.classList.contains('c7')&&!h.querySelector('.dplus'))h.insertAdjacentHTML('beforeend',pl('','','Ajouter le '+nm));
    c.querySelectorAll('details.acc').forEach(d=>{const s=d.querySelector('summary'),m=KS[d.dataset.acc];if(s&&m&&!s.querySelector('.dplus'))s.insertAdjacentHTML('beforeend',pl(m[0],m[1],m[2]+nm))})})}
  if(rest.length){const box=document.createElement('div');box.className='dsuite';rest.forEach(c=>box.append(c));pages.push(['Cette semaine et à faire aujourd’hui',box])}
  if(page>=pages.length)page=0;
  const pg=document.createElement('div');pg.className='dpager';pg.id='dpager';pg.setAttribute('role','region');pg.setAttribute('aria-roledescription','carrousel');pg.setAttribute('aria-label','Tableau de bord');
  const tr=document.createElement('div');tr.className='dtrack';tr.style.transform='translateX(-'+page*100+'%)';
  pages.forEach(([n,el],i)=>{const s=document.createElement('section');s.className='dpage';s.setAttribute('aria-label',n);s.setAttribute('aria-hidden',i===page?'false':'true');if(i)el.removeAttribute('style');s.append(el);tr.append(s)});
  pg.append(tr);
  const nav=document.createElement('div');nav.className='dnav';
  nav.innerHTML='<button type="button" class="dbtn dprev" data-a="dgo" data-v="-1" aria-label="Page précédente"'+(page?'':' hidden')+'>‹</button><span class="ddots">'+pages.map((p,i)=>'<button type="button" data-a="dpage" data-v="'+i+'" aria-label="'+p[0].replace(/"/g,'')+'" aria-current="'+(i===page)+'"></button>').join('')+'</span><button type="button" class="dbtn dnext" data-a="dgo" data-v="1" aria-label="Page suivante"'+(page<pages.length-1?'':' hidden')+'>›</button>';
  pg.append(nav);
  const out=document.createElement('div');while(t.content.firstChild){const n=t.content.firstChild;if(n===hero||n===dash){n.remove();continue}out.append(n)}
  return out.innerHTML+pg.outerHTML};
const p0=()=>[...document.querySelectorAll('#dpager .dpage')];
function go(i){const p=document.getElementById('dpager');if(!p)return;const n=p.querySelectorAll('.dpage').length;i=Math.max(0,Math.min(n-1,i));page=i;
  p.querySelector('.dtrack').style.transform='translateX(-'+i*100+'%)';
  p.querySelectorAll('.dpage').forEach((s,k)=>s.setAttribute('aria-hidden',k===i?'false':'true'));
  p.querySelectorAll('.ddots button').forEach((b,k)=>b.setAttribute('aria-current',k===i));
  p.querySelector('.dprev').hidden=i===0;p.querySelector('.dnext').hidden=i===n-1}
window.__dashGo=go;
ACT.dgo=function(el){go(page+(+el.dataset.v))};
ACT.dpage=function(el){go(+el.dataset.v)};
/* glisser horizontalement dans le carré */
let g=null;
document.addEventListener('pointerdown',e=>{const p=e.target.closest&&e.target.closest('#dpager');if(!p||e.button>0||e.target.closest('input,textarea,select,summary'))return;g={x:e.clientX,y:e.clientY,done:0}},true);
document.addEventListener('pointermove',e=>{if(!g||g.done)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.6){g.done=1;window.__dMoved=1;const d=dx<0?1:-1,n=p0().length,t=page+d;if(t>=0&&t<n)go(t);else if(window.__swipe)__swipe(d)}},true);
document.addEventListener('pointerup',()=>{g=null;setTimeout(()=>{window.__dMoved=0},0)},true);
document.addEventListener('click',e=>{if(window.__dMoved&&e.target.closest&&e.target.closest('#dpager')){e.stopPropagation();e.preventDefault()}},true);
document.addEventListener('keydown',e=>{const p=document.getElementById('dpager');if(!p||!p.contains(document.activeElement)||document.activeElement.matches('input,textarea,select'))return;
  if(e.key==='ArrowRight'){go(page+1);e.preventDefault()}else if(e.key==='ArrowLeft'){go(page-1);e.preventDefault()}});
const st=document.createElement('style');st.textContent=`
.dpager{position:relative;overflow:hidden;border-radius:22px;border:1px solid color-mix(in srgb,var(--fg) 8%,transparent);background:color-mix(in srgb,var(--bg2) 55%,transparent);-webkit-backdrop-filter:blur(28px) saturate(1.5);backdrop-filter:blur(28px) saturate(1.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.08);height:clamp(420px,calc(100vh - 72px),760px);height:clamp(420px,calc(100svh - 72px - env(safe-area-inset-bottom,0px)),760px);margin-bottom:0}
.dtrack{display:flex;height:100%;transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.dpage{flex:0 0 100%;min-width:0;height:100%;overflow:auto;padding:0 0 20px}.dpage .hero.hb>div:first-child{padding-right:150px}
.dsuite>.card{margin:0!important;border:0!important;background:none!important;box-shadow:none!important;padding:24px 28px!important;border-radius:0!important}
.dpage>.hero.hb{background:none!important;border:0!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;margin:0!important;height:100%!important;box-sizing:border-box;display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;align-items:stretch!important;justify-content:flex-start;padding:24px 28px!important}
.dpage .hero.hb #brainslot{width:100%!important;align-self:stretch;flex:1 1 0;height:auto!important;min-height:240px;max-height:none;margin:6px 0!important}.dsuite{display:flex;flex-direction:column;gap:12px;padding:12px 0}.dsuite>.card{border-top:.5px solid var(--line)!important}.dsuite>.card:first-child{border-top:0!important}.dpage .hero.hb .zbtn{justify-content:center}.dpage .hero.hb>div:first-child{text-align:left!important;align-self:flex-start!important;width:100%}.dpage .hero.hb h1,.dpage .hero.hb .hd,.dpage .hero.hb .tm{text-align:left!important;margin-left:0!important}
.dpage>.hero.hb{display:grid!important;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto minmax(0,1fr);column-gap:16px;align-items:stretch!important}
.dpage .hero.hb>div:first-child{flex:none!important;grid-column:1/-1;grid-row:1}
.dpage .hero.hb #brainslot{grid-column:1;grid-row:2;min-height:0;height:100%!important;margin:0!important;overflow:visible}
.dpage .hero.hb .zbtn{grid-column:2;grid-row:2;flex-direction:column;flex-wrap:nowrap;align-self:center;justify-content:center;margin:0;gap:10px}
.dpage .hero.hb .zbtn .btn{justify-content:flex-start;min-width:112px}
@media(max-width:640px){.dpage>.hero.hb{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto}.dpage .hero.hb #brainslot{grid-column:1;grid-row:2}.dpage .hero.hb .zbtn{grid-column:1;grid-row:3;flex-direction:row;flex-wrap:wrap;margin-top:8px}.dpage .hero.hb .zbtn .btn{min-width:0;padding-inline:12px}.dpage .hero.hb .zbtn{padding-right:68px}}
.dnav{position:absolute;left:0;right:0;top:14px;display:flex;align-items:center;justify-content:flex-end;gap:12px;padding:0 16px;pointer-events:none}
.dnav>*{pointer-events:auto}
.dbtn{background:color-mix(in srgb,var(--fg) 10%,transparent)!important;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);width:44px;height:44px;border-radius:22px;border:.5px solid var(--line);background:var(--bg3);color:var(--fg);font-size:22px;line-height:1;cursor:pointer;padding:0}
.dbtn[hidden]{display:none}.spchk{display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 2px;cursor:pointer;width:auto;height:auto;border:0;border-radius:0;background:none}.spchk input[type=checkbox],.spchk input[type=radio],input[type=checkbox],input[type=radio]{-webkit-appearance:auto!important;appearance:auto!important;width:22px!important;height:22px!important;min-width:22px;min-height:0!important;padding:0!important;margin:0;flex:none;accent-color:var(--ac,#0a84ff);border-radius:6px}input[type=radio]{border-radius:50%!important}label:has(>input[type=checkbox]),label:has(>input[type=radio]){cursor:pointer}dialog{max-height:calc(100svh - 32px)!important;overflow:auto;overscroll-behavior:contain}.card+.card{margin-top:16px}.grid>.card+.card,.dash>.card+.card,.row>.card+.card,.pgrid>.card+.card,[style*="display:grid"]>.card+.card,[style*="display: grid"]>.card+.card,.apprwrap>.card+.card,.lk-card+.lk-card{margin-top:0}.card+.lk-card,.lk-card+.card,.lk-card+.lk-card{margin-top:16px}.dpage .hero.hb>div:first-child{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 18px}.dpage .hero.hb h1{font-size:clamp(40px,5.2vw,68px)!important;line-height:1.02!important;margin:0!important}.dpage .hero.hb .hd,.dpage .hero.hb .tm{margin:0!important}.dplus{float:right;width:30px;height:30px;border-radius:50%;border:1px solid var(--bd,rgba(255,255,255,.18));background:rgba(255,255,255,.08);color:inherit;font-size:18px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:transform .16s cubic-bezier(.2,.8,.2,1),background-color .16s}.dplus:active{transform:scale(.92)}.nav.addsp{opacity:.8}dialog{transition:opacity .22s cubic-bezier(.2,.8,.2,1),transform .22s cubic-bezier(.2,.8,.2,1),overlay .22s allow-discrete,display .22s allow-discrete}dialog[open]{opacity:1;transform:none}@starting-style{dialog[open]{opacity:0;transform:translateY(10px) scale(.98)}dialog[open]::backdrop{opacity:0}}dialog.closing{opacity:0!important;transform:translateY(8px) scale(.98)!important}dialog.closing::backdrop{opacity:0}dialog{will-change:opacity,transform}dialog::backdrop{transition:opacity .22s,background-color .22s}.btn:active,.nav:active,button:active{transition:transform .08s}.btn:active{transform:scale(.97)}@media(prefers-reduced-motion:reduce){dialog,dialog::backdrop,.dplus{transition:none!important}}.dnav .dprev{order:1}.dnav .dnext{order:2}.dnav .ddots{order:3}
.dbtn:focus-visible,.ddots button:focus-visible{outline:2px solid var(--ac);outline-offset:2px}
.ddots{display:flex;gap:4px}.ddots button{width:28px;height:28px;border:0;background:none;padding:0;cursor:pointer;position:relative}
.ddots button::after{content:"";position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--fg3);opacity:.5;transition:all .25s}
.ddots button[aria-current=true]::after{background:var(--fg);opacity:1;width:20px;margin-left:-10px;border-radius:4px}
@media(max-width:640px){.dpager{height:clamp(420px,calc(100svh - 150px),720px)}.dsuite>.card,.dpage>.hero.hb{padding:18px!important}}
@media(prefers-reduced-motion:reduce){.dtrack,.ddots button::after{transition:none}}
`;document.head.append(st);
})();
(function(){const s=document.createElement('style');s.textContent=`.dayflex{display:flex;gap:16px;align-items:flex-start}.dayg{flex:1;min-width:0}
.daylist{width:min(320px,32vw);flex:none;position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto;margin:0!important}
.daylist.dragging{overflow:visible;z-index:50}
@media(max-width:800px){.dayflex{flex-direction:column-reverse;align-items:stretch}.dayg{width:100%}.daylist{width:auto;position:static;max-height:none;align-self:stretch}}
[data-slotdrag],[data-slotsize]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
html.slotdragging,html.slotdragging *{-webkit-user-select:none!important;user-select:none!important;cursor:grabbing!important}
@media(pointer:coarse){[data-slotsize]{height:24px!important;line-height:22px!important}}
`;document.head.append(s)})();

/* ---------- Mon compte : connexion Google et sauvegarde Drive, depuis le menu ---------- */
(function(){
const st=document.createElement('style');st.textContent=`
.brandrow{display:flex;align-items:flex-start;justify-content:space-between;gap:4px}
.brandrow .brand{flex:1;min-width:0}
.acct{flex:none;width:36px;height:36px;margin:2px 6px 0 0;border-radius:18px;border:.5px solid var(--line);background:var(--bg3);color:var(--fg);display:grid;place-items:center;cursor:pointer;padding:0}
.acct.on{background:var(--ink);color:var(--onink)}
.acct:focus-visible{outline:2px solid var(--ac);outline-offset:2px}
@media(max-width:1000px){.brandrow{justify-content:center}.brandrow .brand{display:none}.acct{margin:0 0 8px}}
@media(max-width:640px){.brandrow{position:fixed;top:max(8px,env(safe-area-inset-top));right:8px;z-index:30}.acct{margin:0;background:color-mix(in srgb,var(--bg2) 80%,transparent);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}}
`;document.head.append(st);
let d=null;
function refreshBtn(){const b=document.querySelector('.acct');if(b)b.classList.toggle('on',!!(window.driveLinked&&driveLinked()))}
const _r=window.render;window.render=function(){_r();refreshBtn()};
function panel(msg){window.__acctMsg=msg||'';if(typeof __getView==='function'&&__getView()==='acct')render();else __setView('acct')}
VIEWS.acct=function(){const msg=window.__acctMsg||'';window.__acctMsg='';
  const P=getProfile()||{},A=P.A||{};const en=window.driveEnabled&&driveEnabled(),lk=en&&driveLinked(),rd=en&&driveReady();
  const minor=A['1.2']==='Moins de 15 ans';if(window.driveWarm&&en)driveWarm();
  const name=(S.set.userName||A['1.1']||'').trim();
  const row=(l,v)=>v?'<div class="acrow"><span class="mut">'+esc(l)+'</span><b>'+esc(v)+'</b></div>':'';
  const subs=(S.subjects||[]).map(x=>x.name).filter(Boolean);
  let h='<div class="top"><div><h1>Mon compte</h1><div class="sub">Ces informations viennent de ton questionnaire et restent sur cet appareil.</div></div></div>';
  h+='<div class="card acme"><div class="acav" aria-hidden="true">'+esc((name||'?').slice(0,1).toUpperCase())+'</div><div class="grow"><h2 style="margin:0">'+esc(name||'Sans nom')+'</h2>'
   +'<div class="acgrid">'+row('Âge',A['1.2'])+row('Situation',A['1.3'])+row('Niveau',typeof A['2.1']==='string'?A['2.1']:'')+row('Filière',typeof A['2.2']==='string'?A['2.2']:(Array.isArray(A['2.2'])?A['2.2'].join(', '):''))+row('Matières',subs.join(', '))+row('Objectif principal',A['3.1'])+row('Parties utilisées',(S.set.zones||[]).join(', '))+'</div>'
   +'<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn" data-a="acname">Changer mon nom</button><button class="btn" data-a="go" data-v="set">Paramètres</button></div></div></div>';
  h+='<div class="card"><h2 style="margin-top:0">Connexion</h2>';
  if(minor)h+='<p class="mut">Les fonctions en ligne (connexion Google, sauvegarde Drive) sont proposées à partir de 15 ans. Tes données restent sur cet appareil : exporte un fichier de sauvegarde dans Paramètres.</p>';
  else if(!en)h+='<p class="mut">La connexion Google n’est pas disponible pour le moment. Tes données restent sur cet appareil : exporte un fichier de sauvegarde dans Paramètres.</p>';
  else if(!lk)h+='<p class="mut">Aucun compte Google n’est connecté. Te connecter garde une copie privée de ton espace dans ton Google Drive : tu le retrouves après avoir vidé ton navigateur ou sur un autre appareil. L’appli ne lit aucun autre fichier.</p><p class="mut" id="acst" role="status">'+esc(msg)+'</p><button class="btn pri" data-a="acctlink">Se connecter avec Google</button>';
  else{const em=window.driveEmail&&driveEmail();
    h+='<p style="margin:0 0 4px"><b>'+(em?esc(em):'Compte Google connecté')+'</b></p><p class="mut" id="acst" role="status">'+esc(msg||(rd?(window.__driveStatus||'Sauvegarde automatique active.'):'En pause : reconnecte-toi pour reprendre la sauvegarde.'))+'</p>'
     +'<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" data-a="acctnow">'+(rd?'Sauvegarder maintenant':'Se reconnecter')+'</button><button class="btn" data-a="acctrestore">Restaurer depuis le Drive</button><button class="btn bad" data-a="acctout">Se déconnecter</button></div>';
    if(!em&&rd&&window.driveWho)setTimeout(()=>driveWho().then(()=>{if(__getView()==='acct')render()}).catch(()=>{}),0)}
  return h+'</div>'};
ACT.acname=function(){const d=dlg('<h2 style="margin-top:0">Ton nom</h2><input id="acn" value="'+esc(S.set.userName||'')+'" maxlength="40" style="width:100%;padding:10px" aria-label="Nom"><div class="row" style="margin-top:12px"><button class="btn pri" id="acnok">Enregistrer</button></div>');
  const i=d.querySelector('#acn');setTimeout(()=>i.focus(),50);d.querySelector('#acnok').onclick=()=>{const n=i.value.trim().slice(0,40);d.close();mut(()=>{S.set.userName=n},'Nom modifié');const p=getProfile()||{};p.A=p.A||{};p.A['1.1']=n;setProfile(p)}};
{const s2=document.createElement('style');s2.textContent='.acme{display:flex;gap:18px;align-items:flex-start}.acav{width:64px;height:64px;border-radius:32px;background:var(--ac);color:var(--onac);display:grid;place-items:center;font-size:28px;font-weight:600;flex:none}.acgrid{display:grid;gap:6px;margin-top:10px}.acrow{display:grid;grid-template-columns:150px 1fr;gap:12px}.acrow b{font-weight:500}@media(max-width:640px){.acme{flex-direction:column}.acrow{grid-template-columns:1fr;gap:0}}';document.head.append(s2)}
window.__acctPanel=panel;
ACT.acct=()=>panel();
const say=t=>{const m=document.getElementById('acst');if(m)m.textContent=t};
ACT.acctlink=async function(){say('Connexion…');
  try{const r=await driveLink();
    if(r.remote){const when=r.remote.date?new Date(r.remote.date).toLocaleString('fr-FR'):'date inconnue';
      if(await confirmDlg('Une sauvegarde existe déjà dans ton Drive','Sauvegarde du '+when+'. La restaurer remplace tes données actuelles sur cet appareil. Sinon, la sauvegarde de cet appareil remplacera celle du Drive.','Restaurer celle du Drive')){driveRestoreApply(r.remote);return}
      await drivePush()}
    toast('Google Drive connecté');try{await driveWho()}catch(_){}render();panel()}
  catch(e){say(e.message||'Connexion impossible')}};
ACT.acctnow=async function(){say('Sauvegarde…');try{if(!driveReady())await driveSignIn(true);await drivePush();render();panel()}catch(e){say(e.message||'Échec')}};
ACT.acctrestore=async function(){say('Recherche de la sauvegarde…');
  try{if(!driveReady())await driveSignIn(true);const r=await drivePull();
    if(!r){say('Aucune sauvegarde sur ce Drive');return}
    const when=r.date?new Date(r.date).toLocaleString('fr-FR'):'date inconnue';
    if(await confirmDlg('Restaurer la sauvegarde du Drive ?','Sauvegarde du '+when+'. Elle remplace tes données actuelles sur cet appareil.','Restaurer')){driveRestoreApply(r)}else panel()}
  catch(e){say(e.message||'Échec')}};
ACT.acctout=function(){driveUnlink();toast('Google Drive déconnecté (ta copie reste dans le Drive)');render();panel()};
ACT.acctset=function(){__setView('set')};
})();

/* ---------- Flashcards : importer des cartes (texte, CSV, collage) ---------- */
(function(){
const IMP={txt:'',set:'Import'};
const EX="Capitale de la France >>> Paris\nDérivée de $x^2$ >>> $2x$\nÉnergie cinétique >>> $E_c = \\frac{1}{2} m v^2$";
const EX2="Qu’est-ce qu’une fonction convexe ?\n>>>\nUne fonction dont le graphe est sous ses cordes :\n$f(tx+(1-t)y) \\le t f(x) + (1-t) f(y)$\n***\nThéorème de Pythagore\n>>>\nDans un triangle rectangle, $a^2 + b^2 = c^2$.\n***";
function parse(t){
  const cards=[],errs=[];t=String(t||'').replace(/\r/g,'').replace(/^﻿/,'');
  if(/>>>/.test(t))return parseNew(t);
  const L=t.split('\n');
  const block=L.some(l=>/^\s*(-|---)\s*$/.test(l));
  if(block){
    let cur=[],n0=1;const flush=(end)=>{if(!cur.some(x=>x.trim()))return;
      const i=cur.findIndex(x=>/^\s*[\/|]\s*$/.test(x));let q,a;
      if(i>=0){q=cur.slice(0,i).join('\n').trim();a=cur.slice(i+1).join('\n').trim()}
      else{const j=cur.findIndex(x=>/\s[\/|]\s/.test(x));if(j>=0){const m=cur[j].split(/\s[\/|]\s(.*)/s);q=(cur.slice(0,j).concat(m[0])).join('\n').trim();a=[m[1]].concat(cur.slice(j+1)).join('\n').trim()}}
      if(q&&a)cards.push({q,a});else errs.push('Ligne '+n0+' : carte incomplète (il faut un recto, un « / » et un verso)')};
    L.forEach((l,k)=>{if(/^\s*(-|---)\s*$/.test(l)){flush();cur=[];n0=k+2}else{if(!cur.some(x=>x.trim()))n0=k+1;cur.push(l)}});flush();
  }else{
    L.forEach((l,k)=>{if(!l.trim())return;let m=l.split(/\s[\/|]\s(.*)/s);
      if(m.length<2)m=l.split(/\t(.*)/s);if(m.length<2&&/;/.test(l))m=l.split(/;(.*)/s);
      const q=(m[0]||'').trim().replace(/^"|"$/g,''),a=(m[1]||'').trim().replace(/^"|"$/g,'');
      if(q&&a)cards.push({q,a});else errs.push('Ligne '+(k+1)+' : pas de « >>> » entre le recto et le verso → « '+l.slice(0,50)+(l.length>50?'…':'')+' »')})}
  return{cards,errs}}
/* format sans conflit avec LaTeX : « >>> » entre recto et verso, « *** » seul sur une ligne entre deux cartes */
function parseNew(t){const cards=[],errs=[];const L=t.split('\n');let blocks=[],cur=[],n0=1;
  const multi=L.some(l=>/^\s*\*\*\*\s*$/.test(l));
  if(multi){L.forEach((l,k)=>{if(/^\s*\*\*\*\s*$/.test(l)){blocks.push([n0,cur.join('\n')]);cur=[];n0=k+2}else{if(!cur.length&&!l.trim())n0=k+2;cur.push(l)}});blocks.push([n0,cur.join('\n')])}
  else L.forEach((l,k)=>blocks.push([k+1,l]));
  blocks.forEach(([n,b])=>{if(!b.trim())return;const i=b.indexOf('>>>');
    if(i<0){errs.push('Ligne '+n+' : pas de « >>> » entre le recto et le verso → « '+b.trim().slice(0,50)+(b.trim().length>50?'…':'')+' »');return}
    const q=b.slice(0,i).trim(),a=b.slice(i+3).trim();if(q&&a)cards.push({q,a});else errs.push('Ligne '+n+' : carte incomplète (il faut un recto, « >>> » et un verso)')});
  return{cards,errs}}
function prev(){const el=document.getElementById('impprev');if(!el)return;const r=parse(IMP.txt),ch=ankiCh;
  const ok=r.cards.length>0&&!!ch;
  el.innerHTML=(IMP.txt.trim()?`<p><b>${r.cards.length}</b> carte(s) reconnue(s)${r.errs.length?`, <b>${r.errs.length}</b> ligne(s) à corriger`:''}.</p>`:'<p class="mut">Colle du texte ou choisis un fichier : l’aperçu apparaît ici.</p>')
   +(r.errs.length?`<div class="warn" style="margin:6px 0">${r.errs.slice(0,8).map(esc).join('<br>')}${r.errs.length>8?'<br>… et '+(r.errs.length-8)+' autre(s)':''}</div>`:'')
   +(r.cards.length?`<div style="max-height:260px;overflow:auto;border:.5px solid var(--line);border-radius:10px"><table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th style="text-align:left;padding:6px 8px">Recto</th><th style="text-align:left;padding:6px 8px">Verso</th></tr>${r.cards.slice(0,50).map(c=>`<tr style="border-top:.5px solid var(--line)"><td class="imprich" data-t="${esc(c.q)}" style="padding:6px 8px;vertical-align:top">${esc(c.q)}</td><td class="imprich" data-t="${esc(c.a)}" style="padding:6px 8px;vertical-align:top">${esc(c.a)}</td></tr>`).join('')}</table></div>${r.cards.length>50?`<p class="mut">Aperçu des 50 premières cartes sur ${r.cards.length}.</p>`:''}`:'')
   +`<div class="row" style="margin-top:10px;gap:8px"><button class="btn pri" ${ok?'':'disabled'} onclick="__imp.go()">Importer ${r.cards.length||''} carte(s)</button><button class="btn" onclick="__imp.clear()">Effacer</button></div>`
   +(!ch&&r.cards.length?'<p class="mut">Choisis d’abord le chapitre où ranger les cartes.</p><p class="tiny mut">Le nom du groupe sert à trier les cartes d’un même chapitre, par exemple « Vocabulaire » et « Dates ». Sans nom, elles vont dans le groupe « Import ».</p>':'');
  try{el.querySelectorAll('.imprich').forEach(td=>rich(td,td.dataset.t))}catch(e){}}
window.__imp={
  input(v){IMP.txt=v;prev()},set(v){IMP.set=v.trim()||'Import'},ch(v){ankiCh=pickCh(v)||'';prev()},
  clear(){IMP.txt='';const t=document.getElementById('imptxt');if(t)t.value='';prev()},
  async file(inp){const f=inp.files[0];if(!f)return;if(f.size>2e6){toast('Fichier trop gros (2 Mo maximum)');return}
    let t=await f.text();IMP.txt=t;const el=document.getElementById('imptxt');if(el)el.value=t;inp.value='';prev()},
  newch(){const t=(document.getElementById('impnt').value||'').trim(),sk=document.getElementById('impns').value;if(!t){toast('Donne un titre au chapitre');return}
    const id='C'+uid();mut(()=>{const c={id,s:SK2G[sk],n:0,t,o:'',th:'',res:[],custom:1,ord:9999+S.custom.length};S.custom.push(c);CHS[id]=c;cst(id).s=sk},'Nouveau chapitre');ankiCh=id;render()},
  copy(){navigator.clipboard&&navigator.clipboard.writeText(EX).then(()=>toast('Exemple copié'),()=>{})},
  model(){const b=new Blob(['﻿'+EX2.replace(/\n/g,'\r\n')],{type:'text/plain'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='modele-flashcards.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)},
  go(){const r=parse(IMP.txt);if(!r.cards.length||!ankiCh)return;const ch=ankiCh,set=IMP.set||'Import';
    mut(()=>{((S.cards??={})[ch]??=[]).push(...r.cards.map(c=>({q:c.q,a:c.a,set,cat:'',p:0,doc:''})))},r.cards.length+' flashcard(s) importée(s)');
    toast(r.cards.length+' carte(s) ajoutée(s) dans « '+chTitle(ch)+' »');IMP.txt='';tab.anki.t='cards';render()}};
window.__EX=typeof EX==='string'?EX:'';window.fcImport=function(){window.__EX=EX;
  return `<div class="card"><h2>Importer des flashcards</h2>
  <p class="mut" style="margin-top:0">Pas besoin d’IA : écris tes cartes dans un fichier texte (.txt, .csv ou .md) ou colle-les ici. Chaque carte a un <b>recto</b> et un <b>verso</b> séparés par <b>« >>> »</b> (trois chevrons). Ce symbole n’apparaît ni dans les formules LaTeX ni dans les cours : tu peux écrire librement des /, des - et des formules comme <code>$\\frac{a}{b}$</code>.</p>
  <div class="q"><b>Format simple : une carte par ligne</b><pre style="white-space:pre-wrap;margin:6px 0">${esc(EX)}</pre>
  <b>Format long : plusieurs lignes par carte</b><p class="mut" style="margin:4px 0">Mets « >>> » seul sur une ligne entre le recto et le verso, et « *** » (trois étoiles) seul sur une ligne pour passer à la carte suivante. Les formules s’écrivent en LaTeX entre $…$ (ou $$…$$ pour une formule centrée) et s’affichent dans les cartes.</p><pre style="white-space:pre-wrap;margin:6px 0">${esc(EX2)}</pre>
  <p class="mut" style="margin:10px 0 4px">Pour t’aider à démarrer :</p><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" onclick="var t=document.getElementById('imptxt');t.value=window.__EX;__imp.input(window.__EX);t.scrollIntoView({block:'center'})">Essayer avec cet exemple</button><button class="btn" onclick="__imp.copy()">Copier l’exemple (à coller dans ton fichier)</button><button class="btn" onclick="__imp.model()">Télécharger un fichier modèle</button></div><p class="tiny mut" style="margin:6px 0 0">« Essayer » remplit la zone 2 plus bas pour voir l’aperçu tout de suite. « Copier » met l’exemple dans ton presse-papiers pour le coller dans ton propre fichier.</p></div></div>
  <div class="card"><p><b>1. Le chapitre</b> où ranger les cartes</p>${chList()}<div class="row" style="gap:8px;flex-wrap:wrap"><input list="chl" placeholder="Chercher un chapitre" value="${esc(ankiCh?chCode(ankiCh)+' '+chTitle(ankiCh):'')}" style="flex:1;min-width:200px;padding:9px" onchange="__imp.ch(this.value)"><label style="display:flex;flex-direction:column;gap:2px;width:220px"><span class="tiny mut">Nom du groupe de cartes (facultatif)</span><input placeholder="Ex. Vocabulaire, Dates" value="${esc(IMP.set)}" style="padding:9px" onchange="__imp.set(this.value)" aria-label="Nom du groupe de cartes"></label></div><div class="row" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap"><span class="mut sm">Pas de chapitre qui convient ?</span><button class="btn" onclick="__imp.newch()">+ Créer un chapitre</button></div>
  <p style="margin-top:14px"><b>2. Tes cartes</b> : colle du texte ou choisis un fichier</p>
  <textarea id="imptxt" rows="8" style="width:100%;padding:10px;box-sizing:border-box" placeholder="Recto >>> Verso" oninput="__imp.input(this.value)">${esc(IMP.txt)}</textarea>
  <div class="row" style="margin-top:8px"><label class="btn">Choisir un fichier<input type="file" accept=".txt,.csv,.md,.markdown,text/plain,text/csv" hidden onchange="__imp.file(this)"></label></div>
  <p style="margin-top:14px"><b>3. Aperçu</b></p><div id="impprev"></div></div>`}
})();


/* ---------- Aperçu en direct de l'apparence (Paramètres et questionnaire) ---------- */
(function(){
const lum=window.__lum,mixHex=window.__mix;
const st=document.createElement('style');st.textContent=`
#apprcard{grid-column:1/-1}.apprwrap{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:20px;align-items:start}
.apprside{position:sticky;top:12px;display:flex;flex-direction:column;gap:10px;order:2}.apprwrap>.grid{min-width:0;align-content:start;grid-template-columns:minmax(0,1fr)!important}.apprwrap .throw{min-width:0;max-width:100%}
@media(max-width:900px){.apprwrap{grid-template-columns:1fr}.apprside{position:static;order:-1}}
.apprprev{--pb:#0f0f0f;--pb2:#1a1a1a;--pf:#f5f5f7;--pf2:#9a9aa1;--pl:rgba(255,255,255,.12);--pa:#8e8e93;--pw:#1c1c1e;--pwa:#8e8e93;display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px;padding:10px;border-radius:16px;background:radial-gradient(70% 60% at 85% 10%,color-mix(in srgb,var(--pwa) 35%,transparent),transparent 70%),var(--pw);border:.5px solid var(--pl);color:var(--pf);font-size:11px;min-height:190px;transition:background-color .2s,color .2s}
.apv-side{background:color-mix(in srgb,var(--pb2) 70%,transparent);border:.5px solid var(--pl);border-radius:10px;padding:8px 6px;display:flex;flex-direction:column;gap:6px}
.apv-side i{display:block;height:6px;border-radius:3px;background:var(--pf2);opacity:.5}.apv-side i:first-child{background:var(--pa);opacity:1}
.apv-main{display:flex;flex-direction:column;gap:8px;min-width:0}
.apv-glass{background:color-mix(in srgb,var(--pb2) 55%,transparent);border:.5px solid var(--pl);border-radius:12px;padding:10px;display:grid;grid-template-columns:1fr auto;gap:2px 8px;backdrop-filter:blur(8px)}
.apv-glass b{font-size:18px;font-weight:600;grid-column:1/-1}.apv-glass span{color:var(--pf2);grid-column:1/-1}
.apv-brain{height:44px;border-radius:50%;margin:6px 0;background:radial-gradient(circle at 30% 40%,var(--pa) 0 18%,transparent 19%),radial-gradient(circle at 60% 50%,color-mix(in srgb,var(--pa) 60%,var(--pf2)) 0 14%,transparent 15%),radial-gradient(circle at 45% 65%,var(--pf2) 0 10%,transparent 11%)}
.apv-btns{display:flex;gap:6px}.apv-btns u{text-decoration:none;padding:4px 10px;border-radius:999px;border:.5px solid var(--pl);background:color-mix(in srgb,var(--pb2) 80%,transparent)}.apv-btns u:first-child{background:var(--p1,var(--pa));color:var(--pi1,#fff);border-color:transparent}.apv-btns u:nth-child(2){background:var(--p2,var(--pb2));color:var(--pi2,var(--pf));border-color:transparent}
.apv-card{background:var(--pb2);border:.5px solid var(--pl);border-radius:10px;padding:8px;display:flex;align-items:center;gap:8px}.apv-card em{width:8px;height:8px;border-radius:50%;background:var(--pa)}.apv-card span{flex:1}.apv-card s{width:36px;height:5px;border-radius:3px;background:var(--pa);opacity:.7;text-decoration:none}
.apprbar{display:flex;gap:8px;align-items:center}.apprbar .mut{font-size:12px}
.apprprev.pb{background:var(--pb)}.apprprev .apv-glass>*{align-self:start}.apprprev .apv-btns{align-items:flex-start}.apprprev .apv-brain{width:72px}#ob .apv-btns u,.apprprev .apv-btns u{display:inline-block!important;width:auto!important;height:auto!important;min-height:0!important;line-height:1.3!important}.obprev{position:sticky;top:0;z-index:2;margin-bottom:12px}.obprev .apprprev{min-height:150px}`;
document.head.append(st);
const BG0={dark:['#0f0f0f','#1a1a1a','#f5f5f7','#9a9aa1','rgba(255,255,255,.12)','#1c1c1e','#e5e5ea'],light:['#f7f7f5','#ffffff','#1c1c1e','#6e6e73','rgba(0,0,0,.1)','#ececf0','#2c2c30']};
const hexOk=h=>/^#[0-9a-f]{6}$/i.test(h||'');
function resolve(d){let th=d.theme==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):d.theme;if(th!=='light')th='dark';
  let b=d.bg;if(b&&window.BGS&&BGS[b])b=BGS[b][0];const P=BG0[th].slice();let cb='';
  if(hexOk(b)&&((lum(b)<.4)?'dark':'light')===th){cb=b;P[0]=b;P[1]=th==='dark'?mixHex(b,'#ffffff',.06):mixHex(b,'#ffffff',.55)}
  const fx=d.fx||{};return{th,P,fxbg:hexOk(fx.bg)?fx.bg:(cb||P[5]),fxac:hexOk(fx.ac)?fx.ac:'#8e8e93',acc:hexOk(d.accent)?d.accent:'#8e8e93'}}
window.__prevHTML=()=>`<div class="apprprev" id="apprprev" role="img" aria-label="Aperçu de l’apparence"><div class="apv-side"><i></i><i></i><i></i><i></i></div><div class="apv-main"><div class="apv-glass"><b>Bonjour</b><span>mar 15 décembre</span><div class="apv-brain"></div><div class="apv-btns"><u>Études</u><u>Perso</u></div></div><div class="apv-card"><em></em><span>Matière · Chapitre 3</span><s></s></div></div></div>`;
window.__prevApply=function(d,root){const el=(root||document).querySelector('#apprprev');if(!el)return;const r=resolve(d),P=r.P;
  const set=(k,v)=>el.style.setProperty(k,v);set('--pb',P[0]);set('--pb2',P[1]);set('--pf',P[2]);set('--pf2',P[3]);set('--pl',P[4]);set('--pa',r.acc);try{const h=__hues({accent:r.acc,bg:P[0],dark:r.th==='dark'});set('--p1',h.etu);set('--p2',h.perso);set('--p3',h.pro);set('--pi1',lum(h.etu)>.4?'#111':'#fff');set('--pi2',lum(h.perso)>.4?'#111':'#fff')}catch(e){set('--pi1',lum(r.acc)>.4?'#111':'#fff')}set('--pw',r.fxbg);set('--pwa',r.fxac)};
let D=null;const cur=()=>{const s=S.set||{};return{theme:s.theme||'dark',accent:s.accent||'#8e8e93',bg:s.bg||'',fx:Object.assign({},s.fxu||{}),fxAnim:s.fxAnim!==false}};
const live=()=>D||cur();
window.__apprBar=()=>`<div class="apprbar"><button class="btn pri" id="approk" data-appr="ok" disabled>Appliquer</button><button class="btn" id="apprno" data-appr="no" disabled>Annuler</button><span class="mut" id="apprmsg">Aperçu : rien n’est appliqué avant de valider.</span></div>`;
function refresh(){const card=document.getElementById('apprcard');if(!card)return;const d=live();window.__prevApply(d,card);
  const dirty=!!D;const ok=card.querySelector('#approk'),no=card.querySelector('#apprno'),m=card.querySelector('#apprmsg');if(ok){ok.disabled=!dirty;no.disabled=!dirty;m.textContent=dirty?'Modifications non appliquées.':'Aperçu : rien n’est appliqué avant de valider.'}
  card.querySelectorAll('[data-a=setac]').forEach(b=>b.classList.toggle('on',(d.accent||'').toLowerCase()===b.dataset.v));
  card.querySelectorAll('[data-a=setbg]').forEach(b=>b.classList.toggle('on',(d.bg||'')===b.dataset.v&&!!b.dataset.v));
  const sel=card.querySelector('select[data-k=theme]');if(sel)sel.value=d.theme;
  const fa=card.querySelector('[data-c=fxanim]');if(fa)fa.checked=d.fxAnim!==false;
  const ac=card.querySelector('[data-c=accc]');if(ac&&hexOk(d.accent))ac.value=d.accent;
  const bc=card.querySelector('[data-c=bgc]');if(bc&&hexOk(d.bg))bc.value=d.bg;
  card.querySelectorAll('[data-c=fxcol]').forEach(i=>{const v=(d.fx||{})[i.dataset.k];if(hexOk(v))i.value=v})}
window.__apprRefresh=refresh;
const edit=f=>{if(!D)D=cur();f(D);refresh()};
window.__apprEdit=edit;window.__apprLive=live;
const cap=e=>{const card=e.target.closest&&e.target.closest('#apprcard');if(!card)return;
  const ap=e.target.closest('[data-appr]');
  if(e.type==='click'&&ap){e.stopPropagation();e.preventDefault();
    if(ap.dataset.appr==='no'){D=null;refresh();return}
    if(!D)return;const d=D;D=null;
    mut(()=>{S.set.theme=d.theme;S.set.accent=d.accent;S.set.bg=d.bg;S.set.fxu=Object.assign({},d.fx);S.set.fx=Object.assign({},d.fx);S.set.bgFx=0;S.set.fxAnim=d.fxAnim;S.set.acv2=1},'Apparence modifiée');applyTheme();window.fxApply&&fxApply();render();toast('Apparence appliquée');return}
  if(e.type==='click'){const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
    if(a==='setac'){e.stopPropagation();edit(d=>{d.accent=b.dataset.v})}
    else if(a==='setbg'){e.stopPropagation();edit(d=>{d.bg=b.dataset.v||'';if(d.bg&&BGS[d.bg])d.theme=BGS[d.bg][1]})}
    else if(a==='fxreset'){e.stopPropagation();edit(d=>{d.fx={}})}}
  else{const el=e.target.closest('[data-c]');if(!el)return;const c=el.dataset.c;
    if(c==='set'&&el.dataset.k==='theme'){e.stopPropagation();edit(d=>{d.theme=el.value})}
    else if(c==='accc'){e.stopPropagation();edit(d=>{d.accent=el.value})}
    else if(c==='bgc'){e.stopPropagation();edit(d=>{d.bg=el.value;d.theme=lum(el.value)<.4?'dark':'light'})}
    else if(c==='fxcol'){e.stopPropagation();edit(d=>{d.fx=Object.assign({},d.fx);d.fx[el.dataset.k]=el.value})}
    else if(c==='fxanim'){e.stopPropagation();edit(d=>{d.fxAnim=el.checked})}}};
['click','change','input'].forEach(t=>document.addEventListener(t,cap,true));
const sv=VIEWS.set;VIEWS.set=function(){let h=sv.apply(this,arguments);
  h=h.replace('<div class="card"><h2>Apparence et planning</h2><div class="grid" style="gap:12px">','<div class="card" id="apprcard"><h2>Apparence et planning</h2><div class="apprwrap"><aside class="apprside">'+__prevHTML()+__apprBar()+'</aside><div class="grid" style="gap:12px">');
  setTimeout(refresh,0);return h};
})();


/* ---------- Calendrier : ajouter n'importe quel élément depuis un jour ou un créneau ---------- */
(function(){
const hm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
window.__calAddMenu=function(date,time){
  const when=fmtY?fmtY(date):date;
  const b=(k,ico,t,s)=>`<button class="btn" style="justify-content:flex-start;text-align:left;width:100%;margin:3px 0" data-a="cadd" data-k="${k}" data-date="${date}" data-time="${time||''}"><b>${t}</b><span class="mut" style="margin-left:8px;font-size:12px">${s}</span></button>`;
  const d=dlg(`<h2 style="margin-top:0">Ajouter le ${esc(when)}${time?' à '+time:''}</h2><div>${b('task','','Tâche','à faire ce jour')}${b('ev','','Événement ou rendez-vous','avec heure de début et de fin')}${b('ses','','Séance de révision','liée à un chapitre')}${b('ch','','Chapitre','nouveau chapitre dans une matière')}${b('dl','','Échéance','devoir, examen, rendu')}${b('goal','','Objectif','lié à tes matières et chapitres')}${b('rout','','Routine','répétée chaque semaine')}</div><div class="row" style="margin-top:10px"><button class="btn" onclick="this.closest('dialog').close()">Annuler</button></div>`);
  return d};
ACT.caladd=function(el){if(el.dataset.k){ACT.cadd(el);return}__calAddMenu(el.dataset.date||TODAY(),el.dataset.time||'')};
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('summary .dplus'))e.preventDefault()},true);
ACT.cadd=function(el){const k=el.dataset.k,date=el.dataset.date,time=el.dataset.time||'';
  document.querySelectorAll('dialog[open]').forEach(x=>{try{x.closeNow()}catch(e){}});
  const o={date,start:time,time:time};
  if(k==='task')openModal('task',Object.assign({o:Object.assign({date,time},el.dataset.cat?{cat:el.dataset.cat}:{})}));
  else if(k==='ev')openModal('ev',{o:{date,start:time,end:time?hm(Math.min(1439,(+time.slice(0,2))*60+(+time.slice(3))+60)):''}});
  else if(k==='ses')openModal('ses',{o:{cid:'',date,start:time}});
  else if(k==='ch')(window.__ncOpen?__ncOpen({date:date||''}):openModal('ch',{}));
  else if(k==='dl')openModal('dl',{o:{date,goal:''}});
  else if(k==='goal')openModal('goal',{});
  else if(k==='rout')openModal('rout',{o:{}})};
document.addEventListener('click',e=>{
  if(e.target.closest('[data-a],button,a,input,select,textarea'))return;
  const col=e.target.closest('.daycol[data-slot]');
  if(col&&(e.target===col||e.target.classList.contains('hl'))){const hp=window.__calHP||36,H0=S.set.startHour,r=col.getBoundingClientRect(),m=Math.max(0,Math.floor(((e.clientY-r.top)/hp*60)/30)*30)+H0*60;if(m<1440)__calAddMenu(col.dataset.slot,hm(m));return}
  const g=e.target.closest('#slotgrid');
  if(g&&e.target===g){const H0=+g.dataset.h0,r=g.getBoundingClientRect(),m=Math.max(0,Math.floor(((e.clientY-r.top)/HP*60)/30)*30)+H0*60;const c=(tab.cal||{}).date||TODAY();if(m<1440)__calAddMenu(c,hm(m))}});
})();


/* ---------- Nouvel objectif : choisir ce qu'on lie avant de créer ---------- */
(function(){
const q=s=>document.querySelector('#modal '+s);
window.__gp={
  upd(){const n=document.querySelectorAll('#modal input[data-lk]:checked').length,e=q('#gpsum');if(e)e.textContent=n?n+' élément(s) lié(s) à cet objectif':'Aucun lien pour l’instant : tu pourras en ajouter plus tard.'},
  subj(k,on){document.querySelectorAll('#modal input[data-lk^="ch:"][data-sk="'+k+'"]').forEach(i=>{if(!i.closest('.gpi').hidden)i.checked=on});this.upd()},
  grp(k,on){document.querySelectorAll('#modal input[data-lk][data-gk="'+k+'"]').forEach(i=>{if(!i.closest('.gpi').hidden)i.checked=on});this.upd()},
  filt(v){v=v.trim().toLowerCase();document.querySelectorAll('#modal .gpi').forEach(x=>{x.hidden=!!v&&!x.textContent.toLowerCase().includes(v)})},
  collect(){return[...document.querySelectorAll('#modal input[data-lk]:checked')].map(i=>i.dataset.lk)}};
window.goalPicker=function(){
  const bySub={};for(const id of allIds()){const k=chSubjKey(id);(bySub[k]??=[]).push(id)}
  const sub=Object.keys(bySub);
  const item=(lk,gk,label,sk)=>`<label class="gpi sw" style="display:flex;gap:8px;align-items:flex-start;padding:3px 0"><input type="checkbox" data-lk="${esc(lk)}" data-gk="${esc(gk)}" ${sk?`data-sk="${esc(sk)}"`:''} onchange="__gp.upd()"> <span>${label}</span></label>`;
  const head=(title,k,extra='')=>`<div class="row" style="gap:8px;margin-top:10px;align-items:center"><b>${title}</b>${extra}<span class="grow"></span><button type="button" class="btn sm" onclick="__gp.grp('${k}',true)">Tout cocher</button><button type="button" class="btn sm" onclick="__gp.grp('${k}',false)">Tout décocher</button></div>`;
  const tasks=S.tasks.filter(x=>x.status!=='done'&&!(x.rec&&x.rec.f)),dls=(S.deadlines||[]).filter(x=>!x.done);
  return `<div class="q" style="margin-top:14px"><b>Ce que tu relies à cet objectif</b><p class="mut" style="margin:4px 0 8px">Coche ce qui compte pour cet objectif : une matière entière, des chapitres (leurs fichiers suivent), des tâches, des projets, des échéances, des routines. Pour créer une matière, un chapitre, une tâche ou une routine, ouvre l’objectif puis « Choisir ce qui est relié ».</p>
  <input type="search" placeholder="Chercher une matière, un chapitre, une tâche…" oninput="__gp.filt(this.value)" style="width:100%;padding:9px;box-sizing:border-box">
  <div style="max-height:46vh;overflow:auto;margin-top:6px;padding-right:4px">
  ${sub.length?head('Matières entières','subj'):''}${sub.map(k=>`<label class="gpi sw" style="display:flex;gap:8px;padding:3px 0"><input type="checkbox" onchange="__gp.subj('${esc(k)}',this.checked)"> <span><b>${esc(SUBJ[k]||k)}</b> <span class="mut">(${bySub[k].length} chapitres)</span></span></label>`).join('')}
  ${sub.map(k=>`${head('Chapitres · '+esc(SUBJ[k]||k),'ch'+esc(k))}${bySub[k].map(id=>item('ch:'+id,'ch'+k,esc(chCode(id)+' '+chTitle(id)),k)).join('')}`).join('')}
  ${tasks.length?head('Tâches et projets','t'):''}${tasks.map(x=>item('t:'+x.id,'t',esc(x.t||'Sans titre')+(x.date?` <span class="mut">${esc(x.date)}</span>`:''))).join('')}
  ${dls.length?head('Échéances','d'):''}${dls.map(x=>item('d:'+x.id,'d',esc(x.t||'Échéance')+(x.date?` <span class="mut">${esc(x.date)}</span>`:''))).join('')}
  ${(S.routines||[]).length?head('Routines','r'):''}${(S.routines||[]).map(x=>item('r:'+x.id,'r',esc(x.name||'Routine')+(x.time?` <span class="mut">${esc(x.time)}</span>`:''))).join('')}
  </div><div class="mut" id="gpsum" style="margin-top:8px" role="status">Aucun lien pour l’instant : tu pourras en ajouter plus tard.</div></div>`};
const sg=ACT.savegoal;
ACT.savegoal=function(el){const isNew=!el.dataset.id,links=isNew?__gp.collect():[],n0=S.goals.length;
  sg.apply(this,arguments);
  if(!isNew||!links.length||S.goals.length===n0)return;
  const g=S.goals[S.goals.length-1];
  mut(()=>{for(const l of links){const k=l.slice(0,l.indexOf(':')),id=l.slice(l.indexOf(':')+1);
    if(k==='ch'){const c=cst(id),a=goalsOf(id).slice();if(!a.includes(g.id))a.push(g.id);if(CHS[id]&&CHS[id].custom&&!(S.cs[id]&&S.cs[id].g))CHS[id].goals=a;c.g=a}
    else if(k==='t'){const x=S.tasks.find(y=>y.id===id);if(x)x.goal=g.id}
    else if(k==='d'){const x=S.deadlines.find(y=>y.id===id);if(x)x.goal=g.id}
    else if(k==='r'){const x=S.routines.find(y=>y.id===id);if(x)x.goal=g.id}}},'Objectif relié à '+links.length+' élément(s)');
  toast('Objectif créé, '+links.length+' élément(s) relié(s)')};
})();


/* ---------- Espaces personnalisés (Sport, Musique, Association…) ---------- */
(function(){
const MAX=5,PAL=['#e5484d','#e5a53d','#c2d63d','#3fcf8e','#2bb8c4','#4f9dff','#8e5bd8','#d6578f','#a1a1a8'];
const BASE=[['etu','Études'],['perso','Perso'],['pro','Pro']];
const spaces=()=>((S.set&&S.set.spaces)||[]);
window.spaceOf=k=>spaces().find(x=>x.id===k);

/* teintes de l'accent pour les espaces */
window.__hues=function(o2){o2=o2||{};
  const cs=getComputedStyle(document.documentElement);
  const dk=o2.dark!==undefined?o2.dark:(()=>{const t=document.documentElement.getAttribute('data-theme');return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches})();
  const parse=v=>{v=(v||'').trim();if(/^#[0-9a-f]{6}$/i.test(v))return v;const m=v.match(/rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/);return m?'#'+[m[1],m[2],m[3]].map(x=>(+x).toString(16).padStart(2,'0')).join(''):null};
  const bg=o2.bg||parse(cs.getPropertyValue('--bg'))||(dk?'#0f0f0f':'#f7f7f5');
  const acc=o2.accent&&/^#[0-9a-f]{6}$/i.test(o2.accent)?o2.accent:(S.set&&/^#[0-9a-f]{6}$/i.test(S.set.accent||''))?S.set.accent:'#8e8e93';
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
  const toHsl=h=>{const[r,g,b]=rgb(h),mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let H=0,Sx=0;if(mx!==mn){const d=mx-mn;Sx=l>.5?d/(2-mx-mn):d/(mx+mn);H=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;H*=60}return[H,Sx,l]};
  const fromHsl=(H,Sx,l)=>{H=((H%360)+360)%360;const c=(1-Math.abs(2*l-1))*Sx,x=c*(1-Math.abs((H/60)%2-1)),m=l-c/2;const[r,g,b]=H<60?[c,x,0]:H<120?[x,c,0]:H<180?[0,c,x]:H<240?[0,x,c]:H<300?[x,0,c]:[c,0,x];return'#'+[r,g,b].map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('')};
  const L=window.__lum||lum,ct=(a,b)=>{const x=L(a),y=L(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  let[h0,s0]=toHsl(acc);const neu=(()=>{const q=rgb(acc);return Math.max(...q)-Math.min(...q)<.1})();const s=neu?0:dk?Math.min(.68,Math.max(.42,s0*.85)):Math.min(.85,Math.max(.5,s0));
  const off=[0,34,-34,68,-68,102,-102,136],lt=neu?(dk?[.94,.66,.46,.8,.56,.88,.4,.72]:[.16,.4,.58,.28,.5,.2,.66,.34]):dk?[.66,.5,.76,.42,.6,.72,.46,.56]:[.44,.6,.33,.52,.66,.39,.56,.28];
  const ids=['etu','perso','pro'].concat(((S.set&&S.set.spaces)||[]).map(x=>x.id)),o={};
  ids.forEach((id,i)=>{let l=lt[i%8],c=fromHsl(h0+off[i%8],s,l),n=0;while(ct(c,bg)<3&&n++<30){l+=dk?.015:-.015;c=fromHsl(h0+off[i%8],s,Math.max(.12,Math.min(.9,l)))}o[id]=c});
  return o};
window.spaceColors=()=>{const o={},h=__hues();for(const s of spaces())o[s.id]=h[s.id]||s.color;return o};
window.syncSpaces=function(){
  if(typeof S==='undefined'||!S||!S.set)return;
  ZONES.length=3;NAVG.length=3;
  const HU=__hues();for(const s of spaces())if(HU[s.id])s.color=HU[s.id];
  for(const s of spaces()){
    if(!S.set.cats.some(c=>c[0]===s.name))S.set.cats.push([s.name,s.color]);else{const c=S.set.cats.find(c=>c[0]===s.name);if(c[1]!==s.color)c[1]=s.color}
    VIEWS[s.id]=()=>vSpace(s.id);
    if(s.on===false)continue;
    ZONES.push([s.id,s.name]);
    const items=[[s.id,'Vue d’ensemble']];if((s.sections||[]).includes('rout'))items.push(['rout','Routines et habitudes']);if((s.sections||[]).includes('goals'))items.push(['goals','Objectifs']);
    NAVG.push([s.id,s.name,'leaf',items])}};
const _r=render;render=function(){try{syncSpaces()}catch(e){console.error(e)}return _r.apply(this,arguments)};
const esc2=esc;
const st=document.createElement('style');st.textContent=`.spw .sw8{display:flex;gap:8px;flex-wrap:wrap}.spw .sw8 label{cursor:pointer}.spw .sw8 input{position:absolute;opacity:0}.spw .sw8 i{display:block;width:30px;height:30px;border-radius:50%;border:2px solid transparent}.spw .sw8 input:checked+i{border-color:var(--fg);box-shadow:0 0 0 2px var(--bg)}.spw .sw8 input:focus-visible+i{outline:2px solid var(--fg)}.spw fieldset{border:0;padding:0;margin:14px 0 0}.spw legend{font-weight:600;margin-bottom:4px}.spw .chk{display:flex;gap:8px;align-items:center;padding:3px 0}`;
document.head.append(st);
const DAYS=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
function form(sp){const n=!sp,s=Object.assign({name:'',color:PAL[5],desc:'',sections:['tasks','res'],freq:'weekly',days:[1,3],time:'',tasks:'',goal:'',remind:false},sp||{});
  const sec=[['tasks','Tâches'],['res','Ressources (fichiers, liens)'],['rout','Routines et habitudes'],['goals','Objectifs'],['stats','Suivi : séances réalisées']];
  return `<div class="spw"><h2 style="margin-top:0">${n?'Nouvel espace':'Modifier l’espace'}</h2>
  <p class="mut" style="margin-top:0">Quelques questions pour créer un espace qui te ressemble. Rien n’est obligatoire sauf le nom.</p>
  <label class="f" style="display:flex;flex-direction:column;gap:4px">Nom de l’espace<input id="sp_name" maxlength="24" placeholder="Ex. Sport, Musique, Association" value="${esc(s.name)}"></label>
  <div class="sm mut" style="margin:8px 0">La couleur de l’espace suit ta couleur d’accent (Paramètres, Apparence).</div>
  <label class="f" style="display:flex;flex-direction:column;gap:4px;margin-top:14px">À quoi sert cet espace ?<textarea id="sp_desc" rows="2" placeholder="Ex. suivre mes entraînements et mes compétitions">${esc(s.desc)}</textarea></label>
  <fieldset><legend>Quelles rubriques veux-tu ?</legend>${sec.map(([k,l])=>`<label class="spchk"><input type="checkbox" name="sp_sec" value="${k}" ${(s.sections||[]).includes(k)?'checked':''}> ${l}</label>`).join('')}</fieldset>
  <fieldset><legend>À quelle fréquence ?</legend><select id="sp_freq" style="padding:9px">${[['daily','Tous les jours'],['weekly','Quelques fois par semaine'],['once','Une fois par semaine'],['rare','Occasionnellement']].map(([v,l])=>`<option value="${v}" ${s.freq===v?'selected':''}>${l}</option>`).join('')}</select>
  <div class="row" style="gap:10px;flex-wrap:wrap;margin-top:8px">${DAYS.map((d,i)=>`<label class="spchk"><input type="checkbox" name="sp_day" value="${(i+1)%7}" ${(s.days||[]).includes((i+1)%7)?'checked':''}> ${d}</label>`).join('')}</div>
  <label class="f" style="display:flex;flex-direction:column;gap:4px;margin-top:8px">Heure habituelle<input id="sp_time" type="time" value="${esc(s.time||'')}" style="width:140px"></label>
  <label class="spchk" style="margin-top:6px"><input type="checkbox" id="sp_remind" ${s.remind?'checked':''}> Créer une routine avec ces jours et cette heure (visible dans le calendrier)</label></fieldset>
  ${n?`<label class="f" style="display:flex;flex-direction:column;gap:4px;margin-top:14px">Tâches types (une par ligne)<textarea id="sp_tasks" rows="3" placeholder="Ex.&#10;Préparer le sac&#10;Réserver le terrain"></textarea></label>
  <label class="f" style="display:flex;flex-direction:column;gap:4px;margin-top:14px">Objectif principal (facultatif)<input id="sp_goal" placeholder="Ex. courir 10 km en novembre"></label>`:''}
  <div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap"><button class="btn pri" data-a="spsave" data-id="${esc((sp||{}).id||'')}">${n?'Créer l’espace':'Enregistrer'}</button><button class="btn" onclick="this.closest('dialog').close()">Annuler</button>
  ${n?'':`<button class="btn" data-a="spon" data-id="${esc(sp.id)}">${sp.on===false?'Réactiver':'Désactiver'}</button><button class="btn bad" data-a="spdel" data-id="${esc(sp.id)}" style="margin-left:auto">Supprimer</button>`}</div></div>`}
const closeD=()=>document.querySelectorAll('dialog[open]').forEach(x=>{try{x.close()}catch(e){}});
ACT.newspace=function(){if(spaces().length>=MAX){toast('Limite atteinte : '+MAX+' espaces personnalisés au maximum');return}dlg(form())};
ACT.spedit=function(el){const sp=spaceOf(el.dataset.id);if(sp)dlg(form(sp))};
const q=s=>document.querySelector('dialog[open] '+s),qa=s=>[...document.querySelectorAll('dialog[open] '+s)];
ACT.spsave=function(el){const name=(q('#sp_name').value||'').trim();if(!name){toast('Donne un nom à l’espace');return}
  const id=el.dataset.id,taken=['Études','Perso','Pro','Professionnel','Projets',...S.set.cats.map(c=>c[0]).filter(c=>!spaces().some(s=>s.name===c))].some(x=>x.toLowerCase()===name.toLowerCase());
  const dup=spaces().some(s=>s.id!==id&&s.name.toLowerCase()===name.toLowerCase());
  if(dup||(!id&&taken)){toast('Ce nom est déjà utilisé');return}
  const col=(q('[name=sp_col]:checked')||{}).value||PAL[5],sections=qa('[name=sp_sec]:checked').map(i=>i.value),days=qa('[name=sp_day]:checked').map(i=>+i.value),time=q('#sp_time').value,freq=q('#sp_freq').value,remind=q('#sp_remind').checked,desc=q('#sp_desc').value.trim();
  const tasks=id?'':(q('#sp_tasks').value||'').split('\n').map(x=>x.trim()).filter(Boolean).slice(0,20),goal=id?'':(q('#sp_goal').value||'').trim();
  closeD();
  mut(()=>{S.set.spaces=S.set.spaces||[];let s=S.set.spaces.find(x=>x.id===id);
    const oldName=s&&s.name;
    if(!s){s={id:'sp'+uid().slice(0,6),on:true};S.set.spaces.push(s)}
    Object.assign(s,{name,color:col,desc,sections,freq,days,time,remind});
    if(oldName&&oldName!==name){for(const x of S.tasks)if(x.cat===oldName)x.cat=name;for(const x of S.events)if(x.cat===oldName)x.cat=name;S.set.cats=S.set.cats.filter(c=>c[0]!==oldName)}
    if(!id){
      for(const t of tasks)S.tasks.push(newTask({t,cat:name}));
      if(goal){S.goals.push({id:'g'+uid(),name:goal,desc:'Objectif de l’espace '+name,docs:[],resources:'',admin:'',notes:'',prio:2})}
      if(remind&&sections.includes('rout')&&(time||days.length)){S.routines.push({id:uid(),log:{},name:name,time:time,freq:freq==='daily'?'daily':'weekly',start:TODAY(),days:freq==='daily'?[0,1,2,3,4,5,6]:days,steps:[]})}
      else if(remind&&(time||days.length)){S.routines.push({id:uid(),log:{},name:name,time:time,freq:freq==='daily'?'daily':'weekly',start:TODAY(),days:freq==='daily'?[0,1,2,3,4,5,6]:days,steps:[]})}
      S.set.zones=(S.set.zones||['Études','Perso','Pro']).concat([name]);
    }},id?'Espace modifié':'Espace créé : '+name);
  syncSpaces();render();if(!id)toast('Espace « '+name+' » créé')};
ACT.spon=function(el){closeD();mut(()=>{const s=spaceOf(el.dataset.id);if(s)s.on=s.on===false},'Espace activé ou désactivé');syncSpaces();if(spaceOf(el.dataset.id)&&spaceOf(el.dataset.id).on===false&&view===el.dataset.id)view='dash';render()};
ACT.spdel=function(el){const s=spaceOf(el.dataset.id);if(!s)return;
  const d=dlg(`<h2 style="margin-top:0">Supprimer « ${esc(s.name)} » ?</h2><p>L’espace disparaît du menu, du tableau de bord et du calendrier. Ses tâches et événements sont conservés, rangés dans la catégorie « Perso ». Tu peux annuler juste après avec « Annuler » (ou Annuler dans le menu).</p><div class="row" style="gap:8px"><button class="btn bad" id="spdelok">Supprimer l’espace</button><button class="btn" onclick="this.closest('dialog').close()">Garder</button></div>`);
  d.querySelector('#spdelok').onclick=()=>{closeD();mut(()=>{S.set.spaces=S.set.spaces.filter(x=>x.id!==s.id);for(const x of S.tasks)if(x.cat===s.name)x.cat='Perso';for(const x of S.events)if(x.cat===s.name)x.cat='Perso';S.set.cats=S.set.cats.filter(c=>c[0]!==s.name);S.set.zones=(S.set.zones||[]).filter(z=>z!==s.name)},'Espace supprimé : '+s.name);if(view===s.id)view='dash';syncSpaces();render();toast('Espace supprimé','undo')}};

const actCount=()=>BASE.filter(b=>zoneOn(b[0])).length+(S.set.spaces||[]).filter(s=>s.on!==false).length;
const lastOne=()=>{dlg('<h2 style="margin-top:0">Garde au moins un espace</h2><p>Crée d’abord un autre espace, puis retire celui-ci.</p><p><button class="btn pri" data-a="newspace">Créer un espace</button></p>')};
const CATOF={etu:'Études',perso:'Vie personnelle',pro:'Professionnel'};
const OWN={etu:['etu','study','js','anki'],perso:['perso'],pro:['pro','stage']};
ACT.zoneoff=function(el){const id=el.dataset.id,b=BASE.find(x=>x[0]===id);if(!b||!zoneOn(id))return;if(actCount()<=1){lastOne();return}
  const nt=S.tasks.filter(t=>t.cat===CATOF[id]).length,ne=S.events.filter(t=>t.cat===CATOF[id]).length;
  const d=dlg(`<h2 style="margin-top:0">Retirer « ${b[1]} » ?</h2><p>L’espace disparaît du menu, du tableau de bord, du cerveau et de la visite guidée. Tes données ne sont pas supprimées (${nt} tâche(s), ${ne} événement(s) restent dans le calendrier) : tu peux le réactiver ici quand tu veux. Les objectifs, projets et statistiques restent accessibles.</p><div class="row" style="gap:8px"><button class="btn bad" id="zoffok">Retirer</button></div>`);
  d.querySelector('#zoffok').onclick=()=>{closeD();mut(()=>{S.set.zones=(S.set.zones||['Études','Perso','Pro']).filter(z=>z!==b[1])},'Espace retiré : '+b[1]);if(OWN[id].includes(view))view='dash';render();toast('« '+b[1]+' » retiré. Tu peux annuler dans le menu Annuler.')}};
ACT.zoneon=function(el){const b=BASE.find(x=>x[0]===el.dataset.id);if(!b)return;mut(()=>{const z=new Set(S.set.zones||['Études','Perso','Pro']);z.add(b[1]);const cust=(S.set.spaces||[]).map(s=>s.name);S.set.zones=['Études','Perso','Pro'].filter(x=>z.has(x)).concat([...z].filter(x=>!['Études','Perso','Pro'].includes(x)))},'Espace réactivé : '+b[1]);render();toast('« '+b[1]+' » réactivé')};
{const so=ACT.spon,sd=ACT.spdel;ACT.spon=function(el){const s=spaceOf(el.dataset.id);if(s&&s.on!==false&&actCount()<=1){lastOne();return}so(el)};ACT.spdel=function(el){const s=spaceOf(el.dataset.id);if(s&&s.on!==false&&actCount()<=1){lastOne();return}sd(el)}}
/* carte dans Paramètres */
const sv0=VIEWS.set;VIEWS.set=function(){let h=sv0.apply(this,arguments);const l=spaces();
  const card=`<div class="card lk-card"><h2>Mes espaces</h2><div class="sm mut">Garde seulement les espaces qui te servent : Études, Perso et Pro peuvent être retirés puis réactivés avec leurs données. Au moins un espace reste actif. Tu peux ajouter tes propres espaces (Sport, Musique, Association…), jusqu’à ${MAX}.</div>${BASE.map(b=>{const on=zoneOn(b[0]);return`<div class="row" style="margin-top:8px;gap:8px;align-items:center"><span class="dot" style="background:${zoneColors()[b[0]]}"></span><b>${b[1]}</b>${on?'':'<span class="mut">retiré</span>'}<span class="grow"></span><button class="btn sm" data-a="${on?'zoneoff':'zoneon'}" data-id="${b[0]}">${on?'Retirer':'Réactiver'}</button></div>`}).join('')}${l.map(s=>`<div class="row" style="margin-top:8px;gap:8px;align-items:center"><span class="dot" style="background:${s.color}"></span><b>${esc(s.name)}</b>${s.on===false?'<span class="mut">désactivé</span>':''}<span class="grow"></span><button class="btn sm" data-a="spedit" data-id="${esc(s.id)}">Modifier</button></div>`).join('')}<div class="row" style="margin-top:10px"><button class="btn" data-a="newspace" ${l.length>=MAX?'disabled':''}>+ Ajouter un espace</button></div></div>`;
  return h.replace('<div class="card lk-card"><h2>Objectifs et concours</h2>',card+'<div class="card lk-card"><h2>Objectifs et concours</h2>')};
syncSpaces();
})();


/* ---------- Cerveau 3D en points (tableau de bord et page Études) ---------- */
(function(){
let host=null,park=null,inst=null,state=0,mode='',busy=false;
const NAME2V={'Études':'etu','Perso':'perso','Pro':'pro'};
const dark=()=>{const t=document.documentElement.getAttribute('data-theme');return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
zoneColors=function(){const h=__hues();return Object.assign({etu:h.etu,perso:h.perso,pro:h.pro},window.spaceColors?spaceColors():{})};
function regionsFor(m){
  if(m==='subj'){const l=SUBJ_ORDER.filter(k=>SUBJ[k]);return l.length>=2?l.map(k=>({name:SUBJ[k],color:colOf(k),k})):null}
  const zc=zoneColors();const l=[['Études',zc.etu,'etu'],['Perso',zc.perso,'perso'],['Pro',zc.pro,'pro']].filter(x=>zoneOn(x[2])).map(x=>({name:x[0],color:x[1]}));
  (S.set.spaces||[]).filter(s=>s.on!==false).forEach(s=>l.push({name:s.name,color:s.color,id:s.id}));return (l.length>3||(l.length>1&&(S.set.spaces||[]).some(s=>s.on!==false)))?l:null}
function baseCols(zc){if(mode==='subj'){const l=SUBJ_ORDER.filter(k=>SUBJ[k]);if(l.length>=2)return{hypophyse:colOf(l[0])};const c=l.length?colOf(l[0]):zc.etu;return{etudes:c,perso:c,pro:c,hypophyse:c,centre:c}}return{etudes:zc.etu,perso:zc.perso,pro:zc.pro,hypophyse:zc.etu,centre:zc.etu}}
function onZone(n){if(!n)return;
  if(mode==='subj'){const k=SUBJ_ORDER.find(k=>SUBJ[k]===n);if(k)ACT.brsub({dataset:{k}});return}
  let v=NAME2V[n];if(!v){const s=(S.set.spaces||[]).find(x=>x.name===n);if(s&&s.on!==false)v=s.id}
  if(!v||!zoneOn(v))return;view=v;modal=null;render();const m=document.querySelector('.main');if(m)m.scrollTop=0}
function load(){return new Promise((ok,ko)=>{if(window.BrainViz&&window.THREE)return ok();let n=0;const w=setInterval(()=>{if(window.BrainViz&&window.THREE){clearInterval(w);ok()}else if(++n>100){clearInterval(w);ko()}},50)})}
function chips(slot){const old=slot.parentNode.querySelector('.brainchips');if(old)old.remove();
  if(slot.dataset.mode!=='subj')return;const l=SUBJ_ORDER.filter(k=>SUBJ[k]);if(!l.length)return;
  const d=document.createElement('div');d.className='brainchips row';d.style.cssText='gap:8px;flex-wrap:wrap;margin-top:8px';
  d.innerHTML=l.map(k=>`<button class="btn sm" data-a="brsub" data-k="${esc(k)}"><span class="dot" style="background:${colOf?colOf(k):'#888'}"></span>${esc(SUBJ[k])}</button>`).join('');
  slot.after(d)}
ACT.brsub=function(el){exSub=el.dataset.k;exCh='';view='res';modal=null;render()};
window.__brainInst=()=>inst;
window.Brain={
  place(){
    const slot=document.getElementById('brainslot');
    if(!park){park=document.createElement('div');park.style.display='none';document.body.append(park)}
    if(!host){host=document.createElement('div');host.style.cssText='position:absolute;inset:0'}
    if(!slot){if(host.parentNode!==park)park.append(host);return}
    mode=slot.dataset.mode;slot.append(host);slot.setAttribute('role','img');slot.setAttribute('aria-label','Cerveau 3D : '+(mode==='zones'?'touche un espace (Études, Perso, Pro) pour l’ouvrir':'cerveau décoratif ; choisis une matière dans la liste'));
    chips(slot);
    if(inst){try{inst.setTheme(dark()?'dark':'light');const rg=regionsFor(mode);const zc=zoneColors();inst.setColors(baseCols(zc));inst.setRegions(rg);inst.setFocus(mode==='subj'&&!rg?'Études':null)}catch(e){}return}
    if(busy||state===3)return;busy=true;
    host.innerHTML='<div class="mut" style="display:grid;place-items:center;height:100%">Chargement du cerveau…</div>';
    load().then(()=>{host.innerHTML='';return BrainViz.mountBrain(host,{dataUrl:'lib/points.bin',theme:dark()?'dark':'light',fit:true,autoRotate:true,highlightOnClick:false,onZone,regions:regionsFor(mode),colors:baseCols(zoneColors())})})
     .then(b=>{inst=b;busy=false;state=2;try{b.setFocus(mode==='subj'&&!regionsFor(mode)?'Études':null)}catch(e){}})
     .catch(()=>{busy=false;state=3;host.innerHTML='<div class="mut" style="display:grid;place-items:center;height:100%">Le cerveau 3D n’a pas pu se charger. Utilise les boutons.</div>'})},
  refresh(){if(inst){try{inst.setTheme(dark()?'dark':'light');const zc=zoneColors();inst.setColors(baseCols(zc));if(mode)inst.setRegions(regionsFor(mode))}catch(e){}}}};
const _at2=applyTheme;applyTheme=function(){_at2.apply(this,arguments);try{Brain.refresh()}catch(e){}};
})();


(function(){const _n=window.navHTML;if(!_n)return;ICON.star='<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>';
  window.navHTML=function(){let h=_n();h=h.replace(/(data-v="avis"[^>]*>)<svg[\s\S]*?<\/svg>/,'$1'+ic('star'));h=h.replace(/(<button class="nav[^"]*" data-a="go" data-v="rout"[^>]*>)<svg[\s\S]*?<\/svg>/g,'$1'+ic('loop'));const m=h.match(/<button class="nav [^"]*" data-a="go" data-v="(ai|avis|set)"/);const btn='<button class="nav addsp" data-a="newspace" title="Ajouter un espace">'+ic('plus')+'<span>Ajouter un espace</span></button>';const nb=(v,l,ico)=>'<button class="nav '+(view===v?'on':'')+'" data-a="go" data-v="'+v+'" title="'+l+'">'+ic(ico||'dot')+'<span>'+l+'</span></button>';let ex='';
 if(!zoneOn('etu'))ex+=nb('tasks','Projets','list')+nb('goals',window.goalsLabel?goalsLabel():'Objectifs','flag')+nb('stats','Suivi et statistiques','chart');
 return m?h.replace(m[0],ex+btn+m[0]):h+ex+btn}})();

(function(){const oc=HTMLDialogElement.prototype.close,os=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.closeNow=function(v){this.__g=(this.__g||0)+1;this.__cl=0;this.classList.remove('closing');if(this.open)oc.call(this,v)};HTMLDialogElement.prototype.showModal=function(){this.__g=(this.__g||0)+1;this.__cl=0;this.classList.remove('closing');if(this.open)return;return os.call(this)};HTMLDialogElement.prototype.close=function(v){const d=this;if(!d.open||d.__cl)return;if(matchMedia('(prefers-reduced-motion:reduce)').matches)return oc.call(d,v);d.__cl=1;const gen=d.__g=(d.__g||0)+1;d.classList.add('closing');setTimeout(()=>{if(d.__g!==gen)return;d.__cl=0;d.classList.remove('closing');oc.call(d,v)},190)};document.addEventListener('cancel',e=>{if(e.target&&e.target.tagName==='DIALOG'){e.preventDefault();e.target.close()}},true)})();

/* ---------- Export calendrier (.ics) avec rappels ---------- */
(function(){
const cfg=()=>Object.assign({al:[10,1440],days:90,hide:[]},(S.set&&S.set.ics)||{});
const p2=n=>String(n).padStart(2,'0');
const ymd=d=>d.replace(/-/g,'');
const esc2=s=>String(s==null?'':s).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\;');
const fold=l=>{let o='';while(l.length>74){o+=l.slice(0,74)+'\r\n ';l=l.slice(74)}return o+l};
const fmt=(m)=>p2(Math.floor(m/60)%24)+p2(m%60)+'00';
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.getFullYear()+'-'+p2(x.getMonth()+1)+'-'+p2(x.getDate())};
const KIND={ch:'Chapitre',ses:'Séance',ev:'Événement',task:'Tâche',dl:'Échéance',fc:'Flashcards',rt:'Routine'};
window.__icsBuild=function(){
  const c=cfg(),out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Neuronly//Export//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Neuronly'];
  const t0=TODAY(),now=new Date(),stamp=now.getUTCFullYear()+p2(now.getUTCMonth()+1)+p2(now.getUTCDate())+'T'+p2(now.getUTCHours())+p2(now.getUTCMinutes())+p2(now.getUTCSeconds())+'Z';
  let n=0;
  for(let i=0;i<c.days;i++){const d=addDays(t0,i);let L=[];try{L=dayItems(d)||[]}catch(e){}
    for(const it of L){if(it.done||c.hide.includes(it.k))continue;
      const ev=['BEGIN:VEVENT','UID:'+it.k+'-'+it.id+'-'+d+'@planner','DTSTAMP:'+stamp,'SUMMARY:'+esc2((KIND[it.k]?KIND[it.k]+' · ':'')+it.t)];
      if(it.st!=null){const en=it.en!=null?it.en:it.st+60;ev.push('DTSTART:'+ymd(d)+'T'+fmt(it.st),'DTEND:'+ymd(d)+'T'+fmt(Math.min(en,1439)))}
      else ev.push('DTSTART;VALUE=DATE:'+ymd(d),'DTEND;VALUE=DATE:'+ymd(addDays(d,1)));
      if(it.sub)ev.push('DESCRIPTION:'+esc2(it.sub));
      for(const m of c.al){ev.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc2(it.t),'TRIGGER:'+(it.st!=null?'-PT'+m+'M':'-PT'+m+'M'),'END:VALARM')}
      ev.push('END:VEVENT');out.push(...ev);n++}}
  try{const sc=window.__sleepCfg&&__sleepCfg();if(sc&&sc.on&&sc.rem!==false&&c.hide.indexOf('sleep')<0){for(let i=0;i<c.days;i++){const d=addDays(t0,i),b=sc.bed.split(':').map(Number),bm=b[0]*60+b[1],st=bm<720?bm+1440:bm;
     const dd=st>=1440?addDays(d,1):d,mm=st%1440;out.push('BEGIN:VEVENT','UID:sleep-'+d+'@planner','DTSTAMP:'+stamp,'SUMMARY:'+esc2('Coucher'),'DTSTART:'+ymd(dd)+'T'+fmt(mm),'DTEND:'+ymd(dd)+'T'+fmt(Math.min(mm+15,1439)),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc2('Bientôt l’heure de te coucher'),'TRIGGER:-PT30M','END:VALARM','END:VEVENT');n++}}}catch(e){}
  out.push('END:VCALENDAR');window.__icsCount=n;return out.map(fold).join('\r\n')+'\r\n'};
ACT.icsexp=function(){const txt=__icsBuild(),n=window.__icsCount;if(!n){toast('Rien à exporter sur la période choisie');return}
  const b=new Blob([txt],{type:'text/calendar;charset=utf-8'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='neuronly.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);toast(n+' éléments exportés')};
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset)return;
  if(el.dataset.c==='icsal'){const c=cfg(),m=+el.dataset.m;mut(()=>{const a=new Set(c.al);el.checked?a.add(m):a.delete(m);S.set.ics=Object.assign({},c,{al:[...a].sort((x,y)=>x-y)})},'Rappels du calendrier')}
  else if(el.dataset.c==='icsdays'){const c=cfg();mut(()=>{S.set.ics=Object.assign({},c,{days:+el.value})},'Période du calendrier')}
  else if(el.dataset.c==='icsk'){const c=cfg();mut(()=>{const h=new Set(c.hide);el.checked?h.delete(el.dataset.k):h.add(el.dataset.k);S.set.ics=Object.assign({},c,{hide:[...h]})},'Types exportés')}});
const sv=VIEWS.set;VIEWS.set=function(){let h=sv.apply(this,arguments);const c=cfg();
  const ck=(m,l)=>`<label class="row" style="gap:6px;margin:3px 0"><input type="checkbox" data-c="icsal" data-m="${m}" ${c.al.includes(m)?'checked':''}> ${l}</label>`;
  const kk=Object.keys(KIND).map(k=>`<label class="row" style="gap:6px;margin:3px 0"><input type="checkbox" data-c="icsk" data-k="${k}" ${c.hide.includes(k)?'':'checked'}> ${KIND[k]}s</label>`).join('');
  const card=`<div class="card lk-card"><h2>Rappels sur ton calendrier</h2>
   <div class="sm" style="margin-bottom:8px"><b>Notifications du site.</b> Sur iPhone et iPad (iOS 16.4 ou plus), le site ne peut envoyer des notifications que s’il est ajouté à l’écran d’accueil (Partager, puis « Sur l’écran d’accueil »). Comme il n’y a pas de serveur, elles n’arrivent que lorsque le site est ouvert.</div>
   <div class="sm" style="margin-bottom:8px"><b>Solution fiable : exporter vers ton calendrier.</b> Le fichier contient tes tâches, événements, séances, échéances et chapitres planifiés à venir, avec des alertes gérées par Apple Calendrier ou Google Agenda, même quand le site est fermé.</div>
   <div class="row" style="gap:24px;align-items:flex-start;flex-wrap:wrap"><div><div class="tiny mut">Alertes</div>${ck(10,'10 minutes avant')}${ck(60,'1 heure avant')}${ck(1440,'1 jour avant')}${ck(2880,'2 jours avant')}</div><div><div class="tiny mut">Contenu</div>${kk}</div>
   <div><div class="tiny mut">Période</div><select data-c="icsdays">${[30,60,90,180,365].map(n=>`<option value="${n}" ${c.days===n?'selected':''}>${n} jours</option>`).join('')}</select></div></div>
   <div style="margin-top:12px"><button class="btn" data-a="icsexp">Télécharger le fichier calendrier (.ics)</button></div>
   <div class="tiny mut" style="margin-top:8px">Sur iPad : ouvre le fichier téléchargé, puis « Ajouter tout » dans Calendrier. Pour mettre à jour, retélécharge le fichier et ouvre-le à nouveau : les éléments existants sont remplacés, sans doublon. Un abonnement automatique demanderait un serveur, ce que cette version n’utilise pas, pour garder tes données sur ton appareil.</div></div>`;
  return h.replace('<div class="card"><h2>Méthodes de révision</h2>',card+'<div class="card"><h2>Méthodes de révision</h2>')};
})();

/* ---------- Objectifs : sélection multiple et actions groupées ---------- */
(function(){
const sel=()=>(window.__gsel=window.__gsel||new Set());
const inMode=()=>!!(tab.goals&&tab.goals.selmode);
const gv=VIEWS.goals;
VIEWS.goals=function(){let h=gv.apply(this,arguments);const m=inMode(),s=sel();
  h=h.replace('<button class="btn" data-a="newgoal">+ Objectif</button>','<div class="row" style="gap:8px"><button class="btn'+(m?' pri':'')+'" data-a="gselmode">'+(m?'Terminer la sélection':'Sélectionner')+'</button><button class="btn" data-a="newgoal">+ Objectif</button></div>');
  if(!m)return h.replace(/(data-a="gtab" data-v="([^"]+)">)([^<]*)/g,(a,b,id,n)=>b+n+((S.goals.find(x=>x.id===id)||{}).done?' ✓':''));
  const n=s.size,bt=(a,l,c)=>'<button class="btn sm'+(c?' '+c:'')+'" data-a="'+a+'" '+(n?'':'disabled')+'>'+l+'</button>';
  const tabs='<div class="tabs">'+S.goals.map(x=>'<label class="tab '+(s.has(x.id)?'on':'')+'" style="display:inline-flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" data-c="gsel" data-id="'+x.id+'" '+(s.has(x.id)?'checked':'')+' style="width:18px;height:18px"> '+esc(x.name)+(x.done?' ✓':'')+'</label>').join('')+'</div>'
   +'<div class="card flat row" role="toolbar" aria-label="Actions sur la sélection" style="gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0"><b>'+n+' sélectionné'+(n>1?'s':'')+'</b><button class="btn sm" data-a="gselall">Tout cocher</button><button class="btn sm" data-a="gselnone">Tout décocher</button><span class="grow"></span>'+bt('gseldone','Atteint / à refaire')+bt('gselprio','Priorité')+bt('gsellink','Lier des éléments')+bt('gseldel','Supprimer','bad')+'</div>';
  return h.replace(/<div class="tabs">[\s\S]*?<\/div>/,tabs)};
ACT.gselmode=function(){const T=tab.goals||(tab.goals={});T.selmode=!T.selmode;sel().clear();render()};
ACT.gselall=function(){S.goals.forEach(x=>sel().add(x.id));render()};
ACT.gselnone=function(){sel().clear();render()};
document.addEventListener('change',e=>{const el=e.target;if(el.dataset&&el.dataset.c==='gsel'){const s=sel();el.checked?s.add(el.dataset.id):s.delete(el.dataset.id);render()}});
const picked=()=>S.goals.filter(x=>sel().has(x.id));
ACT.gseldone=function(){const l=picked();if(!l.length)return;const all=l.every(x=>x.done);mut(()=>{l.forEach(x=>x.done=!all)},all?'Objectifs à refaire':'Objectifs atteints');render();toast(all?'Remis en cours':'Marqués comme atteints')};
ACT.gselprio=function(){const l=picked();if(!l.length)return;
  const d=dlg('<h2 style="margin-top:0">Priorité de '+l.length+' objectif(s)</h2><div class="row" style="gap:8px;flex-wrap:wrap">'+S.set.prios.map((p,i)=>'<button class="btn" data-pi="'+i+'">'+esc(p)+'</button>').join('')+'</div>');
  d.addEventListener('click',e=>{const b=e.target.closest('[data-pi]');if(!b)return;const v=+b.dataset.pi;closeNow(d);mut(()=>{l.forEach(x=>x.prio=v)},'Priorité modifiée');render();toast('Priorité modifiée')})};
const closeNow=d=>{try{d.closeNow()}catch(e){}};
ACT.gseldel=function(){const l=picked();if(!l.length)return;
  if(l.length>=S.goals.length){dlg('<h2 style="margin-top:0">Garde au moins un objectif</h2><p>Décoche-en un, ou crée un nouvel objectif avant de tout supprimer.</p>');return}
  const d=dlg('<h2 style="margin-top:0">Supprimer '+l.length+' objectif(s) ?</h2><p>'+l.map(x=>'« '+esc(x.name)+' »').join(', ')+'. Les chapitres, tâches et échéances reliés ne sont pas supprimés : ils sont simplement détachés. Tu pourras annuler juste après avec Annuler.</p><div class="row"><button class="btn bad" id="gdelok">Supprimer</button></div>');
  d.querySelector('#gdelok').onclick=()=>{closeNow(d);const ids=new Set(l.map(x=>x.id));
    mut(()=>{S.goals=S.goals.filter(x=>!ids.has(x.id));for(const t of S.tasks)if(ids.has(t.goal))t.goal='';for(const t of S.deadlines)if(ids.has(t.goal))t.goal='';
      for(const id of allIds()){const a=goalsOf(id);if(a.some(x=>ids.has(x))){const n=a.filter(x=>!ids.has(x)),c=cst(id);if(CHS[id]&&CHS[id].custom&&!(S.cs[id]&&S.cs[id].g))CHS[id].goals=n;c.g=n}}},'Objectifs supprimés');
    sel().clear();tab.goals={g:(S.goals[0]||{}).id||'',selmode:true};render();toast(l.length+' objectif(s) supprimé(s)')}};
ACT.gsellink=function(){const l=picked();if(!l.length)return;
  const d=dlg('<h2 style="margin-top:0">Relier à '+l.length+' objectif(s)</h2><p class="mut">Les chapitres sont reliés à tous les objectifs cochés. Une tâche ou une échéance n’a qu’un objectif : elle est reliée au premier objectif de la sélection ('+esc(l[0].name)+').</p>'+goalPicker()+'<div class="row" style="margin-top:10px"><button class="btn pri" id="glinkok">Relier</button></div>');
  d.querySelector('#glinkok').onclick=()=>{const links=__gp.collect();closeNow(d);if(!links.length){return}
    mut(()=>{for(const x of links){const k=x.slice(0,x.indexOf(':')),id=x.slice(x.indexOf(':')+1);
      if(k==='ch'){const c=cst(id),a=goalsOf(id).slice();l.forEach(g=>{if(!a.includes(g.id))a.push(g.id)});if(CHS[id]&&CHS[id].custom&&!(S.cs[id]&&S.cs[id].g))CHS[id].goals=a;c.g=a}
      else if(k==='t'){const t=S.tasks.find(y=>y.id===id);if(t)t.goal=l[0].id}
      else if(k==='d'){const t=S.deadlines.find(y=>y.id===id);if(t)t.goal=l[0].id}}},'Éléments reliés');render();toast(links.length+' élément(s) relié(s)')}};
})();

/* ---------- Sommeil : suivi, courbes, plages dans le calendrier ---------- */
(function(){
const cfg=()=>Object.assign({on:false,bed:'23:00',wake:'07:00',cal:true,rem:true},(S.set&&S.set.sleep)||{});
const tm=t=>{const[a,b]=(t||'0:0').split(':').map(Number);return a*60+b};
const dur=(bed,wake)=>{let d=tm(wake)-tm(bed);if(d<=0)d+=1440;return d};
const target=()=>{const c=cfg();return dur(c.bed,c.wake)};
const log=()=>(S.sleepLog=S.sleepLog||{});
const fh=m=>Math.floor(m/60)+' h '+String(Math.round(m%60)).padStart(2,'0');
const setCfg=(o,label)=>mut(()=>{S.set.sleep=Object.assign(cfg(),o)},label||'Sommeil');
/* calendrier : plages de sommeil, seulement dans la vue calendrier */
const di=window.dayItems;
window.dayItems=function(date){const L=di.apply(this,arguments);const c=cfg();if(!window.__inCal||!c.on||c.cal===false)return L;
  const b=tm(c.bed),w=tm(c.wake),o=L.slice();const col='#6f7bd9',sh=(S.set.startHour||0)*60;
  const add=(id,t,sub,st,en)=>{st=Math.max(st,sh);if(en>st)o.push({k:'sleep',id,t,sub,col,st,en,all:false,done:false})};
  if(w<b){add('sl-am','Sommeil','Jusqu’à '+c.wake,0,w);add('sl-pm','Coucher','Objectif '+fh(target()),b,1440)}
  else add('sl','Sommeil','Objectif '+fh(target()),b,w);
  return o};
{const vc=VIEWS.cal;VIEWS.cal=function(){window.__inCal=1;try{return vc.apply(this,arguments)}finally{window.__inCal=0}}}
/* carte dans Routines */
function stats(){const L=log(),n=14,d0=TODAY(),days=Array.from({length:n},(_,i)=>addD(d0,i-n+1)),T=target();
  const pts=days.map(d=>L[d]&&L[d].m?L[d].m:null);
  const avg=pts.map((v,i)=>{const w=pts.slice(Math.max(0,i-6),i+1).filter(x=>x!=null);return w.length?w.reduce((a,b)=>a+b,0)/w.length:null});
  const last7=pts.slice(-7).filter(x=>x!=null),m7=last7.length?last7.reduce((a,b)=>a+b,0)/last7.length:null;
  const beds=days.map(d=>L[d]&&L[d].bed?(tm(L[d].bed)<720?tm(L[d].bed)+1440:tm(L[d].bed)):null).filter(x=>x!=null);
  const mb=beds.length?beds.reduce((a,b)=>a+b,0)/beds.length:null,sd=beds.length>1?Math.sqrt(beds.reduce((a,b)=>a+(b-mb)*(b-mb),0)/beds.length):null;
  const q=days.map(d=>L[d]&&L[d].q?L[d].q:null);
  return{days,pts,avg,m7,sd,T,q,nb:pts.filter(x=>x!=null).length}}
function chart(s){const W=560,H=190,pl=34,pr=8,pt=10,pb=24,iw=W-pl-pr,ih=H-pt-pb,n=s.days.length,max=Math.max(600,s.T+120,...s.pts.filter(x=>x!=null));
  const X=i=>pl+i*iw/(n-1),Y=v=>pt+ih-(v/max)*ih;
  const grid=[240,360,480,600].filter(v=>v<=max).map(v=>`<line x1="${pl}" x2="${W-pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".12"/><text x="${pl-6}" y="${Y(v)+4}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">${v/60} h</text>`).join('');
  const path=(arr)=>{let d='',on=false;arr.forEach((v,i)=>{if(v==null){on=false;return}d+=(on?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);on=true});return d};
  const dots=s.pts.map((v,i)=>v==null?'':`<circle cx="${X(i)}" cy="${Y(v)}" r="3.5" fill="var(--ac,#8e8e93)"><title>${fh(v)} · ${esc(s.days[i])}</title></circle>`).join('');
  const lab=s.days.map((d,i)=>i%2?'':`<text x="${X(i)}" y="${H-6}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">${+d.slice(8)}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Durée de sommeil des 14 dernières nuits, objectif ${fh(s.T)}" style="width:100%;max-height:230px;height:auto;color:var(--fg)">${grid}
   <line x1="${pl}" x2="${W-pr}" y1="${Y(s.T)}" y2="${Y(s.T)}" stroke="currentColor" stroke-dasharray="5 4" opacity=".55"/><text x="${W-pr}" y="${Y(s.T)-4}" text-anchor="end" font-size="10" fill="currentColor" opacity=".7">objectif ${fh(s.T)}</text>
   <path d="${path(s.pts)}" fill="none" stroke="var(--ac,#8e8e93)" stroke-width="2" stroke-linejoin="round" opacity=".9"/><path d="${path(s.avg)}" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="2 4" opacity=".7"/>${dots}${lab}</svg>`}
function qbars(s){const W=560,H=70,pl=34,pr=8,iw=W-pl-pr,n=s.days.length,bw=iw/n*.6;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Qualité du sommeil (1 à 5)" style="width:100%;max-height:80px;height:auto;color:var(--fg)"><text x="${pl-6}" y="14" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">5</text><text x="${pl-6}" y="${H-8}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">1</text>${s.q.map((v,i)=>v==null?'':`<rect x="${pl+i*iw/n+(iw/n-bw)/2}" y="${H-8-(v/5)*(H-18)}" width="${bw}" height="${(v/5)*(H-18)}" rx="3" fill="var(--ac,#8e8e93)" opacity="${.35+v*.13}"><title>${v}/5 · ${esc(s.days[i])}</title></rect>`).join('')}</svg>`}
function card(){const c=cfg(),T=target();
  const head=`<div class="card" id="sleepcard"><h2>Sommeil</h2>`;
  if(!c.on)return head+`<div class="sm mut">Suis ta durée de sommeil et ta régularité, avec des courbes, et affiche tes plages de sommeil dans le calendrier.</div>
   <div class="row" style="gap:12px;margin-top:10px;flex-wrap:wrap"><label class="row" style="gap:6px">Coucher <input type="time" id="sl_bed" value="${c.bed}"></label><label class="row" style="gap:6px">Lever <input type="time" id="sl_wake" value="${c.wake}"></label></div>
   <div style="margin-top:10px"><button class="btn pri" data-a="sleepon">Activer le suivi du sommeil</button></div></div>`;
  const d=(tab.rout&&tab.rout.date)||TODAY(),e=log()[d]||{},s=stats(),q=e.q||0;
  const kpi=(l,v)=>`<div class="card flat" style="padding:8px 12px;min-width:120px"><div class="tiny mut">${l}</div><b>${v}</b></div>`;
  return head+`<div class="sm mut">Objectif : coucher ${c.bed}, lever ${c.wake}, soit ${fh(T)} par nuit.</div>
   <h3 style="margin:12px 0 6px">Nuit se terminant le ${esc(fmtY(d))}</h3>
   <div class="row" style="gap:12px;flex-wrap:wrap;align-items:flex-end"><label class="row" style="gap:6px">Couché à <input type="time" id="sl_ebed" value="${e.bed||c.bed}"></label><label class="row" style="gap:6px">Levé à <input type="time" id="sl_ewake" value="${e.wake||c.wake}"></label>
   <div role="radiogroup" aria-label="Qualité du sommeil" class="row" style="gap:6px"><span class="mut sm">As-tu bien dormi ?</span>${[1,2,3,4,5].map(i=>`<label class="chipq ${q===i?'on':''}" style="cursor:pointer;padding:5px 11px;border-radius:99px;border:1px solid var(--bd,rgba(255,255,255,.2));${q===i?'background:color-mix(in srgb,var(--ac,#8e8e93) 30%,transparent)':''}"><input type="radio" name="sl_q" value="${i}" ${q===i?'checked':''} style="position:absolute;opacity:0">${i}</label>`).join('')}</div></div>
   <div class="row" style="gap:8px;margin-top:10px"><button class="btn pri" data-a="sleepsave">${e.m?'Mettre à jour':'Enregistrer'}</button>${e.m?`<span class="mut">${fh(e.m)} dormies</span><button class="btn sm ghost bad" data-a="sleepdel">Effacer</button>`:''}</div>
   <div class="row" style="gap:8px;flex-wrap:wrap;margin:14px 0 6px">${kpi('Moyenne sur 7 nuits',s.m7==null?'—':fh(s.m7))}${kpi('Écart à l’objectif',s.m7==null?'—':(s.m7-T>=0?'+':'−')+Math.abs(Math.round(s.m7-T))+' min')}${kpi('Régularité du coucher',s.sd==null?'—':'± '+Math.round(s.sd)+' min')}${kpi('Nuits notées (14 j)',s.nb)}</div>
   <div class="tiny mut" style="margin-top:6px">Durée par nuit (points), moyenne sur 7 nuits (pointillés), objectif (tirets)</div>${chart(s)}
   <div class="tiny mut" style="margin-top:6px">Qualité ressentie</div>${qbars(s)}
   <details style="margin-top:12px"><summary>Réglages du sommeil</summary><div class="row" style="gap:12px;margin-top:8px;flex-wrap:wrap"><label class="row" style="gap:6px">Coucher visé <input type="time" data-c="slcfg" data-k="bed" value="${c.bed}"></label><label class="row" style="gap:6px">Lever visé <input type="time" data-c="slcfg" data-k="wake" value="${c.wake}"></label></div>
   <label class="row" style="gap:8px;margin-top:8px"><input type="checkbox" data-c="slcfg" data-k="cal" ${c.cal===false?'':'checked'}> Plages de sommeil dans le calendrier</label>
   <label class="row" style="gap:8px;margin-top:4px"><input type="checkbox" data-c="slcfg" data-k="rem" ${c.rem===false?'':'checked'}> Rappel de coucher dans le fichier calendrier exporté (Paramètres)</label>
   <div style="margin-top:8px"><button class="btn sm ghost bad" data-a="sleepoff">Désactiver le suivi</button> <span class="tiny mut">Tes nuits enregistrées sont conservées.</span></div></details></div>`}
window.__sleepCard=card;
VIEWS.sleep=function(){return '<div class="top"><div><h1>Sommeil</h1><div class="sub">Durée, qualité et régularité</div></div></div>'+card()};
ACT.sleepon=function(){const b=(document.getElementById('sl_bed')||{}).value||'23:00',w=(document.getElementById('sl_wake')||{}).value||'07:00';setCfg({on:true,bed:b,wake:w},'Suivi du sommeil activé');render();toast('Suivi du sommeil activé')};
ACT.sleepoff=function(){setCfg({on:false},'Suivi du sommeil désactivé');render()};
ACT.sleepsave=function(){const d=(tab.rout&&tab.rout.date)||TODAY(),b=document.getElementById('sl_ebed').value,w=document.getElementById('sl_ewake').value,qq=document.querySelector('input[name=sl_q]:checked');
  if(!b||!w){toast('Indique l’heure de coucher et de lever');return}
  mut(()=>{log()[d]={bed:b,wake:w,m:dur(b,w),q:qq?+qq.value:(log()[d]||{}).q||0}},'Nuit enregistrée');render();toast('Nuit enregistrée')};
ACT.sleepdel=function(){const d=(tab.rout&&tab.rout.date)||TODAY();mut(()=>{delete log()[d]},'Nuit effacée');render()};
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset)return;
  if(el.dataset.c==='slcfg'){const k=el.dataset.k,v=el.type==='checkbox'?el.checked:el.value;if(v!==''){setCfg({[k]:v},'Réglages du sommeil');render()}}
  else if(el.name==='sl_q'){document.querySelectorAll('.chipq').forEach(l=>{const on=l.querySelector('input').checked;l.classList.toggle('on',on);l.style.background=on?'color-mix(in srgb,var(--ac,#8e8e93) 30%,transparent)':''})}});
window.__sleepCfg=cfg;window.__sleepTarget=target;
})();

/* Flashcards : une partie « Avec IA », une partie « Sans IA » */
(function(){const va=vAnki;
VIEWS.anki=vAnki=function(){const real=aiVisible();const T=tab.anki||(tab.anki={t:real?'gen':'imp',sub:''});
  const lab=h=>h.replace('>Générateur<','>Avec IA : générateur<').replace('>Importer<','>Sans IA : importer<');
  if(real)return lab(va.apply(this,arguments));
  const tabs='<h1>Flashcards</h1><div class="tabs">'+[['gen','Avec IA : générateur'],['imp','Sans IA : importer'],['cards','Flashcards']].map(([k,n])=>'<button class="tab '+(T.t===k?'on':'')+'" onclick="tab.anki.t=\''+k+'\';render()">'+n+'</button>').join('')+'</div>';
  if(T.t==='cards')return tabs+fcTab(T);
  if(T.t==='gen'){const adult=window.isAdult?isAdult():false;
    return tabs+'<div class="card"><h2>Générateur de flashcards par IA</h2>'+(adult?'<p>L’IA est désactivée. Elle fabrique des flashcards à partir de tes chapitres, de tes PDF ou de tes textes, avec une clé Gemini gratuite que tu crées toi-même. Tes données restent sur ton appareil, sauf le texte envoyé à Gemini quand tu lances une génération.</p><p><button class="btn pri" data-a="aienable">Activer l’IA</button></p><p class="tiny mut">Sans IA, la partie « Sans IA : importer » te permet de créer tes cartes à partir d’un fichier texte.</p>':'<p>L’IA est réservée aux personnes de 18 ans et plus. Utilise « Sans IA : importer » pour créer tes flashcards.</p>')+'</div>'}
  T.t='imp';setTimeout(()=>window.__imp&&__imp.input(document.getElementById('imptxt')?document.getElementById('imptxt').value:''),0);return tabs+fcImport()};
})();

/* ---------- Pied de page ---------- */
(function(){
const yr=new Date().getFullYear();
const css='.sitefoot{margin:36px 0 8px;padding:14px 72px 0 0;border-top:1px solid color-mix(in srgb,var(--fg) 10%,transparent);display:flex;flex-wrap:wrap;align-items:center;gap:2px 18px;font-size:12px;color:var(--fg2)}.sitefoot a,.sitefoot button{background:none!important;border:0!important;color:inherit;padding:8px 0;min-height:36px;cursor:pointer;text-decoration:underline;text-underline-offset:3px;font:inherit;border-radius:0!important}.sitefoot a:hover,.sitefoot button:hover{color:var(--fg)}.sitefoot .grow{flex:1}.sitefoot .cp{text-decoration:none;opacity:.8}';
const st=document.createElement('style');st.textContent=css;document.head.append(st);
const html=()=>{const av=window.avisEnabled&&avisEnabled();
  return '<footer class="sitefoot" role="contentinfo"><button type="button" data-a="ftcontact">Me contacter</button><button type="button" data-a="ftlicence">Licence</button><a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a><button type="button" data-a="ftabout">À propos et crédits</button>'+(av?'<button type="button" data-a="go" data-v="avis">Avis</button>':'')+'<span class="grow"></span><span class="cp">© '+yr+' Maïssa Oufkir</span></footer>'};
const _r=render;render=function(){const r=_r.apply(this,arguments);try{const m=document.querySelector('.main');if(m&&!m.querySelector('.sitefoot'))m.insertAdjacentHTML('beforeend',html())}catch(e){}return r};
ACT.ftcontact=function(){let C=window.APP_CONTACT||{};const t=v=>String(v||'').trim();C=Object.assign({},C,{email:(C.u&&C.h)?C.u+'@'+C.h:''});
  let h='<h2 style="margin-top:0">Me contacter</h2>';
  if(t(C.name)||t(C.about))h+='<h3 style="margin:12px 0 4px;font-size:15px">Qui suis-je</h3>'+(t(C.name)?'<p style="margin:0 0 4px"><b>'+esc(C.name)+'</b></p>':'')+(t(C.about)?'<p style="margin:0">'+esc(C.about).replace(/\n/g,'<br>')+'</p>':'');
  h+='<div style="display:grid;gap:8px;margin-top:14px">';
  if(t(C.email))h+='<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><span class="mut sm" style="min-width:64px">E-mail</span><button class="btn" type="button" data-a="ctmail">Écrire un e-mail</button><button class="btn" type="button" data-a="ctcopy">Copier l’adresse</button></div>';
  if(t(C.github)&&/^https:\/\//.test(t(C.github)))h+='<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><span class="mut sm" style="min-width:64px">GitHub</span><a class="btn" href="'+esc(t(C.github))+'" target="_blank" rel="noopener">Voir mon profil GitHub</a></div>';
  if(window.avisEnabled&&avisEnabled())h+='<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><span class="mut sm" style="min-width:64px">Avis</span><button class="btn" type="button" data-a="ctavis">Laisser un avis</button></div>';
  h+='</div>';
  dlg(h)};
const ctE=()=>{const c=window.APP_CONTACT||{};return String(c.email||((c.u&&c.h)?c.u+'@'+c.h:'')).trim()};
ACT.ctmail=function(){const e=ctE();if(e)location.href='mailto:'+e};
ACT.ctcopy=function(){const e=ctE();if(!e)return;const ok=()=>toast('Adresse copiée');try{navigator.clipboard.writeText(e).then(ok,()=>toast(e))}catch(x){toast(e)}};
ACT.ctavis=function(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());view='avis';modal=null;render()};
ACT.ftlicence=function(){dlg('<h2 style="margin-top:0">Licence</h2><p>© '+yr+' Maïssa Oufkir (maiissa14). Tous droits réservés.</p><p>Tu peux utiliser l’application en ligne et lire le code. Sans autorisation écrite de l’auteur, tu ne peux pas copier, modifier, republier, redistribuer ni vendre tout ou partie du projet.</p><p>Les bibliothèques tierces (three.js, FreeSurfer et nilearn pour le cerveau, etc.) gardent leurs propres licences libres, listées dans <a href="https://github.com/maiissa14/Neuronly/blob/main/LICENSES.md" target="_blank" rel="noopener">LICENSES.md</a>.</p><p><a href="https://github.com/maiissa14/Neuronly/blob/main/LICENSE" target="_blank" rel="noopener">Lire la licence complète</a></p>')};
ACT.ftabout=function(){dlg('<h2 style="margin-top:0">À propos et crédits</h2><p>Neuronly est une application gratuite de planning et de révisions, créée par <b>Maïssa Oufkir</b>, étudiante (<a href="https://github.com/maiissa14" target="_blank" rel="noopener">maiissa14</a> sur GitHub). Tes données restent dans ton navigateur ; la sauvegarde Google Drive est facultative.</p><p class="mut sm">Crédits : three.js (MIT) ; cortex fsaverage5 de FreeSurfer (Fischl et al., 1999) via nilearn (BSD-3) ; modèle de cerveau ICBM152 (Fonov et al.). Détails dans la page Paramètres, carte « À propos ».</p>')};
})();

/* ---------- bulle « IA » toujours présente ---------- */
(function(){
const css='.fab.aibub{width:52px;height:52px;border-radius:999px;display:grid;place-items:center;padding:0;background:color-mix(in srgb,var(--ac) 16%,var(--bg2,var(--bg)))!important;color:var(--fg)!important;border:1px solid color-mix(in srgb,var(--fg) 12%,transparent)!important;box-shadow:0 2px 8px rgba(0,0,0,.18)!important;-webkit-backdrop-filter:blur(14px) saturate(1.1);backdrop-filter:blur(14px) saturate(1.1);bottom:max(16px,env(safe-area-inset-bottom,0px));transition:transform .18s cubic-bezier(.2,.8,.2,1),background .18s}.fab.aibub svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.9}.fab.aibub:hover{background:color-mix(in srgb,var(--ac) 26%,var(--bg2,var(--bg)))!important}.fab.aibub:active{transform:scale(.95)}.fab.aibub.off svg{opacity:.6}@media(max-width:640px){.fab.aibub{bottom:max(76px,calc(env(safe-area-inset-bottom,0px) + 68px))}}';
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
function ensure(){
  const app=document.querySelector('.app');if(!app)return;
  let f=document.querySelector('.fab');
  if(!f){f=document.createElement('button');f.type='button';f.className='fab';f.setAttribute('data-a','openai');app.parentNode.appendChild(f)}
  f.classList.add('aibub');f.classList.toggle('off',!(window.aiAvailable&&aiAvailable()));
  f.setAttribute('aria-label',aiAvailable()?'Assistant IA':'Assistant IA : connecter ta clé Gemini');if(f.dataset.sp!=='1'){f.dataset.sp='1';f.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>'}}
const _r=render;render=function(){const r=_r.apply(this,arguments);try{ensure()}catch(e){}return r};
const open0=ACT.openai;
ACT.openai=function(){
  if(window.aiAvailable&&aiAvailable()){return open0.apply(this,arguments)}
  if(!isAdult()){dlg('<h2 style="margin-top:0">Assistant IA</h2><p>L’assistant IA est réservé aux personnes de 18 ans et plus, parce qu’il utilise une clé Google. Tout le reste de l’appli fonctionne normalement sans lui.</p><div class="row"><button class="btn" data-a="aigclose">Compris</button></div>');return}
  const asked=(getProfile()||{}).wantAI==='non';
  dlg('<h2 style="margin-top:0">Connecte ta clé Gemini</h2><p>L’assistant IA discute avec toi, fabrique des flashcards depuis tes chapitres, tes PDF ou tes textes, fait des bilans et convertit tes fichiers. Il a besoin de ta clé Google gratuite, réservée aux 18 ans et plus.</p><ol class="sm mut" style="padding-left:20px"><li>Ouvre <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:var(--ac-t)">aistudio.google.com/apikey</a> et connecte-toi avec Google.</li><li>Crée une clé API et copie-la.</li><li>Colle-la dans Paramètres, carte « IA (Gemini) ».</li></ol><div class="row" style="margin-top:12px"><button class="btn pri" data-a="aigo">'+(asked?'Activer l’IA et ajouter ma clé':'Ajouter ma clé')+'</button><button class="btn" data-a="aigclose">Plus tard</button></div>')};
ACT.aigclose=function(){document.querySelectorAll('dialog[open]').forEach(d=>d.close())};
ACT.aigo=function(){ACT.aigclose();const p=getProfile()||{};if(p.wantAI==='non'){p.wantAI='oui';setProfile(p)}try{applyTheme()}catch(e){}view='set';modal=null;render();setTimeout(()=>{const k=document.getElementById('kin');if(k){k.scrollIntoView({block:'center',behavior:'smooth'});k.focus({preventScroll:true})}},260)};
try{ensure()}catch(e){}
})();

/* ---------- glisser de page en page dans un menu dépliant ---------- */
(function(){
const css='.pgnav{display:flex;align-items:center;justify-content:center;gap:12px;margin:28px 0 4px;color:var(--fg2)}.pgnav button.pb{min-width:44px;min-height:44px;border-radius:999px;border:1px solid color-mix(in srgb,var(--fg) 12%,transparent);background:color-mix(in srgb,var(--fg) 6%,transparent);color:var(--fg);font:inherit;font-size:18px;cursor:pointer;transition:transform .16s cubic-bezier(.2,.8,.2,1),background .16s}.pgnav button.pb:active{transform:scale(.94)}.pgnav button.pb[disabled]{opacity:.35;cursor:default}.pgnav .pgm{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0}.pgnav .pgt{font-size:13px;max-width:60vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pgnav .pgd{display:flex;gap:2px}.pgnav .pgd button{width:22px;height:22px;border:0;background:none;padding:0;display:grid;place-items:center;cursor:pointer}.pgnav .pgd button::after{content:"";width:7px;height:7px;border-radius:99px;background:color-mix(in srgb,var(--fg) 28%,transparent);transition:width .2s cubic-bezier(.2,.8,.2,1),background .2s}.pgnav .pgd button.on::after{width:18px;background:var(--ac)}.pgnav .pgh{font-size:12px;opacity:.75}.pgnav .pgh i{display:inline-block;font-style:normal;animation:pgnudge 2.4s ease-in-out infinite}.pgnav .pgh i.r{animation-name:pgnudger}@keyframes pgnudge{0%,60%,100%{transform:translateX(0)}30%{transform:translateX(-5px)}}@keyframes pgnudger{0%,60%,100%{transform:translateX(0)}30%{transform:translateX(5px)}}@media(prefers-reduced-motion:reduce){.pgnav .pgh i{animation:none}}@media(hover:hover) and (pointer:fine){.pgnav .pgh{display:none}}';
const st=document.createElement('style');st.textContent=css+'html,body{overscroll-behavior-x:none}.main{overscroll-behavior-x:contain}';document.head.appendChild(st);
function pages(){const v=__getView();const subs=[...document.querySelectorAll('.side .nav.sub')];
  const i=subs.findIndex(b=>b.dataset.v===v);if(i<0)return null;
  let a=i,z=i;while(a>0&&subs[a-1].nextElementSibling===subs[a])a--;while(z<subs.length-1&&subs[z].nextElementSibling===subs[z+1])z++;
  const L=subs.slice(a,z+1).map(b=>({v:b.dataset.v,t:(b.getAttribute('title')||b.innerText||'').trim()}));
  return L.length>1?{L,i:i-a}:null}
function go(dir){const p=pages();if(!p)return;const n=p.i+dir;if(n<0||n>=p.L.length)return;window.__pgDir=dir;__setView(p.L[n].v)}
ACT.pgto=function(el){const p=pages();if(!p)return;const t=(el&&el.dataset&&el.dataset.v)||'';const n=p.L.findIndex(x=>x.v===t);if(n<0||n===p.i)return;window.__pgDir=n>p.i?1:-1;__setView(t)};
ACT.pgprev=()=>go(-1);ACT.pgnext=()=>go(1);
function paint(){try{
  const m=document.querySelector('.main');if(!m)return;m.querySelectorAll('.pgnav').forEach(e=>e.remove());
  const p=pages();if(p){const q=p.L[p.i];const h='<nav class="pgnav" aria-label="Pages du menu"><button class="pb" type="button" data-a="pgprev" aria-label="Page précédente" '+(p.i===0?'disabled':'')+'>‹</button><div class="pgm"><div class="pgt">'+esc(q.t)+' · '+(p.i+1)+'/'+p.L.length+'</div><div class="pgd">'+p.L.map((x,k)=>'<button type="button" data-a="pgto" data-v="'+x.v+'" aria-label="'+esc(x.t)+'" class="'+(k===p.i?'on':'')+'"></button>').join('')+'</div><div class="pgh"><i>←</i> glisse pour changer de page <i class="r">→</i></div></div><button class="pb" type="button" data-a="pgnext" aria-label="Page suivante" '+(p.i===p.L.length-1?'disabled':'')+'>›</button></nav>';
    const f=m.querySelector('.sitefoot');if(f)f.insertAdjacentHTML('beforebegin',h);else m.insertAdjacentHTML('beforeend',h);
    const d=window.__pgDir;window.__pgDir=0;if(d&&m.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches){m.getAnimations().forEach(a=>a.cancel());m.animate([{opacity:.0,transform:'translateX('+(d*28)+'px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'})}}
}catch(e){}}
window.__pgPaint=paint;const _r=render;render=function(){const r=_r.apply(this,arguments);paint();return r};
/* geste */
let g=null;
function blocked(t){if(!t||!t.closest)return true;
  return !!t.closest('input,textarea,select,dialog,#modal,#tour,[draggable=true],[data-drag],[data-slotdrag],[data-slotsize],[contenteditable],.pgnav,.noswipe,[data-noswipe]')}
/* zones qui défilent de côté : on ne change de page que si elles sont déjà au bout */
function scrollers(t){const L=[];for(let e=t;e&&e!==document.body&&!e.classList.contains('main');e=e.parentElement){const s=getComputedStyle(e);if((s.overflowX==='auto'||s.overflowX==='scroll')&&e.scrollWidth>e.clientWidth+4)L.push([e,e.scrollLeft])}return L}
function mainTabs(){return [...document.querySelectorAll('.side .nav[data-v]')].filter(b=>!b.classList.contains('sub')&&b.dataset.a!=='newspace'&&!['newspace','undo','acct'].includes(b.dataset.v)&&b.offsetParent!==null)}
function mainGo(dir){window.__swT=Date.now();const L=mainTabs(),v=__getView();if(L.length<2)return false;let i=L.findIndex(b=>b.dataset.v===v);
  if(i<0){const s=[...document.querySelectorAll('.side .nav.sub')].find(b=>b.dataset.v===v);if(s){let p=s.previousElementSibling;while(p&&p.classList.contains('sub'))p=p.previousElementSibling;i=L.findIndex(b=>b===p)}}
  if(i<0)return false;const n=i+dir;if(n<0||n>=L.length)return false;
  let tv=L[n].dataset.v;if(dir<0&&L[n].classList.contains('grp')&&typeof NAVG!=='undefined'){const G=NAVG.find(x=>x[0]===tv);if(G){const subs=G[3].filter(x=>!(S.set.hide||[]).includes(x[0]));if(subs.length)tv=subs[subs.length-1][0]}}
  __setView(tv);const m=document.querySelector('.main');if(m&&m.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches)setTimeout(()=>{const mm=document.querySelector('.main');mm&&mm.animate([{opacity:0,transform:'translateX('+(dir*36)+'px)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'})},0);
  try{const t=(L[n].querySelector('span')||L[n]).textContent.trim();if(window.toast)toast(t)}catch(e){}return true}
function subTabs(){const m=document.querySelector('.main');if(!m)return null;const bar=[...m.querySelectorAll('.tabs')].find(x=>x.offsetParent!==null&&!x.closest('dialog,#modal'));if(!bar)return null;
  const L=[...bar.children].filter(x=>x.tagName==='BUTTON'&&!x.disabled&&x.offsetParent!==null);const i=L.findIndex(x=>x.classList.contains('on')||x.getAttribute('aria-selected')==='true');return L.length>1&&i>=0?{L,i}:null}
function tabStep(dir){const t=subTabs();if(!t)return false;const n=t.i+dir;if(n<0||n>=t.L.length)return false;window.__pgDir=dir;t.L[n].click();
  const m=document.querySelector('.main');if(m&&m.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches){m.getAnimations().forEach(a=>a.cancel());m.animate([{opacity:0,transform:'translateX('+(dir*24)+'px)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'})}return true}
function landEnd(dir){if(dir>0)return;setTimeout(()=>{const t=subTabs();if(t&&t.i!==t.L.length-1)t.L[t.L.length-1].click()},0)}
function swipe(dir){window.__swT=Date.now();if(tabStep(dir))return;const p=pages();if(p){const n=p.i+dir;if(n>=0&&n<p.L.length){go(dir);landEnd(dir);return}}if(mainGo(dir))landEnd(dir)}
window.__swipe=swipe;
window.__mainGo=mainGo;
let two=null;
addEventListener('touchstart',e=>{if(e.touches.length===2){const a=e.touches[0],b=e.touches[1];if(e.target.closest&&e.target.closest('dialog,#modal,#tour'))return;two={x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,lx:0,ly:0,t:Date.now()};two.lx=two.x;two.ly=two.y;g=null}},{passive:true});
addEventListener('touchmove',e=>{if(two&&e.touches.length===2){const a=e.touches[0],b=e.touches[1];two.lx=(a.clientX+b.clientX)/2;two.ly=(a.clientY+b.clientY)/2}},{passive:true});
addEventListener('touchend',e=>{if(!two||e.touches.length>0)return;const dx=two.lx-two.x,dy=two.ly-two.y,dt=Date.now()-two.t;two=null;if(Math.abs(dx)>80&&Math.abs(dy)<60&&Math.abs(dx)>Math.abs(dy)*1.6&&dt<900)mainGo(dx<0?1:-1)},{passive:true});
addEventListener('touchstart',e=>{g=null;if(e.touches.length!==1)return;const t=e.target;if(!t.closest||!t.closest('.main')||t.closest('#dpager')||blocked(t))return;const p=e.touches[0];g={x:p.clientX,y:p.clientY,t:Date.now(),sc:scrollers(t),cv:!!t.closest('canvas')}},{passive:true});
addEventListener('touchend',e=>{if(!g)return;const p=e.changedTouches[0],dx=p.clientX-g.x,dy=p.clientY-g.y,dt=Date.now()-g.t,G=g;g=null;
  if(G.sc.some(([el,l])=>Math.abs(el.scrollLeft-l)>2))return;
  if(G.cv&&(dt>350||Math.abs(dx)<90))return;
  if(Math.abs(dx)>60&&Math.abs(dy)<60&&Math.abs(dx)>Math.abs(dy)*1.8&&dt<800){if(window.getSelection&&String(getSelection()).length)return;swipe(dx<0?1:-1)}},{passive:true});
addEventListener('touchcancel',()=>{g=null},{passive:true});
addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const t=e.target;if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable],dialog,#tour,#modal'))return;if(document.querySelector('dialog[open]'))return;
  if(!pages())return;e.preventDefault();go(e.key==='ArrowRight'?1:-1)});
addEventListener('keydown',e=>{if(!e.shiftKey||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;const t=e.target;if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable],dialog,#tour,#modal'))return;if(document.querySelector('dialog[open]'))return;if(mainGo(e.key==='ArrowRight'?1:-1))e.preventDefault()});
})();

/* ---------- verre plus transparent, cibles tactiles, iPhone en paysage ---------- */
(function(){
const css='.dpager{background:color-mix(in srgb,var(--bg2) 20%,transparent)!important;-webkit-backdrop-filter:blur(16px) saturate(1.25)!important;backdrop-filter:blur(16px) saturate(1.25)!important;border:1px solid color-mix(in srgb,var(--fg) 14%,transparent)!important;box-shadow:inset 0 1px 0 color-mix(in srgb,var(--fg) 14%,transparent),0 8px 30px rgba(0,0,0,.14)!important;animation:dpin .42s cubic-bezier(.2,.8,.2,1) both}:root[data-theme=light] .dpager{background:color-mix(in srgb,var(--bg2) 34%,transparent)!important}.dtrack{transition:transform .38s cubic-bezier(.2,.8,.2,1)!important;will-change:transform}@keyframes dpin{from{opacity:0;transform:translateY(10px) scale(.992)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.dpager{animation:none}.dtrack{transition:none!important}}'
+'@media(pointer:coarse){.btn{min-height:40px}.tab{min-height:40px}[data-a=setac],[data-a=setbg]{min-width:36px;min-height:36px}input[type=color]{min-width:40px;min-height:36px}.acs,.bgs{gap:10px}}'
+'@media(max-height:500px) and (orientation:landscape) and (max-width:940px){.app{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:minmax(0,1fr) auto!important;height:100vh!important;height:100svh!important;min-height:0!important}.main{min-height:0;overflow-y:auto}.side{order:2;flex-direction:row!important;border-right:0!important;border-top:1px solid var(--line);overflow-x:auto;overflow-y:hidden;padding:2px max(4px,env(safe-area-inset-left,0px))!important;gap:0;height:auto!important;max-height:56px}.brand,.side .sp{display:none!important}.nav{width:auto!important;flex:none;padding:0 12px!important;min-height:44px}.main{padding:12px max(16px,env(safe-area-inset-right,0px)) 40px max(16px,env(safe-area-inset-left,0px))!important}.fab.aibub{bottom:max(64px,calc(env(safe-area-inset-bottom,0px) + 60px))}}';
const st=document.createElement('style');st.textContent=css+'@media(max-width:640px),(max-height:500px) and (orientation:landscape) and (max-width:940px){.side .nav.sub{display:none!important}}';document.head.appendChild(st)})();

/* ---------- Mon rythme : exercices par matière, flashcards, jours de repos ---------- */
(function(){
const WD=[[1,'L','lundi'],[2,'M','mardi'],[3,'M','mercredi'],[4,'J','jeudi'],[5,'V','vendredi'],[6,'S','samedi'],[0,'D','dimanche']];
const css='.rxc .chips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 14px}.rxc .chp{min-width:44px;min-height:40px;padding:0 12px;border-radius:999px;border:1px solid color-mix(in srgb,var(--fg) 14%,transparent);background:color-mix(in srgb,var(--fg) 5%,transparent);color:var(--fg);font:inherit;cursor:pointer;transition:background .16s,transform .16s cubic-bezier(.2,.8,.2,1)}.rxc .chp:active{transform:scale(.96)}.rxc .chp[aria-pressed=true]{background:var(--ac);color:var(--onac);border-color:transparent}.rxc .rxs{padding:10px 0;border-top:1px solid color-mix(in srgb,var(--fg) 8%,transparent)}.rxc .rxs b{display:block;margin-bottom:4px}';
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const R=()=>{const s=S.set;return s.rhythm||(s.rhythm={fc:0,exoN:2})};
const rest=()=>S.set.rest||[];
/* matières avec exercices */
function syncEx(){try{EXS.length=0;(S.subjects||[]).filter(x=>x.exo!==false).forEach(x=>EXS.push(x.k))}catch(e){}}
const _ss=syncSubjects;syncSubjects=function(){const r=_ss.apply(this,arguments);syncEx();return r};
const _ip=isPause;isPause=function(d){return _ip(d)||rest().includes(new Date(d+'T12:00:00').getDay())};
/* tâches récurrentes gérées */
function build(){const s=S.set,r=R(),rs=rest(),keep={};
  (S.tasks||[]).forEach(t=>{if(t.mg==='rhythm')keep[t.id]=t});S.tasks=(S.tasks||[]).filter(t=>t.mg!=='rhythm');
  const today=TODAY();
  const mk=(id,t,days,est)=>{days=days.filter(d=>!rs.includes(d));if(!days.length)return;const o=keep[id]||{};
    S.tasks.push(newTask({id,mg:'rhythm',t,cat:'Études',date:o.date||today,est,rec:{f:'weekly',every:1,end:'',days},rd:o.rd||{},skip:o.skip||[]}))};
  (S.subjects||[]).forEach(x=>{if(x.exo!==false&&(x.exoDays||[]).length)mk('rx_'+x.k,'Exercices : '+x.name+' ('+(r.exoN||2)+')',x.exoDays,(r.exoN||2)*20)});
  if((r.fc||0)>0)mk('rx_fc','Flashcards : '+r.fc+' cartes',[0,1,2,3,4,5,6],Math.max(5,Math.round(r.fc/2)));
  syncEx()}
window.rhythmApply=function(label){const f=()=>build();if(label)mut(f,label);else{f();try{persist()}catch(e){}}};
/* à la première ouverture après le questionnaire */
const _r0=render;render=function(){try{if(S&&S.set&&S.set.rhythm&&S.set.rhythm.fresh){delete S.set.rhythm.fresh;rhythmApply()}}catch(e){}return _r0.apply(this,arguments)};
try{syncEx()}catch(e){}
/* actions */
ACT.rxrest=function(el){const d=+el.dataset.d;mut(()=>{const a=(S.set.rest||[]).slice(),i=a.indexOf(d);if(i<0){if(a.length>=6)return;a.push(d)}else a.splice(i,1);S.set.rest=a;build()},'Jours de repos')};
ACT.rxfc=function(el){mut(()=>{R().fc=+el.dataset.v;build()},'Flashcards par jour')};
ACT.rxn=function(el){mut(()=>{R().exoN=+el.dataset.v;build()},'Exercices par séance')};
ACT.rxday=function(el){const k=el.dataset.k,d=+el.dataset.d;mut(()=>{const x=(S.subjects||[]).find(q=>q.k===k);if(!x)return;const a=(x.exoDays||[]).slice(),i=a.indexOf(d);if(i<0)a.push(d);else a.splice(i,1);x.exoDays=a;x.exo=a.length>0;build()},'Exercices par matière')};
ACT.rxnone=function(el){const k=el.dataset.k;mut(()=>{const x=(S.subjects||[]).find(q=>q.k===k);if(!x)return;if(x.exo===false||!(x.exoDays||[]).length){x.exo=true;x.exoDays=[2,6].filter(d=>!rest().includes(d))}else{x.exo=false;x.exoDays=[]}build()},'Exercices par matière')};
/* carte dans Paramètres */
function card(){const r=R(),rs=rest(),subs=S.subjects||[];
  const chip=(on,a,attrs,txt)=>'<button type="button" class="chp" data-a="'+a+'" '+attrs+' aria-pressed="'+(on?'true':'false')+'">'+txt+'</button>';
  let h='<div class="card lk-card rxc" id="rxcard"><h2>Mon rythme</h2><div class="sm mut">Règle ce que l’appli prévoit pour toi. Rien n’est imposé : tu peux tout mettre à « aucun ». Les changements se voient tout de suite dans le calendrier, « À faire aujourd’hui » et les statistiques.</div>';
  h+='<div style="margin-top:12px"><b>Jours de repos</b><div class="sm mut">Aucun chapitre ni exercice n’est prévu ces jours-là.</div><div class="chips">'+WD.map(([d,l,n])=>chip(rs.includes(d),'rxrest','data-d="'+d+'" aria-label="'+n+'"',l)).join('')+'</div></div>';
  h+='<div><b>Flashcards par jour</b><div class="chips">'+[0,10,20,30,40,50].map(n=>chip((r.fc||0)===n,'rxfc','data-v="'+n+'"',n?String(n):'Aucune')).join('')+'</div></div>';
  h+='<div><b>Exercices par séance</b><div class="chips">'+[1,2,3,4,5,6].map(n=>chip((r.exoN||2)===n,'rxn','data-v="'+n+'"',String(n))).join('')+'</div></div>';
  h+='<div><b>Exercices par matière</b><div class="sm mut">Choisis les jours où tu fais des exercices dans chaque matière, ou « Aucun ».</div>';
  if(!subs.length)h+='<div class="mut sm" style="margin-top:8px">Ajoute d’abord des matières dans Études.</div>';
  subs.forEach(x=>{const none=x.exo===false||!(x.exoDays||[]).length;h+='<div class="rxs"><b>'+esc(x.name)+'</b><div class="chips" style="margin-bottom:0">'+chip(none,'rxnone','data-k="'+x.k+'"','Aucun')+WD.map(([d,l,n])=>chip(!none&&(x.exoDays||[]).includes(d),'rxday','data-k="'+x.k+'" data-d="'+d+'" aria-label="'+esc(x.name)+' : '+n+'"',l)).join('')+'</div></div>'});
  return h+'</div></div>'}
const _r=render;render=function(){const r=_r.apply(this,arguments);try{if(__getView()==='set'){const m=document.querySelector('.main');if(m&&!m.querySelector('#rxcard')){const c=m.querySelector('.card');if(c)c.insertAdjacentHTML('afterend',card())}}}catch(e){}return r};
})();

/* ---------- menu contextuel : appui long, clic droit, touche Menu, bouton ⋯ ---------- */
(function(){
const css='#ctxm{position:fixed;z-index:10050;min-width:200px;max-width:min(300px,92vw);padding:6px;border-radius:16px;background:color-mix(in srgb,var(--bg2) 72%,transparent);-webkit-backdrop-filter:blur(22px) saturate(1.3);backdrop-filter:blur(22px) saturate(1.3);border:1px solid color-mix(in srgb,var(--fg) 14%,transparent);box-shadow:0 12px 36px rgba(0,0,0,.28);color:var(--fg);font:15px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;animation:ctxin .16s cubic-bezier(.2,.8,.2,1) both}#ctxm.out{animation:ctxout .12s ease-in both;pointer-events:none}@keyframes ctxin{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}@keyframes ctxout{to{opacity:0;transform:scale(.97)}}#ctxm button{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:0 12px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}#ctxm button:hover,#ctxm button:focus-visible{background:color-mix(in srgb,var(--fg) 10%,transparent);outline:none}#ctxm button.bad{color:#ff6b62}#ctxm button[disabled]{opacity:.35;cursor:default}#ctxm hr{border:0;border-top:1px solid color-mix(in srgb,var(--fg) 10%,transparent);margin:4px 6px}#ctxm .ct{padding:6px 12px 2px;font-size:12px;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ctxhid{display:none!important}.ctxdots{flex:none;min-width:36px;min-height:36px;border-radius:999px;border:0;background:none;color:inherit;opacity:.55;font-size:18px;line-height:1;cursor:pointer;transition:opacity .15s,background .15s}.ctxdots:hover,.ctxdots:focus-visible{opacity:1;background:color-mix(in srgb,var(--fg) 10%,transparent)}[data-ctxrow],.side .nav{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}@media(prefers-reduced-motion:reduce){#ctxm,#ctxm.out{animation:none}}';
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
let menu=null,lastF=null;
function onOut(e){if(menu&&!menu.contains(e.target))close()}
function onKey(e){if(!menu)return;const b=[...menu.querySelectorAll('button:not([disabled])')],i=b.indexOf(document.activeElement);
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
  else if(e.key==='ArrowDown'){e.preventDefault();(b[(i+1)%b.length]||b[0]).focus()}
  else if(e.key==='ArrowUp'){e.preventDefault();(b[(i-1+b.length)%b.length]||b[0]).focus()}
  else if(e.key==='Tab'){e.preventDefault();close()}}
function close(){if(!menu)return;const m=menu;menu=null;m.classList.add('out');setTimeout(()=>m.remove(),130);document.removeEventListener('pointerdown',onOut,true);document.removeEventListener('keydown',onKey,true);window.removeEventListener('scroll',close,true);window.removeEventListener('resize',close);if(lastF&&lastF.isConnected&&lastF.focus)try{lastF.focus({preventScroll:true})}catch(e){}}
window.ctxClose=close;
window.ctxOpen=function(x,y,items,title){close();if(!items||!items.length)return;lastF=document.activeElement;
  const m=document.createElement('div');m.id='ctxm';m.setAttribute('role','menu');
  m.innerHTML=(title?'<div class="ct">'+esc(title)+'</div>':'')+items.map((it,i)=>it==='-'?'<hr>':'<button type="button" role="menuitem" data-i="'+i+'" class="'+(it.bad?'bad':'')+'" '+(it.off?'disabled':'')+'>'+esc(it.t)+'</button>').join('');
  document.body.appendChild(m);menu=m;
  const r=m.getBoundingClientRect(),W=innerWidth,H=innerHeight;let L=Math.min(Math.max(8,x),W-r.width-8),T=y+6;if(T+r.height>H-8)T=Math.max(8,y-r.height-6);
  m.style.left=L+'px';m.style.top=T+'px';m.style.transformOrigin=(x<L+r.width/2?'left':'right')+' '+(T>y?'top':'bottom');
  m.addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b||b.disabled)return;e.stopPropagation();const it=items[+b.dataset.i];const f=lastF;close();if(it&&it.fn){lastF=null;setTimeout(()=>{try{it.fn()}catch(err){console.error(err)}},60)}});
  document.addEventListener('pointerdown',onOut,true);document.addEventListener('keydown',onKey,true);window.addEventListener('scroll',close,true);window.addEventListener('resize',close);
  try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}
  const f=m.querySelector('button:not([disabled])');if(f&&lastF&&lastF.matches&&lastF.matches('.ctxdots,:focus-visible'))f.focus({preventScroll:true})};
/* ---- lignes : boutons répétés → ⋯ ---- */
const DEL='[data-a^=del],[data-a=rmch],[data-a=unplan]';
const lab=b=>{const t=(b.getAttribute('aria-label')||b.title||b.textContent||'').trim();return t||'Supprimer'};
function findRow(p){let e=p;for(let i=0;i<6&&e&&e.parentElement&&!e.matches('.main');i++,e=e.parentElement){const par=e.parentElement;if(!par)break;const sib=[...par.children].filter(c=>c.tagName===e.tagName&&c.className===e.className);if(sib.length>=2)return e}return p}
function rowItems(row){const items=[];
  row.querySelectorAll('[data-a^=edit],[data-a=slots],[data-a=movech],[data-a=renamech]').forEach(b=>{if(b.closest('dialog,#modal'))return;const t=(b.getAttribute('aria-label')||b.title||b.textContent||'').trim()||'Modifier';if(t.length<40)items.push({t,fn:()=>b.click()})});
  const dels=[...row.querySelectorAll('.ctxhid')];if(dels.length&&items.length)items.push('-');
  dels.forEach(b=>items.push({t:lab(b).replace(/^Supprimer la matière.*/,'Supprimer la matière').replace(/ ?«.*$/,''),bad:1,fn:()=>b.click()}));
  return items}
function scan(){const main=document.querySelector('.main');if(!main)return;
  main.querySelectorAll('.ctxdots').forEach(b=>b.remove());main.querySelectorAll('[data-ctxrow]').forEach(r=>r.removeAttribute('data-ctxrow'));main.querySelectorAll('.ctxhid').forEach(b=>b.classList.remove('ctxhid'));
  const all=[...main.querySelectorAll(DEL)].filter(b=>!b.closest('dialog,#modal,#tour'));const cnt={};all.forEach(b=>cnt[b.dataset.a]=(cnt[b.dataset.a]||0)+1);
  const groups=new Map();all.filter(b=>cnt[b.dataset.a]>=2).forEach(b=>{const p=b.parentElement;if(!groups.has(p))groups.set(p,[]);groups.get(p).push(b)});
  groups.forEach((btns,p)=>{const row=findRow(p);btns.forEach(b=>b.classList.add('ctxhid'));
    const d=document.createElement('button');d.type='button';d.className='ctxdots';d.textContent='⋯';d.setAttribute('aria-label','Actions');d.setAttribute('aria-haspopup','menu');btns[0].insertAdjacentElement('beforebegin',d);row.setAttribute('data-ctxrow','1')});tagFol(main)}
/* ---- barre latérale : monter, descendre, renommer, masquer ---- */
const SUB=b=>b.classList.contains('sub');
function blocks(){const side=document.querySelector('.side');if(!side)return[];const out=[];let cur=null;
  [...side.children].forEach(c=>{if(!c.classList||!c.classList.contains('nav')){cur=null;return}
    if(SUB(c)&&cur){cur.els.push(c);return}
    const v=c.dataset.v;if(!v||['set','newspace','undo','acct'].includes(v)||c.dataset.a==='newspace'){cur=null;return}
    cur={id:v,els:[c]};out.push(cur)});return out}
function applyNav(){const side=document.querySelector('.side');if(!side||!S||!S.set)return;const o=S.set.navOrder||[],nm=S.set.navNames||{},so=S.set.navSub||{};
  const bl=blocks();if(bl.length&&o.length){const first=bl[0].els[0],ref=first.previousSibling,mov=bl.slice().sort((a,b)=>{const x=o.indexOf(a.id),y=o.indexOf(b.id);return (x<0?999:x)-(y<0?999:y)});
    const anchor=bl[bl.length-1].els[bl[bl.length-1].els.length-1].nextSibling;mov.forEach(b=>b.els.forEach(e=>side.insertBefore(e,anchor)))}
  bl.forEach(b=>{const subs=b.els.filter(SUB);const l=so[b.id];if(l&&l.length>1){const ord=subs.slice().sort((p,q)=>{const x=l.indexOf(p.dataset.v),y=l.indexOf(q.dataset.v);return (x<0?999:x)-(y<0?999:y)});const anchor=subs[subs.length-1].nextSibling;ord.forEach(e=>side.insertBefore(e,anchor))}});
  side.querySelectorAll('.nav[data-v]').forEach(e=>{const n=nm[e.dataset.v];if(!n)return;const sp=e.querySelector('span');if(sp)sp.textContent=n;e.setAttribute('title',n)})}
function navItems(btn){const v=btn.dataset.v,isSub=SUB(btn),bl=blocks();const items=[];
  const mv=(dir)=>mutNav(()=>{if(isSub){const b=bl.find(x=>x.els.includes(btn));if(!b)return;const subs=b.els.filter(SUB).map(e=>e.dataset.v),i=subs.indexOf(v),j=i+dir;if(j<0||j>=subs.length)return;[subs[i],subs[j]]=[subs[j],subs[i]];(S.set.navSub=S.set.navSub||{})[b.id]=subs}else{const ids=bl.map(x=>x.id),i=ids.indexOf(v),j=i+dir;if(i<0||j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];S.set.navOrder=ids}},'Ordre du menu');
  let canUp=true,canDown=true;
  if(isSub){const b=bl.find(x=>x.els.includes(btn));const subs=b?b.els.filter(SUB).map(e=>e.dataset.v):[];const i=subs.indexOf(v);canUp=i>0;canDown=i>=0&&i<subs.length-1}
  else{const ids=bl.map(x=>x.id),i=ids.indexOf(v);canUp=i>0;canDown=i>=0&&i<ids.length-1}
  items.push({t:'Monter',off:!canUp,fn:()=>mv(-1)});items.push({t:'Descendre',off:!canDown,fn:()=>mv(1)});
  items.push({t:'Renommer',fn:()=>renameNav(v,(btn.querySelector('span')||btn).textContent.trim())});
  if((S.set.navNames||{})[v])items.push({t:'Rétablir le nom d’origine',fn:()=>mutNav(()=>{delete S.set.navNames[v]},'Nom du menu')});
  if(isSub&&v!=='etu'&&window.NAVG)items.push('-'),items.push({t:'Masquer cette page',bad:1,fn:()=>mutNav(()=>{(S.set.hide=S.set.hide||[]).includes(v)||S.set.hide.push(v)},'Page masquée')});
  if(S.set.navOrder||S.set.navSub)items.push('-'),items.push({t:'Réinitialiser l’ordre du menu',fn:()=>mutNav(()=>{delete S.set.navOrder;delete S.set.navSub},'Ordre du menu')});
  return items}
function mutNav(fn,label){mut(fn,label)}
function renameNav(v,cur){const d=dlg('<h2 style="margin-top:0">Renommer</h2><input id="rnin" value="'+esc(cur)+'" maxlength="30" aria-label="Nouveau nom" style="width:100%"><div class="row" style="margin-top:12px"><button class="btn pri" data-a="rnok" data-v="'+esc(v)+'">Enregistrer</button></div>');setTimeout(()=>{const i=d.querySelector('#rnin');if(i){i.focus();i.select()}},50)}
ACT.rnok=function(el){const i=document.getElementById('rnin'),n=(i&&i.value||'').trim().slice(0,30);document.querySelectorAll('dialog[open]').forEach(d=>d.close());if(!n)return;mut(()=>{(S.set.navNames=S.set.navNames||{})[el.dataset.v]=n},'Nom du menu')};
/* ---- dossiers : menu d’appui long + glisser-déposer (souris) ---- */
function folArr(ref){const p=ref.split('|');if(p[0]==='sp')return (S.spDirs&&S.spDirs[p[1]])||null;if(p[0]==='ex')return (S.folders&&S.folders[p[1]])||null;return null}
function tagFol(main){main.querySelectorAll('[data-fol]').forEach(e=>{e.removeAttribute('data-fol');e.removeAttribute('data-folid')});
  main.querySelectorAll('button.card[onclick]').forEach(e=>{const o=e.getAttribute('onclick')||'';let m=o.match(/^spDir\('(\w+)','([^']+)'\)$/),ref=null,id=null;
    if(m){ref='sp|'+m[1];id=m[2]}else if((m=o.match(/^exOpen\('(D:[^']+)'\)$/))&&typeof exSub!=='undefined'&&exSub){ref='ex|'+exSub;id=m[1]}
    if(ref&&folArr(ref)){e.setAttribute('data-fol',ref);e.setAttribute('data-folid',id)}})}
function folMove(el,dir){const ref=el.dataset.fol,id=el.dataset.folid;mut(()=>{const a=folArr(ref),i=a.findIndex(x=>x.id===id),j=i+dir;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]]},'Dossier déplacé')}
function folItems(el){const ref=el.dataset.fol,id=el.dataset.folid,a=folArr(ref)||[],i=a.findIndex(x=>x.id===id),it=a[i];if(!it)return[];
  return [{t:'Ouvrir',fn:()=>el.click()},{t:'Renommer',fn:()=>folRename(ref,id,it.n)},'-',
   {t:'Monter',off:i<=0,fn:()=>folMove(el,-1)},{t:'Descendre',off:i>=a.length-1,fn:()=>folMove(el,1)},'-',
   {t:'Supprimer le dossier',bad:1,fn:async()=>{if(!await confirmDlg('Supprimer le dossier « '+it.n+' » ?','Tu pourras annuler juste après avec Annuler.'))return;mut(()=>{const arr=folArr(ref),k=arr.findIndex(x=>x.id===id);if(k>=0)arr.splice(k,1)},'Dossier supprimé')}}]}
function folRename(ref,id,cur){const d=dlg('<h2 style="margin-top:0">Renommer le dossier</h2><input id="folin" value="'+esc(cur)+'" maxlength="60" aria-label="Nouveau nom" style="width:100%"><div class="row" style="margin-top:12px"><button class="btn pri" data-a="folok" data-ref="'+esc(ref)+'" data-id="'+esc(id)+'">Enregistrer</button></div>');setTimeout(()=>{const i=d.querySelector('#folin');i&&(i.focus(),i.select())},50)}
ACT.folok=function(el){const i=document.getElementById('folin'),n=(i&&i.value||'').trim().slice(0,60);document.querySelectorAll('dialog[open]').forEach(d=>d.close());if(!n)return;mut(()=>{const x=(folArr(el.dataset.ref)||[]).find(y=>y.id===el.dataset.id);if(x)x.n=n},'Dossier renommé')};
(function(){let drag=null;
  document.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button>0)return;const t=e.target.closest&&e.target.closest('[data-fol]');if(t)t.setAttribute('draggable','true')},true);
  document.addEventListener('dragstart',e=>{const t=e.target.closest&&e.target.closest('[data-fol]');if(!t){return}drag=t;try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',t.dataset.folid)}catch(_){}requestAnimationFrame(()=>t.style.opacity='.45')});
  document.addEventListener('dragover',e=>{if(!drag)return;const t=e.target.closest&&e.target.closest('[data-fol]');if(t&&t!==drag&&t.dataset.fol===drag.dataset.fol){e.preventDefault();document.querySelectorAll('[data-folover]').forEach(x=>x.removeAttribute('data-folover'));t.setAttribute('data-folover','1')}});
  document.addEventListener('drop',e=>{if(!drag)return;const t=e.target.closest&&e.target.closest('[data-fol]');if(t&&t!==drag&&t.dataset.fol===drag.dataset.fol){e.preventDefault();const ref=drag.dataset.fol,a=drag.dataset.folid,b=t.dataset.folid;mut(()=>{const arr=folArr(ref),i=arr.findIndex(x=>x.id===a),j=arr.findIndex(x=>x.id===b);if(i<0||j<0)return;const [m]=arr.splice(i,1);arr.splice(j,0,m)},'Dossier déplacé')}});
  document.addEventListener('dragend',()=>{if(drag){drag.style.opacity='';drag.removeAttribute('draggable')}drag=null;document.querySelectorAll('[data-folover]').forEach(x=>x.removeAttribute('data-folover'))});
  const st=document.createElement('style');st.textContent='[data-folover]{outline:2px dashed var(--ac,currentColor);outline-offset:3px}[data-fol]{-webkit-touch-callout:none}';document.head.append(st)})();
/* ---- ouverture ---- */
function target(t){if(!t||!t.closest)return null;const n=t.closest('.side .nav[data-v]');if(n&&!['set','newspace','undo','acct'].includes(n.dataset.v)&&n.dataset.a!=='newspace')return {k:'nav',el:n};
  if(t.closest('[data-chid],[data-sjk]'))return null;  const f=t.closest('[data-fol]');if(f)return {k:'fol',el:f};const r=t.closest('[data-ctxrow]');if(r&&!t.closest('input,textarea,select,[contenteditable],dialog,#modal'))return {k:'row',el:r};return null}
function itemsFor(T){if(T.k==='nav')return navItems(T.el);if(T.k==='fol')return folItems(T.el);return rowItems(T.el)}
function titleFor(T){if(T.k==='nav')return (T.el.querySelector('span')||T.el).textContent.trim();return ''}
document.addEventListener('contextmenu',e=>{const T=target(e.target);if(!T)return;const it=itemsFor(T);if(!it.length)return;e.preventDefault();ctxOpen(e.clientX,e.clientY,it,titleFor(T))});
document.addEventListener('click',e=>{const d=e.target.closest&&e.target.closest('.ctxdots');if(!d)return;e.preventDefault();e.stopPropagation();const row=d.closest('[data-ctxrow]');if(!row)return;const r=d.getBoundingClientRect();ctxOpen(r.left,r.bottom,rowItems(row),'')},true);
document.addEventListener('keydown',e=>{if(!(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')))return;const a=document.activeElement;const T=target(a);if(!T)return;const it=itemsFor(T);if(!it.length)return;e.preventDefault();const r=(a.closest&&a.closest('.ctxdots')?a:T.el).getBoundingClientRect();ctxOpen(r.left+8,r.bottom,it,titleFor(T))});
/* appui long (tactile, stylet) */
let lp=null,eat=0;
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||e.button>0)return;const T=target(e.target);if(!T)return;if(e.target.closest('[draggable=true]'))return;
  const x=e.clientX,y=e.clientY;lp={x,y,id:e.pointerId,t:setTimeout(()=>{if(!lp)return;const it=itemsFor(T);lp=null;if(!it.length)return;eat=Date.now()+700;ctxOpen(x,y,it,titleFor(T))},450)}},true);
document.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>8){clearTimeout(lp.t);lp=null}},true);
['pointerup','pointercancel','scroll'].forEach(n=>document.addEventListener(n,()=>{if(lp){clearTimeout(lp.t);lp=null}},true));
document.addEventListener('click',e=>{if(Date.now()<eat){e.preventDefault();e.stopPropagation()}},true);
const _r=render;render=function(){const r=_r.apply(this,arguments);try{close();applyNav();window.__pgDir=0;window.__pgPaint&&__pgPaint();scan()}catch(e){}return r};
})();


/* ---------- Routines et habitudes : menu dépliant (vue d'ensemble, sommeil, mes routines) ---------- */
(function(){
const zo=window.zoneOn;window.zoneOn=z=>z==='rout'?true:zo(z);
const css='.rvw{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-bottom:16px}.rvw .card{margin:0!important}.rvw .big{font-size:34px;font-weight:600;letter-spacing:-.01em;line-height:1.1}.rvw .lbl{font-size:13px;opacity:.65;margin-bottom:6px}.rvw .bar,.rtb .bar{height:8px;border-radius:99px;background:color-mix(in srgb,var(--fg) 10%,transparent);overflow:hidden;margin:6px 0}.rvw .bar i,.rtb .bar i{display:block;height:100%;border-radius:99px;background:var(--ac)}.rtb table{width:100%;border-collapse:collapse}.rtb td{padding:6px 0;font-size:14px;border-top:1px solid color-mix(in srgb,var(--fg) 8%,transparent)}.rtb td:last-child{text-align:right;opacity:.75;white-space:nowrap}';
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const days=n=>Array.from({length:n},(_,i)=>addD(TODAY(),i-n+1));
const planned=(r,d)=>routineOn(r,d),done=(r,d)=>routineDone(r,d);
function rate(rs,ds){let p=0,k=0;rs.forEach(r=>ds.forEach(d=>{if(planned(r,d)){p++;if(done(r,d))k++}}));return p?k/p:null}
function streak(r){let s=0;for(let i=0;i<400;i++){const x=addD(TODAY(),-i);if(!planned(r,x))continue;if(done(r,x))s++;else if(i>0||x!==TODAY())break;else continue}return s}
const pc=v=>v==null?'–':Math.round(v*100)+' %';
VIEWS.rout=function(){const rs=S.routines||[],t=TODAY();
  const head='<div class="top"><div><h1>Routines et habitudes</h1><div class="sub">Vue d’ensemble</div></div><div class="row"><button class="btn pri" data-a="newrout">+ Routine</button></div></div>';
  if(!rs.length)return head+'<div class="card"><div class="mut">Aucune routine pour l’instant.</div><p class="sm mut">Exemples : routine du matin, sport, boire de l’eau, soins de la peau ou des cheveux, relecture du soir. Crée-les avec « + Routine », puis suis-les ici.</p><div class="row" style="margin-top:8px"><button class="btn pri" data-a="newrout">Créer ma première routine</button><button class="btn" data-a="go" data-v="sleep">Suivre mon sommeil</button></div></div>';
  const today=rs.filter(r=>planned(r,t)),dn=today.filter(r=>done(r,t)).length;
  const w7=rate(rs,days(7)),w30=rate(rs,days(30));
  const bars=days(30).map(d=>{const p=rs.filter(r=>planned(r,d));return p.length?p.filter(r=>done(r,d)).length/p.length:null});
  const W=300,H=70,bw=W/30;
  const svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="'+H+'" role="img" aria-label="Taux de réalisation sur 30 jours">'+bars.map((v,i)=>v==null?'<rect x="'+(i*bw+1)+'" y="'+(H-3)+'" width="'+(bw-2)+'" height="3" rx="1.5" fill="currentColor" opacity=".15"/>':'<rect x="'+(i*bw+1)+'" y="'+(H-Math.max(3,v*H))+'" width="'+(bw-2)+'" height="'+Math.max(3,v*H)+'" rx="2" fill="var(--ac)" opacity="'+(.35+.65*v)+'"/>').join('')+'</svg>';
  const rows=rs.map(r=>({r,s:streak(r),a:rate([r],days(7)),b:rate([r],days(30))})).sort((x,y)=>y.s-x.s);
  const L=S.sleepLog||{},nights=days(7).map(d=>L[d]&&L[d].m?L[d].m:null).filter(x=>x!=null),avg=nights.length?nights.reduce((a,b)=>a+b,0)/nights.length:null;
  const sl=S.set&&S.set.sleep&&S.set.sleep.on;
  const hm=m=>Math.floor(m/60)+' h '+String(Math.round(m%60)).padStart(2,"0");
  return head+'<div class="rvw">'
   +'<div class="card"><div class="lbl">Aujourd’hui</div><div class="big">'+dn+' / '+today.length+'</div><div class="bar"><i style="width:'+(today.length?Math.round(dn/today.length*100):0)+'%"></i></div><div class="sm mut">'+(today.length?(dn===today.length?'Tout est fait.':(today.length-dn)+' routine(s) restante(s)'):'Aucune routine prévue aujourd’hui')+'</div></div>'
   +'<div class="card"><div class="lbl">7 derniers jours</div><div class="big">'+pc(w7)+'</div><div class="bar"><i style="width:'+Math.round((w7||0)*100)+'%"></i></div><div class="sm mut">Sur 30 jours : '+pc(w30)+'</div></div>'
   +'<div class="card"><div class="lbl">Meilleure série en cours</div><div class="big">'+(rows[0]?rows[0].s:0)+' j</div><div class="sm mut">'+(rows[0]&&rows[0].s?esc(rows[0].r.name):'Coche une routine pour lancer une série')+'</div></div>'
   +'<div class="card"><div class="lbl">Sommeil</div>'+(sl?'<div class="big">'+(avg==null?'–':hm(avg))+'</div><div class="sm mut">Moyenne sur 7 nuits</div>':'<div class="sm mut">Le suivi est désactivé.</div>')+'<div class="row" style="margin-top:8px"><button class="btn sm" data-a="go" data-v="sleep">Ouvrir le sommeil</button></div></div>'
   +'</div>'
   +'<div class="card" style="margin-bottom:16px"><h2 style="margin-top:0">30 derniers jours</h2>'+svg+'<div class="tiny mut">Part des routines prévues qui ont été faites, jour par jour.</div></div>'
   +'<div class="card rtb"><h2 style="margin-top:0">Par routine</h2><table><tbody>'+rows.map(x=>'<tr><td>'+esc(x.r.name)+'<div class="bar"><i style="width:'+Math.round((x.b||0)*100)+'%"></i></div></td><td>série '+x.s+' j<br>7 j : '+pc(x.a)+' · 30 j : '+pc(x.b)+'</td></tr>').join('')+'</tbody></table><div class="row" style="margin-top:10px"><button class="btn" data-a="go" data-v="routs">Gérer mes routines</button></div></div>'};
VIEWS.routs=function(){return vRout().replace('<h1>Routines et habitudes</h1>','<h1>Mes routines</h1>')};
})();

/* ---------- verre sans flou de fond sur les grandes surfaces : le flou d'un dégradé sombre recrée des stries (marches de 1 niveau) ---------- */
(function(){const st=document.createElement('style');st.textContent='.dpager,.side,.card,.lk-card,.brand,.dpage{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}';document.head.appendChild(st)})();

/* ---------- nouveau chapitre : toujours rattaché à une matière (existante ou créée sur place) ---------- */
(function(){
const subs=()=>((typeof S!=='undefined'&&S&&S.subjects)||[]).filter(x=>x&&x.k&&x.name);
const COLS=['#5e8bff','#e5484d','#30a46c','#f08a24','#8e4ec6','#d6409f','#12a594','#ffb224'];
function ncOpen(o){o=o||{};const L=subs(),none=!L.length,pre=o.sk&&L.some(x=>x.k===o.sk)?o.sk:(L[0]&&L[0].k)||'__new';
  const d=dlg('<h2 style="margin-top:0">Nouveau chapitre</h2><p class="mut" style="margin-top:0">Un chapitre appartient toujours à une matière : il apparaîtra ensuite dans Études, le planning, le calendrier et les flashcards.</p>'
   +'<label class="mut">Titre du chapitre</label><input id="nct" value="'+esc(o.t||'')+'" maxlength="80" style="width:100%;padding:10px;margin:4px 0 12px" autocomplete="off">'
   +'<label class="mut">Matière</label><select id="ncs" style="width:100%;padding:10px;margin:4px 0 12px">'+L.map(x=>'<option value="'+esc(x.k)+'"'+(x.k===pre?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'<option value="__new"'+(pre==='__new'?' selected':'')+'>＋ Créer une nouvelle matière…</option></select>'
   +'<div id="ncnew" style="display:'+(pre==='__new'?'block':'none')+'">'+(none?'<p class="mut">Tu n’as pas encore de matière : crée la première ici.</p>':'')+'<label class="mut">Nom de la nouvelle matière</label><input id="ncn" maxlength="40" style="width:100%;padding:10px;margin:4px 0 8px" autocomplete="off"><label class="mut">Couleur</label> <input id="ncc" type="color" value="'+COLS[L.length%COLS.length]+'" style="vertical-align:middle;margin:4px 0 12px"></div>'
   +(o.date!==undefined?'<label class="mut">Date prévue (facultatif)</label><input id="ncd" type="date" value="'+esc(o.date||'')+'" style="width:100%;padding:10px;margin:4px 0 12px">':'')
   +'<div class="row" style="margin-top:8px"><button class="btn pri" data-a="ncok">Créer le chapitre</button></div>');
  window.__nc=o;
  setTimeout(()=>{const s=d.querySelector('#ncs');s&&s.addEventListener('change',()=>{d.querySelector('#ncnew').style.display=s.value==='__new'?'block':'none'});const t=d.querySelector('#nct');t&&t.focus()},60)}
ACT.ncok=function(){const q=id=>document.getElementById(id),t=(q('nct').value||'').trim();let sk=q('ncs').value;const o=window.__nc||{};
  if(!t){toast('Donne un titre au chapitre');return}
  let nn='',col='';if(sk==='__new'){nn=(q('ncn').value||'').trim();col=q('ncc').value||COLS[0];if(!nn){toast('Donne un nom à la nouvelle matière');return}
    if(Object.values(SUBJ).some(v=>v.toLowerCase()===nn.toLowerCase())){toast('Cette matière existe déjà : choisis-la dans la liste');return}}
  const dt=q('ncd')?q('ncd').value:(o.date||'');const id='C'+uid();let sname='';
  document.querySelectorAll('dialog[open]').forEach(x=>x.close());
  mut(()=>{if(sk==='__new'){sk='m'+uid();(S.subjects=S.subjects||[]).push({k:sk,name:nn,col});S.set.colors[sk]=col;syncSubjects()}
    sname=SUBJ[sk]||'';const c={id,s:SK2G[sk]||sk,n:0,t,o:'',th:'',res:[],custom:1,ord:9999+S.custom.length};S.custom.push(c);CHS[id]=c;cst(id).s=sk;if(dt)cst(id).d=dt},'Nouveau chapitre');
  ankiCh=id;try{toast('Chapitre créé dans « '+(SUBJ[sk]||sname)+' »')}catch(e){}if(o.after)try{o.after(id)}catch(e){}};
window.__ncOpen=ncOpen;
ACT.newch=function(){ncOpen({})};
if(window.__imp)window.__imp.newch=function(){ncOpen({after:id=>{ankiCh=id;try{render()}catch(e){}}})};
const _ae=window.addEco;window.addEco=function(b,d){const sl=b&&b.previousElementSibling,sk=sl&&sl.value,t=sl&&sl.previousElementSibling&&sl.previousElementSibling.value.trim();ncOpen({t:t||'',sk,date:d||''})};
})();
window.__start();

/* la semaine suit la hauteur de la fenêtre */
(function(){let t,pw=innerWidth;window.__stableH=innerHeight;addEventListener('resize',()=>{if(innerWidth===pw&&Math.abs(innerHeight-window.__stableH)<170)return;pw=innerWidth;window.__stableH=innerHeight;clearTimeout(t);t=setTimeout(()=>{try{const c=(tab||{}).cal;if(__getView()==='cal'&&c&&c.mode==='week'){const hp=Math.max(26,Math.min(48,Math.floor((window.__stableH-340)/16)));if(hp!==window.__calHP)render()}}catch(e){}},200)})})();

/* ---------- chapitres : appui long, clic droit ou ⋯ → ouvrir, renommer, changer de matière, déplacer, supprimer ---------- */
(function(){
const ok=id=>id&&typeof CHS!=='undefined'&&CHS[id];
function tag(){const m=document.querySelector('.main');if(!m)return;
  m.querySelectorAll('[data-chid]').forEach(e=>e.removeAttribute('data-chid'));
  const put=(row,id)=>{if(row&&ok(id)&&!row.hasAttribute('data-ctxrow')&&!row.closest('dialog,#modal'))row.setAttribute('data-chid',id)};
  m.querySelectorAll('[data-a=fiche][data-id],[data-a=togc][data-id]').forEach(b=>put(b.closest('.li')||b,b.dataset.id));
  m.querySelectorAll('button.card[onclick^="exOpen(\'"]').forEach(b=>{const x=(b.getAttribute('onclick').match(/exOpen\('([^']+)'/)||[])[1];if(x&&!/^D:/.test(x))put(b,x)});
  /* petit « ⋯ » discret : montre qu'il y a des actions (appui long ou clic) */
  m.querySelectorAll('[data-chid]').forEach(r=>{if(r.querySelector(':scope>.chdots')||r.closest('[data-chid]')!==r||r.matches('.chip'))return;const d=document.createElement('span');d.className='chdots';d.setAttribute('role','button');d.setAttribute('tabindex','0');d.setAttribute('aria-label','Actions sur le chapitre');d.textContent='⋯';r.append(d)});
  m.querySelectorAll('[data-drag]').forEach(h=>put(h.parentElement,h.dataset.drag));
  m.querySelectorAll('button.stk[onclick^="fcOpen("]').forEach(b=>{const x=(b.getAttribute('onclick').match(/fcOpen\('([^']+)'/)||[])[1];put(b.closest('.stack')||b,x)})}
function subjDlg(id){const L=(S.subjects||[]).filter(x=>x&&x.k);const cur=chSubjKey(id);
  const d=dlg('<h2 style="margin-top:0">Changer de matière</h2><p class="mut">'+esc(chTitle(id))+'</p><select id="chsj" style="width:100%;padding:10px">'+L.map(x=>'<option value="'+esc(x.k)+'"'+(x.k===cur?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select><div class="row" style="margin-top:12px"><button class="btn pri" id="chsjok">Enregistrer</button></div>');
  d.querySelector('#chsjok').onclick=()=>{const sk=d.querySelector('#chsj').value;d.close();if(!sk||sk===cur)return;
    mut(()=>{cst(id).s=sk;if(CHS[id].custom)CHS[id].s=SK2G[sk]||sk},'Chapitre déplacé vers '+(SUBJ[sk]||''));toast('Chapitre rangé dans « '+(SUBJ[sk]||'')+' »','undo')}}
function renDlg(id){const d=dlg('<h2 style="margin-top:0">Renommer le chapitre</h2><input id="chrn" value="'+esc(chTitle(id))+'" maxlength="80" style="width:100%;padding:10px" aria-label="Nouveau titre"><div class="row" style="margin-top:12px"><button class="btn pri" id="chrnok">Enregistrer</button></div>');
  const i=d.querySelector('#chrn');setTimeout(()=>{i.focus();i.select()},50);
  const go=()=>{const n=(i.value||'').trim().slice(0,80);d.close();if(!n||n===chTitle(id))return;mut(()=>{cst(id).t=n;if(CHS[id].custom)CHS[id].t=n},'Chapitre renommé')};
  d.querySelector('#chrnok').onclick=go;i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go()}})}
async function del(id){const t=chTitle(id);if(!await confirmDlg('Supprimer le chapitre « '+t+' » ?','Ses cartes et fichiers ne seront plus visibles. Tu pourras annuler juste après avec Annuler.'))return;
  mut(()=>{if(CHS[id].custom){S.custom=S.custom.filter(c=>c.id!==id);delete CHS[id];delete S.cs[id]}else cst(id).rm=1},'Chapitre supprimé');if(window.ankiCh===id)ankiCh='';toast('Chapitre supprimé','undo')}
function items(id){const done=isDone(id);return [
  {t:'Ouvrir la fiche',fn:()=>openFiche(id)},
  {t:'Renommer',fn:()=>renDlg(id)},
  {t:'Changer de matière',fn:()=>subjDlg(id)},
  {t:'Déplacer à une autre date',fn:()=>openModal('move',{id})},
  {t:done?'Marquer à refaire':'Marquer comme terminé',fn:()=>{mut(()=>toggleStage(id,'c'),(done?'Décoché ':'Terminé ')+chCode(id))}},
  {t:'Créer des flashcards',fn:()=>ankiGo(id)},'-',
  {t:'Supprimer le chapitre',bad:1,fn:()=>del(id)}]}
window.__chItems=items;
const at=t=>t&&t.closest&&!t.closest('input,textarea,select,dialog,#modal,[data-drag]:not([data-chid])')?t.closest('[data-chid]'):null;
document.addEventListener('click',e=>{const d=e.target.closest&&e.target.closest('.chdots,.sjdots');if(!d)return;e.preventDefault();e.stopPropagation();const r=d.getBoundingClientRect();
  const c=d.closest('[data-chid]'),sj=d.closest('[data-sjk]');if(d.classList.contains('sjdots')&&sj)ctxOpen(r.left,r.bottom,window.__subjItems(sj.dataset.sjk),SUBJ[sj.dataset.sjk]||'');else if(c)ctxOpen(r.left,r.bottom,items(c.dataset.chid),chTitle(c.dataset.chid))},true);
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('.chdots,.sjdots')){e.preventDefault();e.target.click()}},true);
document.addEventListener('contextmenu',e=>{const r=at(e.target);if(!r)return;e.preventDefault();e.stopPropagation();ctxOpen(e.clientX,e.clientY,items(r.dataset.chid),chTitle(r.dataset.chid))},true);
let lp=null,eat=0;
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||e.button>0)return;const r=at(e.target);if(!r)return;const x=e.clientX,y=e.clientY;
  lp={x,y,t:setTimeout(()=>{lp=null;if(r.matches('[data-drag]'))try{window.dispatchEvent(new PointerEvent('pointercancel',{pointerId:e.pointerId}))}catch(_){}r.classList.add('chpress');setTimeout(()=>r.classList.remove('chpress'),250);eat=Date.now()+700;ctxOpen(x,y,items(r.dataset.chid),chTitle(r.dataset.chid))},450)}},true);
document.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>8){clearTimeout(lp.t);lp=null}},true);
['pointerup','pointercancel','scroll'].forEach(n=>document.addEventListener(n,()=>{if(lp){clearTimeout(lp.t);lp=null}},true));
document.addEventListener('click',e=>{if(Date.now()<eat){e.preventDefault();e.stopPropagation()}},true);
document.addEventListener('keydown',e=>{if(!(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')))return;const r=at(document.activeElement);if(!r)return;e.preventDefault();e.stopPropagation();const b=r.getBoundingClientRect();ctxOpen(b.left+8,b.bottom,items(r.dataset.chid),chTitle(r.dataset.chid))},true);
const st=document.createElement('style');st.textContent='.chdots,.sjdots{display:inline-grid;place-items:center;min-width:32px;height:32px;margin-left:auto;border-radius:16px;color:var(--fg3);font-size:18px;line-height:1;cursor:pointer;flex:none}.chdots:hover,.sjdots:hover{background:color-mix(in srgb,var(--fg) 8%,transparent);color:var(--fg)}button.card[data-chid],.pj[data-sjk],.stack[data-chid]{position:relative}button.card>.chdots,.pj>.sjdots,.stack>.chdots{position:absolute;top:8px;right:8px}[data-chid]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}[data-chid] input,[data-chid] textarea{-webkit-user-select:text;user-select:text}[data-chid]{transition:transform .2s cubic-bezier(.2,.8,.2,1)}[data-chid].chpress{transform:scale(.97)}@media(prefers-reduced-motion:reduce){[data-chid]{transition:none}}';document.head.append(st);
const _r=render;render=function(){const x=_r.apply(this,arguments);try{tag()}catch(e){}return x};
try{tag()}catch(e){}
})();

/* ---------- Objectifs : catégories et filtres (onglet principal) ---------- */
(function(){
const BASE=['Études','Concours et examens','Santé','Sport','Perso','Pro','Finances','Autre'];
const catOf=g=>g.cat||'Études';
window.GOALCATS=BASE;
Object.defineProperty(window,'GOALCATS',{configurable:true,get(){const s=new Set(BASE);((typeof S!=='undefined'&&S&&S.goals)||[]).forEach(g=>s.add(catOf(g)));return [...s]}});
const gv=VIEWS.goals;
VIEWS.goals=function(){const T=tab.goals||(tab.goals={g:(S.goals[0]||{}).id||''});const fc=T.cat||'',fs=T.st||'';
  const all=S.goals||[];const keep=g=>(!fc||catOf(g)===fc)&&(!fs||(fs==='done'?!!g.done:!g.done));
  const L=all.filter(keep);const cats=[...new Set(all.map(catOf))];
  const chip=(on,a,v,l)=>'<button type="button" class="fchip'+(on?' on':'')+'" data-a="'+a+'" data-v="'+esc(v)+'" aria-pressed="'+on+'">'+esc(l)+'</button>';
  const bar='<div class="gfilt" role="group" aria-label="Filtrer les objectifs"><div class="chips">'+chip(!fc,'gcat','','Toutes ('+all.length+')')+cats.map(c=>chip(fc===c,'gcat',c,c+' ('+all.filter(g=>catOf(g)===c).length+')')).join('')+'</div>'
   +'<div class="chips">'+chip(!fs,'gst','','Tous')+chip(fs==='todo','gst','todo','En cours')+chip(fs==='done','gst','done','Atteints')+'</div></div>';
  if(!L.length){const h=gv.apply(this,arguments);const top=(h.match(/^<div class="top">[\s\S]*?<\/div><\/div>(?:<\/div>)?/)||[''])[0];
    return top+bar+'<div class="card"><p class="mut">Aucun objectif ne correspond à ces filtres.</p><div class="row" style="gap:8px"><button class="btn" data-a="gcat" data-v="">Retirer les filtres</button><button class="btn pri" data-a="newgoal">+ Objectif</button></div></div>'}
  const keepAll=S.goals;let h;
  if(!L.some(g=>g.id===T.g))T.g=L[0].id;
  try{S.goals=L;h=gv.apply(this,arguments)}finally{S.goals=keepAll}
  h=h.replace('<div class="tabs">',bar+'<div class="tabs">');
  const g=all.find(x=>x.id===T.g);
  if(g)h=h.replace(/(<span class="pill">priorité[^<]*<\/span>)/,'<span class="pill">'+esc(catOf(g))+'</span>$1');
  return h};
ACT.gcat=function(el){const T=tab.goals||(tab.goals={});T.cat=el.dataset.v||'';if(!el.dataset.v)T.st='';render()};
ACT.gst=function(el){const T=tab.goals||(tab.goals={});T.st=el.dataset.v||'';render()};
const st=document.createElement('style');st.textContent='.gfilt{display:flex;flex-direction:column;gap:8px;margin:0 0 14px}.gfilt .chips{display:flex;gap:6px;flex-wrap:wrap}.fchip{min-height:36px;padding:6px 14px;border-radius:999px;border:.5px solid var(--line);background:color-mix(in srgb,var(--fg) 6%,transparent);color:var(--fg2);font:inherit;font-size:14px;cursor:pointer;transition:background .18s,color .18s,transform .15s cubic-bezier(.2,.8,.2,1)}.fchip:active{transform:scale(.96)}.fchip.on{background:var(--ac);color:var(--onac);border-color:transparent}@media(prefers-reduced-motion:reduce){.fchip{transition:none}}';document.head.append(st);
})();

/* ---------- Modèles de routines et relecture du soir ---------- */
(function(){
const TPL=[
 {k:'soir',name:'Relecture du soir',time:'20:30',freq:'daily',days:[],steps:['Relire les cours du jour','Revoir les flashcards du jour','Noter ce qui bloque','Préparer la liste de demain'],d:'Chaque soir, relis ce que tu as travaillé dans la journée.'},
 {k:'matin',name:'Routine du matin',time:'07:00',freq:'daily',days:[],steps:['Se lever sans écran','Boire un verre d’eau','Regarder le programme du jour'],d:'Bien démarrer la journée.'},
 {k:'eau',name:'Boire de l’eau',time:'09:00',freq:'daily',days:[],steps:['Matin : 2 verres','Midi : 2 verres','Après-midi : 2 verres','Soir : 2 verres'],d:'Environ 1,5 litre, réparti sur la journée.'},
 {k:'sport',name:'Sport',time:'18:00',freq:'weekly',days:[1,3,5],steps:['Échauffement','Séance','Étirements'],d:'Trois séances par semaine.'},
 {k:'marche',name:'Marche',time:'17:30',freq:'daily',days:[],steps:['30 minutes de marche'],d:'Une pause qui aère avant de réviser.'},
 {k:'peau',name:'Soins de la peau',time:'21:30',freq:'daily',days:[],steps:['Nettoyer','Hydrater'],d:'Matin ou soir, deux gestes simples.'},
 {k:'cheveux',name:'Soins des cheveux',time:'',freq:'weekly',days:[0,3],steps:['Shampoing','Masque ou soin','Démêler'],d:'Deux fois par semaine.'},
 {k:'lecture',name:'Lecture',time:'21:00',freq:'daily',days:[],steps:['Lire 20 minutes'],d:'Lire un peu chaque soir.'},
 {k:'medit',name:'Respiration ou méditation',time:'08:00',freq:'daily',days:[],steps:['5 minutes de respiration'],d:'Pour se calmer avant une séance.'},
 {k:'sac',name:'Préparer le sac',time:'21:30',freq:'weekly',days:[0,1,2,3,4],steps:['Vérifier l’emploi du temps','Préparer le sac'],d:'La veille des jours de cours.'},
 {k:'coucher',name:'Coucher',time:'22:30',freq:'daily',days:[],steps:['Écrans éteints','Se coucher'],d:'Une heure régulière aide la mémoire.'}];
window.ROUT_TPL=TPL;
const has=n=>(S.routines||[]).some(r=>(r.name||'').toLowerCase()===n.toLowerCase()||(n==='Relecture du soir'&&isEve(r)));
ACT.routtpl=function(){
  const d=dlg('<h2 style="margin-top:0">Modèles de routines</h2><p class="mut" style="margin-top:0">Coche ceux que tu veux. Heures, jours et étapes restent modifiables ensuite avec « Modifier ». Chaque routine a sa série, son graphe, et part dans le fichier calendrier (.ics) avec ses rappels.</p><div id="rtl">'
   +TPL.map(t=>{const h=has(t.name);return '<label class="row" style="gap:10px;align-items:flex-start;padding:8px 0;border-top:.5px solid var(--line)"><input type="checkbox" value="'+t.k+'" '+(h?'disabled':'')+' style="margin-top:3px"><span class="grow"><b>'+esc(t.name)+'</b>'+(h?' <span class="tag">déjà ajoutée</span>':'')+'<div class="sm mut">'+esc(t.d)+' '+(t.time?t.time+' · ':'')+(t.freq==='weekly'?t.days.map(x=>DOW[x].replace('.','')).join(' '):'chaque jour')+'</div><div class="tiny mut">'+t.steps.map(esc).join(' · ')+'</div></span></label>'}).join('')
   +'</div><div class="row" style="margin-top:12px"><button class="btn pri" id="rtok">Ajouter la sélection</button></div>');
  d.style.width='min(560px,94vw)';
  d.querySelector('#rtok').onclick=()=>{const ks=[...d.querySelectorAll('#rtl input:checked')].map(i=>i.value);d.close();if(!ks.length)return;
    mut(()=>{ks.forEach(k=>{const t=TPL.find(x=>x.k===k);if(!t||has(t.name))return;S.routines.push({id:uid(),name:t.name,kind:k==='soir'?'evening':'',time:t.time,freq:t.freq,days:t.freq==='weekly'?t.days.slice():[0,1,2,3,4,5,6],start:TODAY(),steps:t.steps.map(x=>({id:uid(),t:x})),log:{}})})},'Routines ajoutées');
    toast(ks.length+' routine'+(ks.length>1?'s':'')+' ajoutée'+(ks.length>1?'s':''))}};
/* relecture du soir : ce qui a été travaillé aujourd’hui */
const isEve=r=>r.kind==='evening'||/^(relecture|révision) du soir$/i.test(r.name||'');
function eveCard(){const r=(S.routines||[]).find(isEve);if(!r)return'';const t=TODAY();
  let it=[];try{it=dayItems(t)||[]}catch(e){}
  const ch=it.filter(i=>i.k==='ch'),J=(typeof allJ==='function'?allJ():[]).filter(x=>x.done===t||(!x.done&&x.due<=t));
  const notes=(r.notes||{})[t]||'';const lg=(r.log||{})[t]||{},dn=r.steps.filter(s=>lg[s.id]).length;
  return '<div class="card eve" style="margin-bottom:16px"><div class="row"><h2 class="grow" style="margin:0">Relecture du soir</h2><span class="pill">'+dn+' / '+r.steps.length+' étapes</span></div>'
   +'<div class="sm mut" style="margin:4px 0 10px">'+esc(fmtY(t))+(r.time?' · prévue à '+esc(r.time):'')+'. Relis ce que tu as travaillé, coche ce qui est fait, note ce qui bloque.</div>'
   +'<h3 style="margin:8px 0 4px">Cours du jour ('+ch.length+')</h3>'+(ch.map(i=>'<div class="li '+(i.done?'done':'')+'">'+chk(i.done,'togc',i.id)+'<span class="tt">'+esc(chCode(i.id)+' '+chTitle(i.id))+'</span></div>').join('')||'<div class="mut sm">Aucun cours prévu aujourd’hui.</div>')
   +'<h3 style="margin:12px 0 4px">Révisions du jour ('+J.length+')</h3>'+(J.length?'<div class="sm">'+J.slice(0,12).map(x=>esc((x.txt||chCode(x.id)+' '+chTitle(x.id))+' · J'+x.d)+(x.done?' ✓':'')).join('<br>')+'</div>':'<div class="mut sm">Aucune révision prévue.</div>')
   +'<h3 style="margin:12px 0 4px">Étapes</h3>'+r.steps.map(s=>'<div class="li '+(lg[s.id]?'done':'')+'">'+chk(lg[s.id],'rtstep',r.id+'|'+s.id+'|'+t)+'<span class="tt">'+esc(s.t)+'</span></div>').join('')
   +'<h3 style="margin:12px 0 4px">Ce qui bloque, à revoir demain</h3><textarea data-c="evenote" data-id="'+r.id+'" rows="3" style="width:100%;box-sizing:border-box" placeholder="Ex. la démonstration du théorème 3">'+esc(notes)+'</textarea></div>'}
document.addEventListener('change',e=>{const el=e.target;if(el.dataset&&el.dataset.c==='evenote'){const r=(S.routines||[]).find(x=>x.id===el.dataset.id);if(!r)return;mut(()=>{(r.notes=r.notes||{})[TODAY()]=el.value.slice(0,2000)},'Note du soir')}});
window.__eveCard=eveCard;
const btns='<button class="btn" data-a="routtpl">Modèles</button>';
['rout','routs'].forEach(v=>{const f=VIEWS[v];if(!f)return;VIEWS[v]=function(){let h=f.apply(this,arguments);
  h=h.replace('<button class="btn pri" data-a="newrout">+ Routine</button>',btns+'<button class="btn pri" data-a="newrout">+ Routine</button>');
  h=h.replace('Crée-les avec « + Routine », puis suis-les ici.</p>','Crée-les avec « + Routine » ou pars d’un modèle, puis suis-les ici.</p>');
  const ev=eveCard();if(ev){const k='data-a="newrout">+ Routine</button></div></div>',i=h.indexOf(k);if(i>0)h=h.slice(0,i+k.length)+ev+h.slice(i+k.length)}
  return h}});
/* tableau de bord : la relecture apparaît le soir (à partir de 18 h) */
const dv=VIEWS.dash;VIEWS.dash=function(){let h=dv.apply(this,arguments);try{if(new Date().getHours()>=18){const ev=eveCard();if(ev)h=h.replace('<div class="dsuite">','<div class="dsuite">'+ev)}}catch(e){}return h};
})();

/* ---------- animations : messages, menus dépliants, accordéons ---------- */
(function(){
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const E='cubic-bezier(.2,.8,.2,1)';
/* message en bas (toast) : entre en montant, sort en descendant */
const _t=toast;let tt=0,ex=null;
toast=window.toast=function(t,u){if(ex){ex.onfinish=null;ex.cancel();ex=null}_t(t,u);const e=document.getElementById('toast');if(!e)return;clearTimeout(tt);clearTimeout(window.toastT);try{clearTimeout(toastT)}catch(_){}
  if(!calm()&&e.animate)e.animate([{opacity:0,transform:'translate(-50%,14px) scale(.96)'},{opacity:1,transform:'translate(-50%,0) scale(1)'}],{duration:240,easing:E});
  tt=setTimeout(()=>{if(calm()||!e.animate){e.hidden=true;return}ex=e.animate([{opacity:1,transform:'translate(-50%,0)'},{opacity:0,transform:'translate(-50%,10px)'}],{duration:180,easing:'ease-in',fill:'forwards'});ex.onfinish=()=>{e.hidden=true;try{ex.cancel()}catch(_){}ex=null}},u?6000:2600)};
/* menu latéral : les pages d'un groupe apparaissent l'une après l'autre */
const ng=ACT.navg;ACT.navg=function(el){const k=el.dataset.v;ng.apply(this,arguments);if(calm())return;
  const b=document.querySelector('.side .nav.grp[data-v="'+k+'"]');if(!b||!b.classList.contains('open'))return;
  let n=b.nextElementSibling,i=0;while(n&&n.classList.contains('sub')){n.animate&&n.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:200,delay:i*28,easing:E,fill:'backwards'});n=n.nextElementSibling;i++}
  const c=b.querySelector('.car');c&&c.animate&&c.animate([{transform:'rotate(0deg)'},{transform:'rotate(90deg)'}],{duration:200,easing:E})};
/* accordéons : le contenu glisse doucement à l'ouverture */
document.addEventListener('toggle',e=>{const d=e.target;if(!d||d.tagName!=='DETAILS'||!d.open||calm())return;
  [...d.children].filter(x=>x.tagName!=='SUMMARY').slice(0,12).forEach((x,i)=>x.animate&&x.animate([{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'none'}],{duration:200,delay:i*18,easing:E,fill:'backwards'}))},true);
/* boîtes de dialogue : apparition douce */
const mo=new MutationObserver(l=>{if(calm())return;l.forEach(r=>r.addedNodes.forEach(n=>{if(n.tagName==='DIALOG')requestAnimationFrame(()=>{n.open&&n.animate&&n.animate([{opacity:0,transform:'translateY(10px) scale(.98)'},{opacity:1,transform:'none'}],{duration:220,easing:E})})}))});
mo.observe(document.body,{childList:true});
const st=document.createElement('style');st.textContent='.fchip,.tab,.nav{-webkit-tap-highlight-color:transparent}.tab{transition:background-color .18s,color .18s,transform .15s '+E+'}.tab:active{transform:scale(.96)}.nav{transition:background-color .18s,color .18s,transform .15s '+E+'}.nav:active{transform:scale(.98)}.chk{transition:transform .15s '+E+',background-color .18s}.chk:active{transform:scale(.88)}@media(prefers-reduced-motion:reduce){.tab,.nav,.chk{transition:none}.tab:active,.nav:active,.chk:active{transform:none}}';document.head.append(st);
})();

/* ---------- matières : appui long → ouvrir, renommer, changer de couleur, supprimer ---------- */
(function(){
const subj=k=>(S.subjects||[]).find(x=>x.k===k);
function tag(){const m=document.querySelector('.main');if(!m)return;m.querySelectorAll('[data-sjk]').forEach(e=>e.removeAttribute('data-sjk'));
  m.querySelectorAll('[onclick^="heroOpen("]').forEach(e=>{const k=(e.getAttribute('onclick').match(/heroOpen\('([^']+)'/)||[])[1];if(subj(k))e.setAttribute('data-sjk',k)});
  m.querySelectorAll('button.card[onclick^="tab.anki.sub="]').forEach(e=>{const k=(e.getAttribute('onclick').match(/tab\.anki\.sub='([^']+)'/)||[])[1];if(subj(k))e.setAttribute('data-sjk',k)});
  m.querySelectorAll('button.card[onclick^="exOpen("],button.card[onclick^="resOpen("]').forEach(e=>{const k=(e.getAttribute('onclick').match(/\('([^']+)'/)||[])[1];if(subj(k))e.setAttribute('data-sjk',k)})
  m.querySelectorAll('.pj[data-sjk]>small').forEach(sm=>{const k=sm.parentElement.dataset.sjk;sm.className='sjic';try{sm.style.setProperty('--sc',colOf(k))}catch(e){}sm.innerHTML=iconSvg(icOf(k),22)});
  m.querySelectorAll('[data-a=brsub][data-k]').forEach(b=>{const k=b.dataset.k,dt=b.querySelector('.dot');if(dt&&subj(k)){const i=document.createElement('span');i.className='sjmini';try{i.style.setProperty('--sc',colOf(k))}catch(e){}i.innerHTML=iconSvg(icOf(k),16);dt.replaceWith(i)}});
  m.querySelectorAll('.pj[data-sjk],button.card[data-sjk]').forEach(e=>{if(!e.querySelector(':scope>.sjdots')){const d=document.createElement('span');d.className='sjdots';d.setAttribute('role','button');d.setAttribute('tabindex','0');d.setAttribute('aria-label','Actions sur la matière');d.textContent='⋯';e.append(d)}})}
const icOf=k=>{const x=subj(k);return (x&&x.icon)||iconGuess(x?x.name:'')};
window.subjIconOf=icOf;
async function pickIc(k){const x=subj(k);if(!x)return;const v=await iconPick(icOf(k),'Icône de « '+esc(x.name)+' »');if(!v)return;mut(()=>{const y=subj(k);if(y)y.icon=v},'Icône de matière')}
window.__pickSubjIcon=pickIc;
function ren(k){const x=subj(k);if(!x)return;const d=dlg('<h2 style="margin-top:0">Renommer la matière</h2><input id="sjn" value="'+esc(x.name)+'" maxlength="40" style="width:100%;padding:10px" aria-label="Nouveau nom"><div class="row" style="margin-top:12px"><button class="btn pri" id="sjok">Enregistrer</button></div>');
  const i=d.querySelector('#sjn');setTimeout(()=>{i.focus();i.select()},50);
  const go=()=>{const n=i.value.trim().slice(0,40);d.close();if(!n||n===x.name)return;mut(()=>{const y=subj(k);if(y)y.name=n;syncSubjects()},'Matière renommée');toast('Matière renommée','undo')};
  d.querySelector('#sjok').onclick=go;i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go()}})}
function col(k){const x=subj(k);if(!x)return;const P=['#e5484d','#f08a24','#c9a227','#30a46c','#12a594','#2f7cf6','#6e6ef0','#8e5bd8','#d6409f','#8e8e93'];
  const d=dlg('<h2 style="margin-top:0">Couleur de « '+esc(x.name)+' »</h2><div class="row" style="gap:10px;flex-wrap:wrap">'+P.map(c=>'<button type="button" data-c="'+c+'" aria-label="'+c+'" style="width:40px;height:40px;border-radius:20px;border:2px solid '+(c===colOf(k)?'var(--fg)':'transparent')+';background:'+c+';cursor:pointer"></button>').join('')+'<label style="display:flex;align-items:center;gap:6px">Autre <input type="color" id="sjc" value="'+esc(colOf(k))+'"></label></div>');
  const set=c=>{d.close();mut(()=>{const y=subj(k);if(y)y.col=c;S.set.colors[k]=c;applyTheme()},'Couleur de matière')};
  d.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>set(b.dataset.c));d.querySelector('#sjc').addEventListener('change',e=>set(e.target.value))}
function grp(k){const x=subj(k);if(!x)return;const L=[...new Set((S.subjects||[]).map(y=>y.group).filter(Boolean))];
  const d=dlg('<h2 style="margin-top:0">Discipline de « '+esc(x.name)+' »</h2><p class="mut" style="margin-top:0">Facultatif. Sert à regrouper des matières, par exemple Analyse et Algèbre dans Mathématiques.</p><input id="sjg" list="sjgl" value="'+esc(x.group||'')+'" maxlength="40" placeholder="Ex. Mathématiques" style="width:100%;padding:10px" aria-label="Discipline"><datalist id="sjgl">'+L.map(g=>'<option value="'+esc(g)+'">').join('')+'</datalist><div class="row" style="margin-top:12px;gap:8px"><button class="btn pri" id="sjgok">Enregistrer</button>'+(x.group?'<button class="btn" id="sjgno">Retirer la discipline</button>':'')+'</div>');
  const i=d.querySelector('#sjg');setTimeout(()=>i.focus(),50);const set=v=>{d.close();mut(()=>{const y=subj(k);if(y)y.group=v},'Discipline')};
  d.querySelector('#sjgok').onclick=()=>set(i.value.trim().slice(0,40));const n=d.querySelector('#sjgno');if(n)n.onclick=()=>set('')}
function items(k){const x=subj(k)||{};return [{t:'Ouvrir',fn:()=>heroOpen(k)},{t:'Renommer',fn:()=>ren(k)},{t:'Changer d’icône',fn:()=>pickIc(k)},{t:'Changer de couleur',fn:()=>col(k)},{t:x.group?'Discipline : '+x.group:'Ranger dans une discipline',fn:()=>grp(k)},{t:'Ajouter un chapitre',fn:()=>window.__ncOpen&&__ncOpen({sk:k})},'-',{t:'Supprimer la matière',bad:1,fn:()=>ACT.delsubj({dataset:{k}})}]}
window.__subjItems=items;
const at=t=>t&&t.closest&&!t.closest('input,textarea,select,dialog,#modal')?t.closest('[data-sjk]'):null;
document.addEventListener('contextmenu',e=>{const r=at(e.target);if(!r)return;e.preventDefault();e.stopPropagation();ctxOpen(e.clientX,e.clientY,items(r.dataset.sjk),SUBJ[r.dataset.sjk]||'')},true);
let lp=null,eat=0;
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||e.button>0)return;const r=at(e.target);if(!r)return;const x=e.clientX,y=e.clientY;
  lp={x,y,t:setTimeout(()=>{lp=null;r.classList.add('chpress');setTimeout(()=>r.classList.remove('chpress'),250);eat=Date.now()+700;ctxOpen(x,y,items(r.dataset.sjk),SUBJ[r.dataset.sjk]||'')},450)}},true);
document.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>8){clearTimeout(lp.t);lp=null}},true);
['pointerup','pointercancel','scroll'].forEach(n=>document.addEventListener(n,()=>{if(lp){clearTimeout(lp.t);lp=null}},true));
document.addEventListener('click',e=>{if(Date.now()<eat){e.preventDefault();e.stopPropagation()}},true);
const st=document.createElement('style');st.textContent='.pj small.sjic{display:grid!important;place-items:center;width:44px!important;height:44px!important;border-radius:12px!important;background:color-mix(in srgb,var(--sc,var(--fg)) 16%,var(--bg3))!important;color:color-mix(in srgb,var(--sc,var(--fg)) 85%,var(--fg))!important;box-shadow:none!important;margin-bottom:16px!important}[data-theme=light] .sjic{color:color-mix(in srgb,var(--sc,var(--fg)) 70%,var(--fg))!important}[data-theme=light] .sjmini{color:color-mix(in srgb,var(--sc,var(--fg2)) 70%,var(--fg))}.sjmini{display:inline-grid;place-items:center;color:color-mix(in srgb,var(--sc,var(--fg2)) 85%,var(--fg));margin-right:4px;vertical-align:-3px}[data-sjk]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;transition:transform .2s cubic-bezier(.2,.8,.2,1)}[data-sjk].chpress{transform:scale(.97)}';document.head.append(st);
const _r=render;render=function(){const x=_r.apply(this,arguments);try{tag()}catch(e){}return x};try{tag()}catch(e){}
})();

/* ---------- menu : « Supprimer » un onglet (espace supprimé, page retirée du menu et rétablissable) ---------- */
(function(){
const BASE={goals:'Objectifs',etu:'Études',perso:'Perso',pro:'Pro',rout:'Routines et habitudes',avis:'Avis',cal:'Calendrier',study:'Planning',js:'Mes révisions',anki:'Flashcards',tasks:'Projets scolaires',stats:'Suivi et statistiques',sleep:'Sommeil',routs:'Mes routines',stage:'Stages'};
function hideNav(){const side=document.querySelector('.side');if(!side)return;const H=(S.set&&S.set.hide)||[];
  side.querySelectorAll('.nav[data-v]').forEach(b=>{b.style.display=''});
  side.querySelectorAll('.nav[data-v]').forEach(b=>{if(!H.includes(b.dataset.v)||b.classList.contains('sub'))return;b.style.display='none';if(b.classList.contains('grp')){let n=b.nextElementSibling;while(n&&n.classList.contains('sub')){n.style.display='none';n=n.nextElementSibling}}})}
const _r=render;render=function(){const x=_r.apply(this,arguments);try{hideNav()}catch(e){}return x};
document.addEventListener('contextmenu',()=>setTimeout(addDel,0),true);
document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.side .nav[data-v]'))setTimeout(addDel,520)},true);
let lastNav=null;document.addEventListener('pointerdown',e=>{lastNav=e.target.closest&&e.target.closest('.side .nav[data-v]')},true);
document.addEventListener('contextmenu',e=>{lastNav=e.target.closest&&e.target.closest('.side .nav[data-v]')},true);
function addDel(){const m=document.getElementById('ctxm');if(!m||!lastNav||m.querySelector('[data-navdel]'))return;const v=lastNav.dataset.v;if(['dash','set'].includes(v))return;
  const name=((lastNav.querySelector('span')||lastNav).textContent||'').trim();
  const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.className='bad';b.dataset.navdel='1';b.textContent='Supprimer';
  const hr=document.createElement('hr');m.append(hr,b);
  b.addEventListener('click',async e=>{e.stopPropagation();window.ctxClose&&ctxClose();
    if(window.spaceOf&&spaceOf(v)){ACT.spdel({dataset:{id:v}});return}
    if(!await confirmDlg('Supprimer « '+name+' » du menu ?','Tes données sont gardées. Tu pourras remettre cet onglet dans Paramètres, « Onglets retirés du menu », ou annuler juste après.','Supprimer'))return;
    mut(()=>{(S.set.hide=S.set.hide||[]).includes(v)||S.set.hide.push(v)},'Onglet retiré du menu');if(__getView()===v)__setView('dash');toast('« '+name+' » retiré du menu','undo')})}
const sv=VIEWS.set;VIEWS.set=function(){let h=sv.apply(this,arguments);const H=(S.set.hide||[]);if(!H.length)return h;
  const lab=v=>{const b=document.querySelector('.side .nav[data-v="'+v+'"] span');return (b&&b.textContent.trim())||BASE[v]||v};
  const card='<div class="card lk-card"><h2>Onglets retirés du menu</h2><div class="sm mut">Tes données sont toujours là. Remets un onglet quand tu veux.</div>'+H.map(v=>'<div class="row" style="margin-top:8px"><span class="grow">'+esc(lab(v))+'</span><button class="btn sm" data-a="navunhide" data-v="'+esc(v)+'">Remettre</button></div>').join('')+'</div>';
  const i=h.indexOf('<div class="card');return i>=0?h.slice(0,i)+card+h.slice(i):h+card};
ACT.navunhide=function(el){const v=el.dataset.v;mut(()=>{S.set.hide=(S.set.hide||[]).filter(x=>x!==v)},'Onglet remis');toast('Onglet remis dans le menu')};
})();

/* ---------- transitions : changement de page et d'onglet, fenêtres qui s'ouvrent et se ferment ---------- */
(function(){
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const E='cubic-bezier(.2,.8,.2,1)';
const tabOn=()=>{const m=document.querySelector('.main');if(!m)return'';const t=[...m.querySelectorAll('.tabs')].find(x=>x.offsetParent);const o=t&&t.querySelector('.on');return o?o.textContent.trim():''};
let busy=false,lastV=null;
const _r=render;render=function(){
  const v0=lastV===null?__getView():lastV,t0=tabOn(),mo=!!document.getElementById('modal'),sub0=(tab.anki||{}).sub;
  const out=_r.apply(this,arguments);
  try{
    /* fenêtre déjà ouverte : pas de nouvelle animation à chaque mise à jour */
    if(mo){const m=document.getElementById('modal'),b=document.getElementById('mbg');if(m)m.style.animation='none';if(b)b.style.animation='none'}
    if(!calm()&&!busy){const m=document.querySelector('.main');if(m&&m.animate){
      const v1=__getView(),t1=tabOn(),swiped=m.getAnimations().length>0||Date.now()-(window.__swT||0)<400;
      if(v1!==v0&&!swiped){m.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:220,easing:E})}
      else if(v1===v0&&((t1&&t1!==t0)||(tab.anki||{}).sub!==sub0)&&!swiped){
        const bar=[...m.querySelectorAll('.tabs')].find(x=>x.offsetParent);const after=bar?[...bar.parentElement.children].slice([...bar.parentElement.children].indexOf(bar)+1):[...m.children];
        after.slice(0,8).forEach((el,i)=>el.animate&&el.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:200,delay:i*20,easing:E,fill:'backwards'}))}}}
  }catch(e){}
  lastV=__getView();return out};
/* fermeture d'une fenêtre (modale) : elle glisse vers le bas en s'effaçant */
const _cm=closeModal;closeModal=window.closeModal=function(){const b=document.getElementById('mbg'),m=document.getElementById('modal');
  if(calm()||!b||!m||!m.animate||busy)return _cm.apply(this,arguments);busy=true;
  const a=m.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(16px) scale(.985)'}],{duration:170,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
  b.animate([{opacity:1},{opacity:0}],{duration:170,fill:'forwards'});const args=arguments,self=this;
  let done=false;const fin=()=>{if(done)return;done=true;busy=false;_cm.apply(self,args)};a.onfinish=fin;setTimeout(fin,260)};

})();

(function(){const a=ACT.addsubj;if(!a)return;ACT.addsubj=function(){const n=(S.subjects||[]).length;const r=a.apply(this,arguments);setTimeout(()=>{const L=S.subjects||[];if(L.length>n){const x=L[L.length-1];window.__pickSubjIcon&&__pickSubjIcon(x.k)}},80);return r}})();

/* ---------- astuce unique : appui long pour modifier ---------- */
(function(){const K='espace_tip_lp';const _r=render;render=function(){const x=_r.apply(this,arguments);try{if(localStorage.getItem(K))return x;const m=document.querySelector('.main');if(!m||!m.querySelector('[data-chid],[data-sjk]'))return x;localStorage.setItem(K,'1');setTimeout(()=>toast(matchMedia('(pointer:coarse)').matches?'Astuce : appuie longtemps sur une matière ou un chapitre pour le renommer ou le supprimer':'Astuce : clic droit ou « ⋯ » sur une matière ou un chapitre pour le renommer ou le supprimer'),600)}catch(e){}return x}})();

/* ---------- ajout guidé : cours, révision, exercices, avec matière et chapitre ---------- */
(function(){
const SB=()=>((S&&S.subjects)||[]).filter(x=>x&&x.k&&x.name);
const chOf=sk=>allIds().filter(id=>{try{return chSubjKey(id)===sk}catch(e){return false}});
const nCards=id=>((S.cards&&S.cards[id])||[]).length;
const W={};
const btn=(a,t,s,extra)=>`<button class="btn wzb" style="justify-content:flex-start;text-align:left;width:100%;margin:3px 0;display:flex;flex-direction:column;align-items:flex-start;gap:2px" data-a="${a}" ${extra||''}><b>${t}</b>${s?`<span class="mut" style="font-size:12px">${s}</span>`:''}</button>`;
const head=(t,back)=>`<div class="row" style="align-items:center;gap:8px;margin-bottom:6px">${back?`<button class="btn sm" data-a="wzback" aria-label="Retour">‹ Retour</button>`:''}<h2 style="margin:0;font-size:19px">${t}</h2></div>`;
function show(html,push){const box=W.d&&W.d.querySelector('#wz');if(!box)return;if(push!==false&&W.cur)W.hist.push(W.cur);W.cur=html;box.innerHTML=html;
  if(box.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)box.animate([{opacity:0,transform:'translateX(10px)'},{opacity:1,transform:'none'}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)'})}
const when=()=>{const d=W.date;let s=d;try{s=fmtY(d)}catch(e){}return s+(W.time?' à '+W.time:'')};
function step1(){return head('Ajouter le '+esc(when()))
  +'<p class="mut" style="margin:4px 0 6px;font-size:13px">Études</p>'
  +btn('wzk','Cours','apprendre un cours d’un chapitre','data-k="learn"')
  +btn('wzk','Révision','flashcards ou séance de révision','data-k="rev"')
  +btn('wzk','Exercices','sur un chapitre, avec un fichier si tu veux','data-k="exo"')
  +'<p class="mut" style="margin:12px 0 6px;font-size:13px">Autre</p>'
  +[['task','Tâche','à faire ce jour'],['ev','Événement ou rendez-vous','avec heure de début et de fin'],['ch','Chapitre','nouveau chapitre dans une matière'],['dl','Échéance','devoir, examen, rendu'],['goal','Objectif','lié à tes matières et chapitres'],['rout','Routine','répétée chaque semaine']]
     .map(x=>btn('cadd',x[1],x[2],`data-k="${x[0]}" data-date="${W.date}" data-time="${W.time||''}"`)).join('')
}
function revChoice(){return head('Quelle révision ?',1)
  +btn('wzrev','Revoir des flashcards','choisis le paquet de cartes','data-k="fc"')
  +btn('wzrev','Séance de révision','revoir un chapitre déjà vu','data-k="rev"')
  +btn('wzrev','Découverte','lire un cours pour la première fois','data-k="learn"')}
function subjStep(){const L=SB();const T={class:'Cours de l’emploi du temps : quelle matière ?',learn:'Découverte : quelle matière ?',rev:'Révision : quelle matière ?',exo:'Exercices : quelle matière ?'}[W.type]||'Quelle matière ?';
  return head(T,1)+(L.length?L.map(s=>{const n=chOf(s.k).length;return btn('wzsub',esc(s.name),n+' chapitre'+(n>1?'s':''),`data-k="${esc(s.k)}"`)}).join(''):'<p class="mut">Tu n’as pas encore de matière.</p>')
  +btn('wznewsub','＋ Nouvelle matière','tu la crées avec son premier chapitre')}
function chStep(){const sk=W.sk,L=chOf(sk);
  return head('Quel chapitre de '+esc(SUBJ[sk]||'')+' ?',1)+(L.length?L.map(id=>btn('wzch',esc(chTitle(id)),'',`data-id="${esc(id)}"`)).join(''):'<p class="mut">Aucun chapitre dans cette matière pour l’instant.</p>')
  +btn('wznewch','＋ Nouveau chapitre','créé tout de suite dans '+esc(SUBJ[sk]||'cette matière'))}
function fcStep(){const L=allIds().filter(id=>nCards(id)>0);
  if(!L.length)return head('Revoir des flashcards',1)+'<p class="mut">Tu n’as encore aucune carte. Crée-en dans Flashcards, puis reviens ici.</p><div class="row"><button class="btn pri" data-a="wzgofc">Aller dans Flashcards</button></div>';
  const by={};L.forEach(id=>{const k=chSubjKey(id);(by[k]=by[k]||[]).push(id)});
  return head('Quel paquet revoir ?',1)+Object.keys(by).map(k=>`<p class="mut" style="margin:10px 0 4px;font-size:13px">${esc(SUBJ[k]||'Sans matière')}</p>`+by[k].map(id=>btn('wzch',esc(chTitle(id)),nCards(id)+' carte'+(nCards(id)>1?'s':''),`data-id="${esc(id)}"`)).join('')).join('')}
function fileStep(){return head('Un fichier d’exercices ?',1)+`<p class="mut" style="margin-top:0">Tu peux joindre l’énoncé (PDF, photo…). Il sera rangé dans le chapitre « ${esc(chTitle(W.cid))} ».</p>`
  +`<label class="btn" style="width:100%;justify-content:center;margin:4px 0;cursor:pointer">Choisir un fichier<input type="file" id="wzf" hidden accept=".pdf,image/*,.doc,.docx,.txt,.md"></label><div id="wzfn" class="tiny" style="margin:4px 0"></div>`
  +btn('wznofile','Continuer sans fichier','')}
function lastStep(){const n={class:'Cours de l’emploi du temps',learn:'Découverte (première lecture)',rev:'Révision',mem:'Flashcards',exo:'Exercices'}[W.stype]||'Séance';
  const dm=W.stype==='mem'?20:(S.set.chapMin||60);
  return head(n,1)+`<p style="margin:0 0 10px"><b>${esc(chTitle(W.cid))}</b> <span class="mut">· ${esc(SUBJ[chSubjKey(W.cid)]||'')}</span>${W.file?`<br><span class="tiny">Fichier : ${esc(W.file.name)}</span>`:''}</p>`
  +`<div class="grid g2"><label class="mut">Date<input id="wzd" type="date" value="${esc(W.date)}" style="width:100%;padding:10px;margin-top:4px"></label><label class="mut">Heure (facultatif)<input id="wzt" type="time" value="${esc(W.time||'')}" style="width:100%;padding:10px;margin-top:4px"></label></div>`
  +`<label class="mut" style="display:block;margin-top:8px">Durée (min)<input id="wzm" type="number" min="5" step="5" value="${dm}" style="width:100%;padding:10px;margin-top:4px"></label>`
  +(W.stype==='class'?`<label class="mut" style="display:block;margin-top:8px">Heure de fin<input id="wze" type="time" value="" style="width:100%;padding:10px;margin-top:4px"></label><label class="sw" style="display:flex;gap:8px;margin-top:10px"><input type="checkbox" id="wzw" checked> Chaque semaine, ce jour-là (comme les cours fixes)</label>`:'')
  +'<div class="row" style="margin-top:12px"><button class="btn pri" data-a="wzok">Ajouter</button></div>'}
function afterCh(id){W.cid=id;if(W.type==='exo'){W.stype='exo';show(fileStep())}else{W.stype=W.type==='fc'?'mem':W.type;show(lastStep())}}
window.__calAddMenu=function(date,time){W.date=date||TODAY();W.time=time||'';W.hist=[];W.cur='';W.file=null;
  W.d=dlg('<div id="wz"></div>');show(step1(),false);return W.d};
ACT.wzclose=()=>{W.d&&W.d.close()};
ACT.wzback=()=>{const h=W.hist.pop();if(h){W.cur='';show(h,false)}};
function learnChoice(){return head('Quel type de cours ?',1)
  +btn('wzlt','Découverte, première lecture','tu découvres le cours pour la première fois','data-k="learn"')
  +btn('wzlt','Cours de l’emploi du temps','un cours en classe ou en amphi, à heure fixe, une fois ou chaque semaine','data-k="class"')
  +btn('wzlt','Séance de révision','revoir un cours déjà vu','data-k="rev"')}
ACT.wzlt=el=>{W.type=el.dataset.k;show(subjStep())};
ACT.wzk=el=>{W.type=el.dataset.k;show(W.type==='rev'?revChoice():W.type==='learn'?learnChoice():subjStep())};
ACT.wzrev=el=>{W.type=el.dataset.k;show(W.type==='fc'?fcStep():subjStep())};
ACT.wzsub=el=>{W.sk=el.dataset.k;show(chStep())};
ACT.wzch=el=>afterCh(el.dataset.id);
function reopen(){if(!W.d||!W.d.open){const cur=W.cur,h=W.hist;W.d=dlg('<div id="wz"></div>');W.hist=h;W.cur='';show(cur,false)}}
ACT.wznewch=()=>{const keep=W.cur;W.d.close();ncOpen2({sk:W.sk,date:W.date},keep)};
ACT.wznewsub=()=>{const keep=W.cur;W.d.close();ncOpen2({date:W.date,newSub:1},keep)};
function ncOpen2(o,keep){window.__ncOpen({sk:o.sk,date:undefined,after:id=>{W.sk=chSubjKey(id);W.d=dlg('<div id="wz"></div>');W.cur='';show(keep,false);afterCh(id)}});
  if(o.newSub)setTimeout(()=>{const s=document.getElementById('ncs');if(s){s.value='__new';s.dispatchEvent(new Event('change'))}const n=document.getElementById('ncn');n&&n.focus()},80)}
ACT.wznofile=()=>{W.file=null;show(lastStep())};
document.addEventListener('change',e=>{if(e.target&&e.target.id==='wzf'&&e.target.files[0]){W.file=e.target.files[0];show(lastStep())}});
ACT.wzgofc=()=>{W.d.close();try{__setView('anki')}catch(e){view='anki';render()}};
ACT.wzok=()=>{const q=id=>document.getElementById(id);const date=q('wzd').value||W.date,start=q('wzt').value||'',dur=+q('wzm').value||60;const cid=W.cid,f=W.file,ty=W.stype;
  if(ty==='class'){const wk=q('wzw')&&q('wzw').checked;let end=q('wze')&&q('wze').value||'';
    if(start&&!end){const m=(+start.slice(0,2))*60+(+start.slice(3))+dur;end=String(Math.floor(Math.min(1439,m)/60)).padStart(2,'0')+':'+String(Math.min(1439,m)%60).padStart(2,'0')}
    if(wk){if(!start){toast('Indique l’heure du cours pour le répéter chaque semaine');return}
      W.d.close();const sj=SUBJ[chSubjKey(cid)]||'',wd=new Date(date+'T12:00').getDay();
      mut(()=>{S.events.push({id:uid(),t:'Cours de '+sj+(cid?' · '+chTitle(cid):''),type:'event',date,start,end,cat:'Études',notes:'',cid,rec:{f:'weekly',every:1,end:'',days:[wd]}})},'Cours ajouté à l’emploi du temps');
      toast('Cours ajouté chaque '+['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'][wd]);return}}
  W.d.close();
  mut(()=>{S.sessions.push({id:uid(),type:ty,cid,date,start,dur,real:0,done:false,note:ty==='mem'?'Flashcards':''});
    if(ty==='learn'&&!cst(cid).d)cst(cid).d=date},'Séance ajoutée');
  if(f)fileAdd(cid,f);
  toast(({class:'Cours',learn:'Découverte',rev:'Révision',mem:'Flashcards',exo:'Exercices'}[ty]||'Séance')+' ajouté'+(ty==='rev'||ty==='learn'?'e':'')+(ty==='mem'||ty==='exo'?'s':'')+' le '+(window.fmt?fmt(date):date))};
})();

/* ---------- générateur de flashcards : consigne pour toute matière, niveau et contenu au choix ---------- */
(function(){
const INC=[['def','Définitions et notions clés'],['form','Formules, lois et relations'],['thm','Théorèmes, propriétés et règles'],['dem','Démonstrations et raisonnements'],['meth','Méthodes et étapes'],['ex','Exemples'],['fait','Dates, personnes, œuvres et faits'],['voc','Vocabulaire (dans les deux sens)'],['exo','Exercices types'],['syn','Résumés et liens entre notions']];
const PH={def:'chaque définition et notion clé',form:'chaque formule, loi ou relation, avec la signification de chaque symbole, ses unités et ses conditions de validité',thm:'chaque théorème, propriété ou règle, énoncé en entier avec toutes ses conditions',dem:'chaque démonstration ou raisonnement, étape par étape (une carte par démonstration)',meth:'chaque méthode ou procédure, avec ses étapes dans l’ordre et quand l’utiliser',ex:'les exemples importants, ce qu’ils illustrent et leur résultat',fait:'chaque date, personne, œuvre, lieu, événement ou chiffre important, avec son contexte',voc:'le vocabulaire et les expressions, dans les deux sens, avec un exemple en contexte',exo:'les exercices types : comment reconnaître le type d’exercice et la méthode pour le résoudre',syn:'des cartes de synthèse : comparer des notions proches, relier causes et conséquences, résumer une partie'};
const LV=[['simple','Simple'],['moyen','Moyen'],['tres','Très détaillé']];
const LP={simple:'Niveau simple : seulement les notions essentielles. Recto court, verso en une ou deux phrases, sans détail secondaire.',moyen:'Niveau moyen : une carte par notion présente dans le texte. Verso complet mais sans digression ; pour une démonstration ou une méthode, les étapes clés.',tres:'Niveau très détaillé : sois exhaustif, il n’y a aucun nombre maximal de cartes. Énoncés complets avec toutes leurs conditions, démonstrations et méthodes étape par étape. Mieux vaut trop de cartes qu’une notion oubliée.'};
const KEY='espace_genopt';
const get=()=>{let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}return{lvl:o.lvl||'moyen',inc:Array.isArray(o.inc)?o.inc:['def','form','thm','dem','meth']}};
const put=o=>{try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}};
try{RULE.det='';RULE.court=''}catch(e){}
window.defScript=defScript=function(mat,mode){const o=get();mode=mode||'cours';
  const sub=mat?('Matière : '+mat+'. Adapte le vocabulaire et le type de questions à cette matière.'):'Matière : déduis-la du texte. Elle peut être de n’importe quel domaine (sciences, lettres, langues, droit, histoire, arts, sport, santé, gestion, technique…), théorique ou pratique. Adapte le vocabulaire et le type de questions à ce domaine, sans supposer qu’il y a des formules, des démonstrations ou du code s’il n’y en a pas.';
  const what=mode==='cours'?('Crée des cartes pour ces contenus, seulement s’ils sont présents dans le texte : '+(o.inc.length?o.inc:['def']).map(k=>PH[k]).filter(Boolean).join(' ; ')+'. Ne crée pas de carte pour les autres types de contenu. Si un type demandé n’existe pas dans ce texte, passe-le sans rien inventer. Range chaque carte dans le champ "set" : "Théorie" (définitions, formules, règles, faits, vocabulaire, synthèses), "Démonstrations", "Méthodes" (méthodes et exercices types) ou "Exemples".'):MODES[mode];
  return 'Tu crées des flashcards de révision à partir du texte d’un cours donné ci-dessous. N’invente rien : chaque carte vient uniquement du texte. '+sub+(HINT[mat]?' '+HINT[mat]:'')+' '+what+' '+LP[o.lvl]
   +' Règles des cartes : une seule idée par carte ; le recto est une question précise qui se comprend seule (rappelle le contexte si besoin) ; le verso donne la réponse exacte. Le champ "cat" indique la partie du cours d’où vient la carte. Écris dans la langue du cours, sauf pour les cartes de langue qui vont dans les deux sens. Formules en LaTeX entre $…$ ou $$…$$, code dans des blocs de code, le reste en Markdown simple.'};
window.genOptsUI=function(mode){const o=get();
  return '<div class="gopt" style="margin:2px 0 10px"><div class="mut sm" style="margin-bottom:4px">Niveau de détail</div><div class="seg" role="radiogroup" style="display:flex;gap:6px;flex-wrap:wrap">'
   +LV.map(([k,n])=>`<button type="button" class="btn sm${o.lvl===k?' pri':''}" role="radio" aria-checked="${o.lvl===k}" data-a="goptl" data-k="${k}">${n}</button>`).join('')+'</div>'
   +(mode==='cours'?'<div class="mut sm" style="margin:10px 0 4px">Ce que tu veux dans les cartes</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:2px 12px">'
     +INC.map(([k,n])=>`<label style="display:flex;gap:8px;align-items:center;padding:4px 0"><input type="checkbox" data-goi="${k}" ${o.inc.includes(k)?'checked':''}> ${n}</label>`).join('')+'</div>':'')
   +'<p class="mut sm" style="margin:6px 0 0">Tes choix sont gardés pour la prochaine fois et changent la consigne envoyée à l’IA.</p></div>'};
const refresh=()=>{const t=document.getElementById('gscript');try{if(t&&!(S.scripts&&S.scripts[scrKey()]))t.value=defScript(effMat(),ankiMode)}catch(e){}};
ACT.goptl=el=>{const o=get();o.lvl=el.dataset.k;put(o);ankiDet=o.lvl;document.querySelectorAll('[data-a=goptl]').forEach(b=>{const on=b===el;b.classList.toggle('pri',on);b.setAttribute('aria-checked',on)});refresh()};
document.addEventListener('change',e=>{const k=e.target&&e.target.dataset&&e.target.dataset.goi;if(!k)return;const o=get();o.inc=o.inc.filter(x=>x!==k);if(e.target.checked)o.inc.push(k);put(o);refresh()});
ankiDet=get().lvl;
})();

/* iPhone : rien ne doit dépasser la largeur de l'écran pendant un glissement (sinon Safari dézoome puis rezoome) */
(function(){const st=document.createElement('style');st.textContent='html,body{overflow-x:hidden;max-width:100%}@supports(overflow:clip){html,body,.app{overflow-x:clip}}.app{max-width:100vw}';document.head.appendChild(st)})();

/* ---------- thèmes prêts : noir par défaut, clairs et colorés ---------- */
(function(){
const st=document.createElement('style');st.textContent='.thm{display:flex;flex-wrap:wrap;gap:8px}.thc{display:inline-flex;align-items:center;gap:8px}.thsw{width:22px;height:22px;border-radius:50%;display:inline-grid;place-items:center;flex:none}.thsw>span{width:9px;height:9px;border-radius:50%}.thc[aria-pressed=true]{outline:2px solid var(--fg);outline-offset:1px}';document.head.appendChild(st);
const same=(a,b)=>String(a||'').toLowerCase()===String(b||'').toLowerCase();
const isOn=(d,t)=>t[1]===d.theme&&same(t[3],d.accent)&&(same(t[2],d.bg)||(t[2]==='Noir'&&(!d.bg||d.bg==='Noir')));
const thBtn=(d,t)=>`<button type="button" class="btn sm thc" data-a="settheme" data-v="${esc(t[0])}" aria-pressed="${isOn(d,t)}"><span class="thsw" style="background:${t[2]==='Noir'?'#000':t[2]};box-shadow:inset 0 0 0 1px rgba(128,128,128,.35)"><span style="background:${t[3]}"></span></span>${esc(t[0])}</button>`;
function row(){const d=(window.__apprLive&&__apprLive())||S.set;const G=window.THEME_GROUPS||[['','Thèmes']];return '<div class="throw" style="grid-column:1/-1"><div class="mut" style="margin-bottom:6px">Thèmes</div>'+G.map(([k,n])=>{const L=(window.THEMES||[]).filter(t=>!k||t[5]===k);return L.length?'<div class="tiny mut" style="margin:8px 0 4px">'+n+'</div><div class="thm" role="group" aria-label="'+n+'">'+L.map(t=>thBtn(d,t)).join('')+'</div>':''}).join('')+'<div class="row" style="gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px"><button type="button" class="btn sm" data-a="themetwin">Passer en '+((S.set.theme==='light')?'sombre':'clair')+'</button><label style="display:flex;flex-wrap:nowrap;gap:8px;align-items:center;font-size:14px"><input type="checkbox" data-a="themeauto" style="width:20px;height:20px;flex:none;margin:0" '+(S.set.themeAuto?'checked':'')+'> Suivre le mode clair ou sombre de l’appareil</label></div><p class="tiny mut" style="margin:4px 0 0">Chaque thème a son jumeau : Noir et Blanc, Nuit rose et Rose, Nuit bleue et Bleu… Avec « Suivre l’appareil », l’appli passe toute seule de l’un à l’autre.</p><p class="tiny mut" style="margin:6px 0 0">Choisis un thème, regarde l’aperçu, puis « Appliquer ». Tu peux ensuite ajuster les couleurs en dessous.</p></div>'}
const sv=VIEWS.set;VIEWS.set=function(){let h=sv.apply(this,arguments);const k='<aside class="apprside">';const i=h.indexOf(k);if(i<0)return h;const j=h.indexOf('<div class="grid" style="gap:12px">',i);if(j<0)return h;const m=j+'<div class="grid" style="gap:12px">'.length;return h.slice(0,m)+row()+h.slice(m)};
const TWIN={'Noir':'Blanc','Graphite':'Gris clair','Ardoise':'Crème','Nuit rose':'Rose','Braise':'Orange','Ambre':'Jaune','Forêt':'Vert','Lagon':'Turquoise','Nuit bleue':'Bleu','Prune':'Violet'};Object.keys(TWIN).forEach(k=>TWIN[TWIN[k]]=k);
const curTheme=d=>(window.THEMES||[]).find(t=>isOn(d,t));
const twinOf=t=>t&&(window.THEMES||[]).find(x=>x[0]===TWIN[t[0]]);
const put=(o,t)=>{const from=curTheme(o);if(from&&o.fxu&&Object.keys(o.fxu).length&&JSON.stringify(o.fxu)!==JSON.stringify(from[4]))(o.fxMode=o.fxMode||{})[from[1]]=Object.assign({},o.fxu);
  const mine=o.fxMode&&o.fxMode[t[1]];o.theme=t[1];o.bg=t[2];o.accent=t[3];o.fxu=Object.assign({},mine||t[4]);o.fx=Object.assign({},o.fxu)};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#apprcard [data-a=fxreset]');if(!b||!window.__apprEdit)return;e.stopPropagation();e.preventDefault();
  __apprEdit(d=>{const t=curTheme(d);d.fx=t?Object.assign({},t[4]):{}});try{if(S.set.fxMode)delete S.set.fxMode[S.set.theme]}catch(_){}},true);
window.__themeTwin=function(){const t=twinOf(curTheme(S.set));if(!t){toast('Ce thème personnalisé n’a pas de jumeau : choisis un thème de la liste');return}mut(()=>{put(S.set,t);S.set.bgFx=0},'Thème '+t[0]);applyTheme();render();toast('Thème '+t[0])};
const sysDark=()=>matchMedia('(prefers-color-scheme: dark)').matches;
function follow(){const s=S&&S.set;if(!s||!s.themeAuto)return false;const want=sysDark()?'dark':'light';if((s.theme==='auto'?want:s.theme)===want)return false;const t=twinOf(curTheme(s));if(!t||t[1]!==want)return false;put(s,t);s.bgFx=0;return true}
const _at=applyTheme;applyTheme=function(){try{follow()}catch(e){}return _at.apply(this,arguments)};
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(S.set&&S.set.themeAuto){applyTheme();try{render()}catch(e){}}})}catch(e){}
ACT.themetwin=()=>window.__themeTwin();
ACT.themeauto=el=>{mut(()=>{S.set.themeAuto=el.checked},el.checked?'Suivre l’appareil':'Thème fixe');applyTheme();render()};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-a=settheme]');if(!b)return;e.stopPropagation();e.preventDefault();const t=(window.THEMES||[]).find(x=>x[0]===b.dataset.v);if(!t||!window.__apprEdit)return;
  __apprEdit(d=>{d.theme=t[1];d.bg=t[2];d.accent=t[3];d.fx=Object.assign({},t[4])});
  document.querySelectorAll('[data-a=settheme]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))},true);
})();

/* ---------- iPhone : barre du haut. Les groupes ouvrent un menu de leurs pages ; Mon compte tout à gauche ---------- */
(function(){
const st=document.createElement('style');st.textContent='@media(max-width:640px){.side .brandrow{position:static!important;order:-1;flex:none;align-self:center;margin:0 2px 0 0!important;top:auto;right:auto}.side .brandrow .acct{margin:0!important}}';document.head.appendChild(st);
const bar=()=>{const s=document.querySelector('.side');if(!s)return false;const r=s.getBoundingClientRect();return r.width>r.height*1.5};
const ng=ACT.navg;ACT.navg=function(el){if(!bar())return ng.apply(this,arguments);
  const k=el.dataset.v,g=NAVG.find(x=>x[0]===k);if(!g)return ng.apply(this,arguments);
  const hidden=(S.set&&S.set.hide)||[];const items=g[3].filter(x=>!hidden.includes(x[0])).map(([v,t])=>({t:(v===view?'✓ ':'')+t,fn:()=>{try{__setView(v)}catch(e){view=v;render()}}}));
  const b=el.closest('.nav')||el,r=b.getBoundingClientRect();window.ctxOpen(r.left,r.bottom,items,g[1])};
})();

/* ---------- objectifs : créer sur place une matière, un chapitre, une tâche ou une routine, reliés tout de suite ---------- */
(function(){
const fld=(l,h)=>`<label class="mut" style="display:block;margin:8px 0 0">${l}${h}</label>`;
const ip='style="width:100%;padding:10px;margin-top:4px;box-sizing:border-box"';
window.__routPct=function(r,n){let tot=0,done=0;const st=(r.steps||[]);for(let i=0;i<n;i++){const d=addD(TODAY(),-i);if(!routineOn(r,d))continue;const L=(r.log||{})[d]||{};if(st.length){tot+=st.length;done+=st.filter(s=>L[s.id]).length}else{tot++;if(Object.values(L).some(Boolean))done++}}return tot?Math.round(done/tot*100):null};
const linkCh=(id,gid)=>{const x=cst(id),cur=goalsOf(id).slice();if(!cur.includes(gid))cur.push(gid);x.g=cur};
window.__lkNew=function(kind,gid,done){
  const g=S.goals.find(x=>x.id===gid)||{name:''};
  if(kind==='ch'){window.__ncOpen({after:id=>{mut(()=>linkCh(id,gid),'Chapitre relié');(window.__linkDlg||(()=>{}))(gid)}});return}
  if(kind==='subj'){let icon='';const d=dlg('<h2 style="margin-top:0">Nouvelle matière</h2><p class="mut" style="margin-top:0">Elle sera reliée à « '+esc(g.name)+' » dès que tu y ajoutes des chapitres.</p>'
     +fld('Nom','<input id="lsn" maxlength="40" '+ip+' autocomplete="off">')
     +'<div class="row" style="gap:12px;align-items:center;margin-top:10px"><label class="mut">Couleur <input id="lsc" type="color" value="'+COLS[(S.subjects||[]).length%COLS.length]+'"></label><button type="button" class="btn sm" id="lsi">Choisir une icône</button><span id="lsiv"></span></div>'
     +fld('Premier chapitre (facultatif)','<input id="lsch" maxlength="80" '+ip+' autocomplete="off">')
     +'<div class="row" style="margin-top:12px"><button class="btn pri" id="lsok">Créer la matière</button></div>');
    d.querySelector('#lsi').onclick=async()=>{const n=d.querySelector('#lsn').value.trim();const k=await window.iconPick(icon||(window.iconGuess?iconGuess(n):''),'Icône de la matière');if(k){icon=k;d.querySelector('#lsiv').innerHTML=window.iconSvg?iconSvg(k,22):''}};
    d.querySelector('#lsok').onclick=()=>{const n=d.querySelector('#lsn').value.trim(),col=d.querySelector('#lsc').value,cht=d.querySelector('#lsch').value.trim();
      if(!n){toast('Donne un nom à la matière');return}if(Object.values(SUBJ).some(v=>v.toLowerCase()===n.toLowerCase())){toast('Cette matière existe déjà');return}
      d.close();const sk='m'+uid();
      mut(()=>{(S.subjects=S.subjects||[]).push({k:sk,name:n,col,icon:icon||(window.iconGuess?iconGuess(n):'')});S.set.colors[sk]=col;syncSubjects();
        if(cht){const id='C'+uid();const c={id,s:SK2G[sk]||sk,n:0,t:cht,o:'',th:'',res:[],custom:1,ord:9999+S.custom.length};S.custom.push(c);CHS[id]=c;cst(id).s=sk;linkCh(id,gid)}},'Matière créée');
      toast('Matière « '+n+' » créée'+(cht?' avec son premier chapitre, relié à l’objectif':''));done()};
    setTimeout(()=>d.querySelector('#lsn').focus(),60);return}
  if(kind==='task'){const cats=(S.set.cats||[['Études']]).map(c=>c[0]);
    const d=dlg('<h2 style="margin-top:0">Nouvelle tâche</h2><p class="mut" style="margin-top:0">Reliée à « '+esc(g.name)+' ». Elle apparaît aussi dans le Calendrier et le Tableau de bord.</p>'
     +fld('Titre','<input id="ltt" maxlength="120" '+ip+' autocomplete="off">')
     +'<div class="grid g2">'+fld('Date (facultatif)','<input id="ltd" type="date" '+ip+'>')+fld('Heure (facultatif)','<input id="lth" type="time" '+ip+'>')+'</div>'
     +'<div class="grid g2">'+fld('Durée (min)','<input id="lte" type="number" min="5" step="5" value="30" '+ip+'>')+fld('Catégorie','<select id="ltc" '+ip+'>'+cats.map(c=>'<option'+((g.cat||'Études')===c?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select>')+'</div>'
     +'<div class="row" style="margin-top:12px"><button class="btn pri" id="ltok">Créer la tâche</button></div>');
    d.querySelector('#ltok').onclick=()=>{const t=d.querySelector('#ltt').value.trim();if(!t){toast('Donne un titre à la tâche');return}
      const o={t,date:d.querySelector('#ltd').value,time:d.querySelector('#lth').value,est:+d.querySelector('#lte').value||30,cat:d.querySelector('#ltc').value,goal:gid};d.close();
      mut(()=>{S.tasks.push(newTask(o))},'Tâche créée');toast('Tâche créée et reliée');done()};
    setTimeout(()=>d.querySelector('#ltt').focus(),60);return}
  if(kind==='rout'){const T=window.ROUT_TPL||[];const DW=['dim.','lun.','mar.','mer.','jeu.','ven.','sam.'];
    const d=dlg('<h2 style="margin-top:0">Nouvelle routine</h2><p class="mut" style="margin-top:0">Reliée à « '+esc(g.name)+' ». Pars d’un modèle ou crée la tienne.</p><div id="lrm">'
     +T.map(t=>'<button type="button" class="btn" data-k="'+t.k+'" style="width:100%;justify-content:flex-start;text-align:left;margin:3px 0;display:flex;flex-direction:column;align-items:flex-start;gap:2px"><b>'+esc(t.name)+'</b><span class="mut" style="font-size:12px">'+esc(t.d)+'</span></button>').join('')+'</div>'
     +'<h3 style="margin:14px 0 0">Ou ta propre routine</h3>'+fld('Nom','<input id="lrn" maxlength="60" '+ip+' autocomplete="off">')
     +'<div class="grid g2">'+fld('Heure','<input id="lrt" type="time" '+ip+'>')+fld('Fréquence','<select id="lrf" '+ip+'><option value="daily">Chaque jour</option><option value="weekly">Certains jours</option></select>')+'</div>'
     +'<div id="lrd" class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px;display:none">'+[1,2,3,4,5,6,0].map(i=>'<label class="row" style="gap:4px"><input type="checkbox" value="'+i+'">'+DW[i]+'</label>').join('')+'</div>'
     +fld('Étapes (une par ligne, facultatif)','<textarea id="lrs" rows="3" '+ip+'></textarea>')
     +'<div class="row" style="margin-top:12px"><button class="btn pri" id="lrok">Créer la routine</button></div>');
    const mk=o=>{d.close();mut(()=>{S.routines.push(Object.assign({id:uid(),log:{},start:TODAY(),goal:gid},o))},'Routine créée');toast('Routine « '+o.name+' » créée et reliée');done()};
    d.querySelector('#lrf').onchange=e=>{d.querySelector('#lrd').style.display=e.target.value==='weekly'?'flex':'none'};
    d.querySelector('#lrm').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;const t=T.find(x=>x.k===b.dataset.k);if(!t)return;mk({name:t.name,kind:t.k==='soir'?'evening':'',time:t.time,freq:t.freq,days:t.freq==='weekly'?t.days.slice():[0,1,2,3,4,5,6],steps:t.steps.map(x=>({id:uid(),t:x}))})};
    d.querySelector('#lrok').onclick=()=>{const n=d.querySelector('#lrn').value.trim();if(!n){toast('Donne un nom à la routine');return}const f=d.querySelector('#lrf').value;const days=f==='weekly'?[...d.querySelectorAll('#lrd input:checked')].map(i=>+i.value):[0,1,2,3,4,5,6];if(f==='weekly'&&!days.length){toast('Choisis au moins un jour');return}
      mk({name:n,time:d.querySelector('#lrt').value,freq:f,days,steps:d.querySelector('#lrs').value.split('\n').map(x=>x.trim()).filter(Boolean).map(x=>({id:uid(),t:x}))})};return}
};
})();

/* ---------- fiches de révision : tâche la veille, le soir même ou le lendemain du cours, ou rappel chaque soir ; rédaction possible avec l'IA ---------- */
(function(){
const src=id=>{const d=(S.docs||[]).filter(x=>x.ch===id).flatMap(x=>(x.pages||[]).filter(p=>p&&p.md).map(p=>p.md)).join('\n\n');const n=((S.cs||{})[id]||{}).n||'';return (d+(n?'\n\nNotes : '+n:'')).trim()};
window.ficheRow=function(id){const has=S.ficheTex&&S.ficheTex[id],lab=esc(chCode(id)+' '+chTitle(id));
  return `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><div class="grow" style="min-width:0">${line(S.fiche?.[id],`ficheTick('${esc(id)}',this.checked)`,lab)}</div>${has?`<button type="button" class="btn sm" data-a="fichesee" data-id="${esc(id)}">Voir la fiche</button>`:''}${aiVisible()?`<button type="button" class="btn sm" data-a="fichegen" data-id="${esc(id)}">${has?'Refaire':'Rédiger avec l’IA'}</button>`:''}</div>`};
ACT.fichegen=async function(el){const id=el.dataset.id;
  if(!(window.aiAvailable&&aiAvailable())){if(await confirmDlg('Connecter l’IA ?','Pour rédiger une fiche, l’IA a besoin d’une clé Gemini gratuite. Tu peux la coller dans Paramètres.','Aller dans Paramètres'))__setView('set');return}
  const t=src(id);
  if(!t&&!await confirmDlg('Aucun cours pour ce chapitre','Il n’y a ni cours converti ni notes pour « '+chTitle(id)+' ». L’IA rédigera une fiche à partir du titre seulement : vérifie-la bien.','Continuer'))return;
  el.disabled=true;el.textContent='Rédaction…';
  try{const smp=await window.appSvc.use('sample');
    const P='Rédige une fiche de révision en LaTeX (contenu du document seulement, sans préambule) pour le chapitre « '+chTitle(id)+' » de la matière « '+(SUBJ[chSubjKey(id)]||'')+' ». Adapte-toi à la matière : définitions, notions clés, formules ou règles s’il y en a, méthodes, exemples courts, pièges fréquents. Utilise \\section, \\subsection, itemize et les maths en $…$ ou \\[…\\]. Reste concis : une à deux pages. '+(t?'Appuie-toi uniquement sur ce cours, sans rien inventer :\n\n'+t.slice(0,24000):'Il n’y a pas de cours fourni : reste sur l’essentiel et classique, sans détail douteux.');
    const r=await smp(P,{label:'Rédaction de la fiche LaTeX',effort:'medium'});const tex=String(r.text||'').replace(/^```(?:latex|tex)?\s*|\s*```$/g,'').trim();
    mut(()=>{(S.ficheTex??={})[id]={tex,at:Date.now(),src:!!t}},'Fiche rédigée');toast('Fiche rédigée : « Voir la fiche »');render()}
  catch(e){el.disabled=false;el.textContent='Rédiger avec l’IA';toast('Rédaction impossible : '+(e.message||e))}};
const toMd=tex=>tex.replace(/\\section\*?\{([^}]*)\}/g,'\n## $1\n').replace(/\\subsection\*?\{([^}]*)\}/g,'\n### $1\n').replace(/\\begin\{(itemize|enumerate)\}|\\end\{(itemize|enumerate)\}/g,'').replace(/^\s*\\item\s*/gm,'- ').replace(/\\textbf\{([^}]*)\}/g,'**$1**').replace(/\\emph\{([^}]*)\}|\\textit\{([^}]*)\}/g,'*$1$2*');
ACT.fichesee=function(el){const id=el.dataset.id,f=(S.ficheTex||{})[id];if(!f)return;
  const d=dlg('<h2 style="margin-top:0">Fiche : '+esc(chTitle(id))+'</h2>'+(f.src?'':'<p class="tiny mut">Rédigée à partir du titre seulement : à vérifier.</p>')+'<div class="tabs" style="margin-bottom:8px"><button class="tab on" data-v="v">Aperçu</button><button class="tab" data-v="s">Code LaTeX</button></div><div id="fsv" class="rich" style="max-height:60vh;overflow:auto"></div><pre id="fss" hidden style="max-height:60vh;overflow:auto;white-space:pre-wrap;font-size:12px"></pre><div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn" id="fdl">Télécharger le .tex</button><button class="btn" id="fcp">Copier</button></div>');
  d.style.width='min(760px,96vw)';const v=d.querySelector('#fsv'),c=d.querySelector('#fss');c.textContent=f.tex;try{rich(v,toMd(f.tex))}catch(e){v.textContent=f.tex}
  d.querySelectorAll('.tabs .tab').forEach(b=>b.onclick=()=>{d.querySelectorAll('.tabs .tab').forEach(x=>x.classList.toggle('on',x===b));v.hidden=b.dataset.v!=='v';c.hidden=b.dataset.v!=='s'});
  d.querySelector('#fcp').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(f.tex).then(()=>toast('Code copié'),()=>toast('Copie impossible'))};
  d.querySelector('#fdl').onclick=async()=>{try{const dl=await window.appSvc.use('downloads');await dl.save({filename:'fiche-'+chTitle(id).replace(/[^\wÀ-ÿ-]+/g,'-')+'.tex',data:'\\documentclass[11pt]{article}\n\\usepackage[utf8]{inputenc}\n\\usepackage[T1]{fontenc}\n\\usepackage[french]{babel}\n\\usepackage{amsmath,amssymb}\n\\begin{document}\n'+f.tex+'\n\\end{document}\n'})}catch(e){toast('Téléchargement impossible')}}};
/* rappel du soir (option « chaque soir ») : une ligne à cocher par jour, avec ce que la personne a choisi */
const TODO={fc:'faire tes flashcards',ia:'générer tes fiches avec l’IA',ecrire:'écrire tes fiches'};
const todoOf=()=>{const a=(S.set.fichesTodo||[]).filter(k=>TODO[k]&&(k!=='ia'||aiVisible()));return a.length?a:['ecrire']};
window.ficheSoirRow=function(d){const a=todoOf(),txt=a.map(k=>TODO[k]),lab='Ce soir : '+(txt.length>1?txt.slice(0,-1).join(', ')+' et '+txt[txt.length-1]:txt[0]);
  return `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><div class="grow" style="min-width:0">${line(S.ficheSoir?.[d],`ficheSoirTick('${esc(d)}',this.checked)`,esc(lab))}</div>${a.includes('fc')?`<button type="button" class="btn sm" data-a="fichefc">Ouvrir les flashcards</button>`:''}</div>`};
window.ficheSoirTick=(d,on)=>mut(()=>{(S.ficheSoir??={})[d]=on},'Fiches du soir');
ACT.fichefc=()=>__setView('anki');
/* réglage dans Paramètres */
const WHEN=[['veille','La veille du cours'],['soir','Le soir même du cours'],['lendemain','Le lendemain du cours'],['jour','Un rappel chaque soir']];
const sv=VIEWS.set;VIEWS.set=function(){const h=sv.apply(this,arguments),w=S.set.fichesWhen||'veille',td=S.set.fichesTodo||['ecrire'];
  const opts=[['fc','Faire mes flashcards'],...(aiVisible()?[['ia','Générer mes fiches avec l’IA']]:[]),['ecrire','Écrire mes fiches moi-même']];
  const card=`<div class="card"><h2>Fiches de révision</h2><label style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" data-a="fichesopt" ${S.set.fiches?'checked':''} style="width:20px;height:20px;flex:none;margin-top:2px"><span>Ajouter une tâche pour préparer mes fiches<br><span class="tiny mut">Elle apparaît dans « À faire aujourd’hui », le Planning et le Calendrier. Tu peux la cocher, la déplacer à un autre jour, et, si l’IA est connectée, faire rédiger une fiche en LaTeX à partir du cours converti du chapitre.</span></span></label>
  ${S.set.fiches?`<div class="grid" style="gap:12px;margin-top:12px">${fld('Quand préparer tes fiches ?',sel('fichesWhen',WHEN,w,'data-c="fichewhen" aria-label="Quand préparer tes fiches"'))}
  ${w==='jour'?`<div class="f" style="display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--fg2)">Chaque soir, me rappeler de :${opts.map(([k,l])=>`<label style="display:flex;gap:10px;align-items:center;font-size:14px;color:var(--fg)"><input type="checkbox" data-c="fichetodo" data-k="${k}" ${td.includes(k)?'checked':''} style="width:20px;height:20px">${l}</label>`).join('')}<span class="tiny mut">Le rappel apparaît tous les soirs, avec les cours du jour s’il y en a.</span></div>`:''}</div>`:''}</div>`;
  const i=h.lastIndexOf('<div class="card"><h2>Questionnaire et effacement</h2>');return i>0?h.slice(0,i)+card+h.slice(i):h+card};
ACT.fichesopt=el=>{mut(()=>{S.set.fiches=el.checked},el.checked?'Fiches activées':'Fiches désactivées');render()};
CHG.fichewhen=el=>mut(()=>{S.set.fichesWhen=el.value},'Moment des fiches');
CHG.fichetodo=el=>{const k=el.dataset.k;let a=(S.set.fichesTodo||['ecrire']).filter(x=>x!==k);if(el.checked)a.push(k);if(!a.length){toast('Garde au moins un rappel');el.checked=true;return}mut(()=>{S.set.fichesTodo=a},'Rappel des fiches')};
})();


/* ---------- modifier mes réponses : questionnaire pré-rempli, fusion sans rien effacer ---------- */
(function(){
const clone=o=>JSON.parse(JSON.stringify(o));
const low=x=>String(x||'').trim().toLowerCase();
function gen(profile){const P0=window.PERSONALIZE;window.PERSONALIZE=null;let b;try{b=freshState()}finally{window.PERSONALIZE=P0}return P0?P0(clone(b),clone(profile)):b}
const chOfT=(T,k)=>(T.custom||[]).filter(c=>c.s===k);
ACT.editq=function(){
  const subjects=(S.subjects||[]).map(x=>({name:x.name,col:colOf(x.k),icon:x.icon||'',group:x.group||'',type:x.type||'autre',chapters:allIds().filter(id=>chSubjKey(id)===x.k).map(id=>chTitle(id))}));
  window.startOnboardingEdit({subjects})};
window.__applyProfileEdit=async function(oldP,newP){
  let T0,T1;try{T0=gen(oldP);T1=gen(newP)}catch(e){console.error(e);toast('Impossible d’appliquer les changements : '+(e.message||e));return}
  const sN=T=>new Map((T.subjects||[]).map(x=>[low(x.name),x]));const M0=sN(T0),M1=sN(T1);
  const inS=n=>(S.subjects||[]).find(x=>low(x.name)===n);
  const removed=[...M0.keys()].filter(n=>!M1.has(n)&&inS(n));
  let delOk=false;
  if(removed.length)delOk=await confirmDlg('Supprimer '+removed.length+' matière(s) ?','Tu as retiré : '+removed.map(n=>inS(n).name).join(', ')+'. Supprimer aussi ces matières et leurs chapitres ? Si tu fermes cette fenêtre, elles sont gardées.','Supprimer');
  const log=[];
  mut(()=>{
    /* réglages : seulement ceux que tes nouvelles réponses changent */
    for(const k of Object.keys(T1.set||{}))if(k!=='colors'&&JSON.stringify((T0.set||{})[k])!==JSON.stringify(T1.set[k])){S.set[k]=clone(T1.set[k]);log.push('réglage')}
    /* matières et chapitres */
    for(const [n,x1] of M1){let cur=inS(n);const x0=M0.get(n);
      if(!cur){const k='m'+uid();(S.subjects=S.subjects||[]).push({k,name:x1.name,col:x1.col,icon:x1.icon||'',group:x1.group||'',type:x1.type||'autre'});S.set.colors[k]=x1.col;syncSubjects();cur=inS(n);log.push('matière '+x1.name)}
      else if(x0){['col','icon','group','type'].forEach(f=>{if((x0[f]||'')!==(x1[f]||'')){cur[f]=x1[f];if(f==='col')S.set.colors[cur.k]=x1[f]}})}
      const have=new Set(allIds().filter(id=>chSubjKey(id)===cur.k).map(id=>low(chTitle(id))));
      const had=new Set(x0?chOfT(T0,x0.k).map(c=>low(c.t)):[]);
      for(const c of chOfT(T1,x1.k)){if(have.has(low(c.t))||had.has(low(c.t)))continue;
        const id='C'+uid();const ch={id,s:SK2G[cur.k]||cur.k,n:0,t:c.t,o:'',th:'',res:[],custom:1,ord:9999+S.custom.length};S.custom.push(ch);CHS[id]=ch;cst(id).s=cur.k;const d=T1.cs&&T1.cs[c.id]&&T1.cs[c.id].d;if(d)cst(id).d=d;have.add(low(c.t));log.push('chapitre')}}
    if(delOk)for(const n of removed){const x=inS(n);if(!x)continue;for(const id of allIds().filter(id=>chSubjKey(id)===x.k)){const i=S.custom.findIndex(c=>c.id===id);if(i>=0)S.custom.splice(i,1);delete CHS[id];delete S.cs[id]}S.subjects=S.subjects.filter(y=>y!==x);log.push('suppression')}
    syncSubjects();
    /* objectif principal renommé, nouveaux objectifs, nouvelles routines */
    const g0=(T0.goals||[])[0],g1=(T1.goals||[])[0];
    if(g0&&g1&&low(g0.name)!==low(g1.name)){const g=S.goals.find(x=>low(x.name)===low(g0.name));if(g){g.name=g1.name;g.cat=g1.cat||g.cat;log.push('objectif')}}
    const gNames=new Set((T0.goals||[]).map(x=>low(x.name)));
    for(const g of (T1.goals||[]).slice(1))if(!gNames.has(low(g.name))&&!S.goals.some(x=>low(x.name)===low(g.name))){S.goals.push(Object.assign(clone(g),{id:'g'+uid()}));log.push('objectif')}
    const rNames=new Set((T0.routines||[]).map(x=>low(x.name)));
    for(const r of (T1.routines||[]))if(!rNames.has(low(r.name))&&!S.routines.some(x=>low(x.name)===low(r.name))){S.routines.push(Object.assign(clone(r),{id:uid(),log:{}}));log.push('routine')}
    /* cours fixes et activités de la semaine : ajoutés, retirés ou modifiés */
    const ek=e=>[low(e.t),((e.rec&&e.rec.days)||[]).join(','),e.start||'',e.end||'',(e.rec&&e.rec.every)||1,(e.rec&&e.rec.end)||'',low(e.sjn||'')].join('|');
    const E0=new Set((T0.events||[]).filter(e=>e.rec).map(ek)),E1=new Set((T1.events||[]).filter(e=>e.rec).map(ek));
    const gone=[...E0].filter(k=>!E1.has(k));if(gone.length){const n=S.events.length;S.events=S.events.filter(e=>!(e.rec&&gone.includes(ek(e))));if(S.events.length<n)log.push('cours retiré')}
    for(const e of (T1.events||[]))if(e.rec&&!E0.has(ek(e))&&!S.events.some(x=>ek(x)===ek(e))){const sj=e.sjn?S.subjects.find(x=>low(x.name)===low(e.sjn)):null;S.events.push(Object.assign(clone(e),{id:uid(),sk:sj?sj.k:''}));log.push('cours fixe')}
  },'Réponses modifiées');
  window.setProfile(newP);applyTheme();render();
  toast(log.length?'Changements appliqués, rien n’a été effacé'+(delOk?' (sauf les matières retirées)':''):'Aucun changement à appliquer')};
})();

/* ---------- IA : panneau de progression (secondes, étapes, texte qui arrive, Annuler, Réessayer) ---------- */
(function(){
const st=document.createElement('style');st.textContent=`
#aiprogs{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:90;display:flex;flex-direction:column;gap:8px;width:min(440px,calc(100vw - 24px));pointer-events:none}
.aiprog{pointer-events:auto;background:var(--bg2);border:1px solid var(--line,rgba(127,127,127,.25));border-radius:14px;padding:12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.35);color:var(--fg);animation:aipIn .22s cubic-bezier(.2,.8,.2,1)}
.aiprog.out{animation:aipOut .18s ease-in forwards}
@keyframes aipIn{from{opacity:0;transform:translateY(8px)}}@keyframes aipOut{to{opacity:0;transform:translateY(8px)}}
.aiprog .h{display:flex;align-items:center;gap:8px;font-size:14px}.aiprog .h b{font-weight:600}.aiprog .sec{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--fg2);font-size:13px}
.aiprog .bar{height:4px;border-radius:4px;background:color-mix(in srgb,var(--fg) 12%,transparent);margin:10px 0 8px;overflow:hidden;position:relative}
.aiprog .bar i{position:absolute;inset:0 auto 0 0;width:8%;background:var(--ac);border-radius:4px;transition:width .4s ease}
.aiprog.think .bar::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--fg) 25%,transparent),transparent);transform:translateX(-100%);animation:aipShim 1.4s linear infinite}
@keyframes aipShim{to{transform:translateX(100%)}}
.aiprog .stp{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--fg3)}.aiprog .stp span.on{color:var(--fg)}.aiprog .stp span.ok{color:var(--fg2)}.aiprog .stp span.ok::before{content:"✓ "}
.aiprog .prev{font-size:12px;color:var(--fg2);margin-top:8px;max-height:3.2em;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}
.aiprog .prev:empty{display:none}
.aiprog .acts{display:flex;gap:8px;justify-content:flex-end;margin-top:10px}
.aiprog .err{font-size:13px;color:var(--fg);margin-top:8px}
.aiprog .dot{width:8px;height:8px;border-radius:50%;background:var(--ac);flex:none}
.aiprog.think .dot{animation:aipDot 1s ease-in-out infinite alternate}@keyframes aipDot{to{opacity:.3}}
.aiprog.bad .dot{background:var(--bad)}
@media(max-width:640px){#aiprogs{bottom:calc(76px + env(safe-area-inset-bottom))}}
@media(prefers-reduced-motion:reduce){.aiprog,.aiprog.out,.aiprog.think .bar::after,.aiprog.think .dot{animation:none}}
.msg.live .lv{color:var(--fg2);font-size:13px;display:flex;align-items:center;gap:8px}.msg.live .lv .dot{width:7px;height:7px;border-radius:50%;background:var(--ac);animation:aipDot 1s ease-in-out infinite alternate}
`;document.head.appendChild(st);
const STEPS=['Envoi','Réflexion','Rédaction','Mise en forme'];
function box(){let b=document.getElementById('aiprogs');if(!b){b=document.createElement('div');b.id='aiprogs';b.setAttribute('aria-live','polite');document.body.appendChild(b)}return b}
window.__aiProg=function(label){
  const el=document.createElement('div');el.className='aiprog think';
  el.innerHTML=`<div class="h"><span class="dot"></span><b class="ttl"></b><span class="sec">0 s</span></div><div class="bar"><i></i></div><div class="stp">${STEPS.map(s=>`<span>${s}</span>`).join('')}</div><div class="prev"></div><div class="acts"><button type="button" class="btn sm" data-x="cancel">Annuler</button></div>`;
  el.querySelector('.ttl').textContent=label||'L’IA réfléchit…';
  box().appendChild(el);
  const t0=Date.now(),secEl=el.querySelector('.sec'),bar=el.querySelector('.bar i');let cur=0,gone=false;
  const iv=setInterval(()=>{if(!el.isConnected){clearInterval(iv);return}secEl.textContent=Math.round((Date.now()-t0)/1000)+' s';
    if(cur===2){const w=parseFloat(bar.style.width)||30;bar.style.width=Math.min(58,w+1.2)+'%'}},1000);
  const P={ctl:null,
    step(n){cur=n;[...el.querySelectorAll('.stp span')].forEach((s,i)=>{s.className=i+1<n?'ok':i+1===n?'on':''});
      bar.style.width=[0,10,30,62,100][n]+'%';el.classList.toggle('think',n<3);
      if(n===2&&!label)el.querySelector('.ttl').textContent='L’IA réfléchit…';if(n===3&&!label)el.querySelector('.ttl').textContent='L’IA écrit…'},
    text(t){const pv=el.querySelector('.prev');pv.textContent=t.replace(/\s+/g,' ').slice(-180);bar.style.width=Math.min(95,62+Math.log10(1+t.length)*9)+'%'},
    note(t){const pv=el.querySelector('.prev');if(pv)pv.textContent=t;cur=1;P.step(1)},
    done(){clearInterval(iv);P.close()},
    close(){if(gone)return;gone=true;clearInterval(iv);el.classList.add('out');setTimeout(()=>el.remove(),200)},
    fail(msg,retry,giveUp){clearInterval(iv);el.classList.remove('think');el.classList.add('bad');el.querySelector('.ttl').textContent='L’IA n’a pas pu répondre';
      el.querySelector('.bar').remove();el.querySelector('.stp').remove();el.querySelector('.prev').remove();secEl.textContent=Math.round((Date.now()-t0)/1000)+' s';
      const e=document.createElement('div');e.className='err';e.textContent=msg;el.insertBefore(e,el.querySelector('.acts'));
      el.querySelector('.acts').innerHTML=(retry?'<button type="button" class="btn sm pri" data-x="retry">Réessayer</button>':'')+'<button type="button" class="btn sm" data-x="close">Fermer</button>';
      el.onclick=ev=>{const x=ev.target.closest('[data-x]');if(!x)return;gone=true;el.remove();if(x.dataset.x==='retry')retry();else giveUp()}}};
  el.addEventListener('click',ev=>{const x=ev.target.closest('[data-x="cancel"]');if(x&&P.ctl&&P.ctl.abort)P.ctl.abort()});
  return P};
})();

/* ---------- échéances : barrées une fois passées, case à cocher, date modifiable sur place ---------- */
(function(){
const st=document.createElement('style');st.textContent=`
.dlrow{align-items:center}.dlrow .dlck{width:20px;height:20px;border-radius:6px;border:1.5px solid var(--fg3);background:transparent;display:grid;place-items:center;flex:none;cursor:pointer;padding:0;color:var(--onac,#000)}
.dlrow .dlck.on{background:var(--ac);border-color:var(--ac)}.dlrow .dlck svg{width:13px;height:13px;opacity:0}.dlrow .dlck.on svg{opacity:1}
.dlrow.past .dlt,.dlrow.fin .dlt{text-decoration:line-through;text-decoration-color:var(--fg3)}.dlrow.past,.dlrow.fin{opacity:.62}
.dlrow .dldate{font:inherit;font-size:12px;color:var(--fg2);background:transparent;border:1px solid transparent;border-radius:8px;padding:2px 6px;min-height:28px;max-width:150px}
.dlrow .dldate:hover,.dlrow .dldate:focus{border-color:var(--fg3)}
.dlrow .dlst{font-size:12px;color:var(--fg2);white-space:nowrap}
`;document.head.appendChild(st);
const CK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
window.dlRow=function(d,o){o=o||{};const t=TODAY(),past=!!(d.date&&d.date<t);
  const right=d.done?'<span class="dlst">Terminée</span>':past?'<span class="dlst">Passée</span>':(d.date?'<b>'+cdown(d.date)+'</b>':'');
  return`<div class="li dlrow ${past?'past':''} ${d.done?'fin':''}"><button type="button" class="dlck ${d.done?'on':''}" data-a="dltog" data-id="${d.id}" aria-pressed="${d.done?'true':'false'}" aria-label="${d.done?'Marquer comme non terminée':'Marquer comme terminée'}">${CK}</button>
  <span class="grow"><b class="dlt">${esc(d.t)}</b>${o.goal&&d.goal?` <span class="tag">${esc((S.goals.find(g=>g.id===d.goal)||{}).name||'')}</span>`:''}<div class="tag"><input type="date" class="dldate" data-dlid="${d.id}" value="${d.date||''}" aria-label="Date de l’échéance">${d.time?' · '+d.time+(d.end?'–'+d.end:''):''}${!d.date?' date inconnue, à vérifier':''}${o.notes&&d.notes?'<br>'+esc(d.notes):''}</div></span>${relPill(d.rel)}${right}${o.edit!==false?`<button class="btn sm" data-a="editdl" data-id="${d.id}">Modifier</button>`:''}</div>`};
ACT.dltog=el=>{const d=S.deadlines.find(x=>x.id===el.dataset.id);if(!d)return;const v=!d.done;mut(()=>{d.done=v},(v?'Échéance terminée : ':'Échéance rouverte : ')+d.t);toast(v?'Échéance cochée':'Échéance décochée',true)};
document.addEventListener('change',e=>{const i=e.target.closest&&e.target.closest('.dldate');if(!i)return;const d=S.deadlines.find(x=>x.id===i.dataset.dlid);if(!d||d.date===i.value)return;
  const v=i.value;mut(()=>{d.date=v},'Date changée : '+d.t);toast(v?'Nouvelle date : '+fmtY(v):'Date retirée',true)},true);
})();

/* ---------- Calendrier > Emploi du temps : les cours fixes, modifiables comme dans le questionnaire ---------- */
(function(){
const JR=['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'],ORD=[1,2,3,4,5,6,0];
const RY=[[1,'Chaque semaine'],[2,'Une semaine sur deux'],[3,'Une semaine sur trois'],[4,'Une semaine sur quatre']];
const isEdt=e=>e&&e.rec&&e.rec.f==='weekly'&&(e.cat==='Études'||e.sk||e.edt);
const L=()=>S.events.filter(isEdt).sort((a,b)=>(ORD.indexOf((a.rec.days||[0])[0])-ORD.indexOf((b.rec.days||[0])[0]))||((a.start||'')<(b.start||'')?-1:1));
const opt=(v,t,cur)=>`<option value="${esc(String(v))}" ${String(v)===String(cur)?'selected':''}>${esc(t)}</option>`;
window.edtView=function(){const rows=L(),SB=(S.subjects||[]).filter(x=>x&&x.k&&x.name);
  const row=e=>`<div class="edtr" data-eid="${e.id}">
   <input type="text" data-f="t" value="${esc(e.t||'')}" placeholder="Intitulé" aria-label="Intitulé" style="flex:2;min-width:140px">
   <select data-f="sk" aria-label="Matière"><option value="">Matière (facultatif)</option>${SB.map(x=>opt(x.k,x.name,e.sk)).join('')}</select>
   <select data-f="day" aria-label="Jour">${ORD.map(i=>opt(i,JR[i],(e.rec.days||[])[0])).join('')}</select>
   <label class="mu">De <input type="time" data-f="start" value="${esc(e.start||'')}"></label><label class="mu">à <input type="time" data-f="end" value="${esc(e.end||'')}"></label>
   <select data-f="every" aria-label="Rythme">${RY.map(r=>opt(r[0],r[1],e.rec.every||1)).join('')}</select>
   <label class="mu">Du <input type="date" data-f="from" value="${esc(e.date||'')}"></label><label class="mu">au <input type="date" data-f="to" value="${esc(e.rec.end||'')}"></label>
   <button type="button" class="btn sm ghost bad" data-a="edtdel" data-id="${e.id}" aria-label="Retirer ce cours">Retirer</button></div>`;
  return`<div class="card"><p class="mut" style="margin-top:0">Tes cours fixes, répétés chaque semaine (ou une semaine sur deux). « Du » et « au » servent par exemple à séparer le premier et le deuxième semestre : ajoute les cours du deuxième semestre avec leurs propres dates. Les changements apparaissent tout de suite dans le calendrier.</p>
   ${rows.map(row).join('')||'<p class="mut">Aucun cours fixe pour l’instant.</p>'}
   <div class="row" style="margin-top:10px"><button class="btn pri" data-a="edtadd">+ Ajouter un cours</button></div></div>`};
const st=document.createElement('style');st.textContent='.edtr{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 0;border-bottom:1px solid color-mix(in srgb,var(--fg) 10%,transparent)}.edtr:last-of-type{border-bottom:0}.edtr label{display:inline-flex;align-items:center;gap:6px;font-size:13px}.edtr input,.edtr select{min-height:36px}';document.head.appendChild(st);
const first=(from,wd)=>{let d=from||TODAY();for(let i=0;i<8&&new Date(d+'T12:00').getDay()!==wd;i++)d=addD(d,1);return d};
ACT.edtadd=()=>{const wd=1;mut(()=>{S.events.push({id:uid(),t:'Nouveau cours',type:'event',date:first(TODAY(),wd),start:'08:00',end:'10:00',cat:'Études',notes:'',sk:'',edt:1,rec:{f:'weekly',every:1,end:'',days:[wd]}})},'Cours ajouté à l’emploi du temps');
  setTimeout(()=>{const r=document.querySelector('.edtr[data-eid="'+S.events[S.events.length-1].id+'"]');const i=r&&r.querySelector('[data-f=t]');if(i){i.focus();i.select()}},60)};
ACT.edtdel=el=>{const e=S.events.find(x=>x.id===el.dataset.id);if(!e)return;mut(()=>{S.events=S.events.filter(x=>x!==e)},'Cours retiré : '+e.t);toast('Cours retiré',true)};
document.addEventListener('change',ev=>{const f=ev.target.closest&&ev.target.closest('.edtr [data-f]');if(!f)return;const r=f.closest('.edtr'),e=S.events.find(x=>x.id===r.dataset.eid);if(!e)return;
  const k=f.dataset.f,v=f.value;
  mut(()=>{if(k==='t')e.t=v||'Cours';else if(k==='sk'){e.sk=v;const sj=S.subjects.find(x=>x.k===v);e.sjn=sj?sj.name:''}
    else if(k==='day'){e.rec.days=[+v];e.date=first(e.date<TODAY()?e.date:TODAY(),+v)}
    else if(k==='start')e.start=v;else if(k==='end')e.end=v;else if(k==='every')e.rec.every=+v||1;
    else if(k==='from')e.date=first(v||TODAY(),(e.rec.days||[1])[0]);else if(k==='to')e.rec.end=v},'Emploi du temps modifié')},true);
})();

/* ---------- flashcards : seule la carte se retourne (le reste de l'écran ne bouge pas) ---------- */
(function(){
if(typeof window.fcDraw!=='function')return;
const d0=window.fcDraw;let last=null;
window.fcDraw=function(){const before=last;const r=d0.apply(this,arguments);
  try{if(!rv){last=null;return r}
    const key=rv.cid+'|'+rv.i+'|'+(rv.set||'')+'|'+rv.flt,now={key,back:!!rv.back};last=now;
    if(before&&before.key===key&&before.back!==now.back&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const c=document.querySelector('#fcv .fccard');
      if(c&&c.animate){c.style.transformOrigin='50% 50%';
        c.animate([{transform:'perspective(1200px) rotateY('+(now.back?'-':'')+'90deg)',opacity:.6},{transform:'perspective(1200px) rotateY(0deg)',opacity:1}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'})}}}catch(e){}
  return r};
})();

/* ---------- tablette et ordinateur : le menu de gauche et la page défilent chacun de leur côté ---------- */
(function(){
const st=document.createElement('style');st.textContent=`@media (min-width:641px) and (min-height:501px){
 html body .app{height:100vh;height:100dvh;overflow:hidden}
 html body .app>.main{height:100%;max-height:100%;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
 html body .app>.side{max-height:calc(100dvh - 24px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none}
 html body .app>.side::-webkit-scrollbar{display:none}}`;document.head.appendChild(st);
/* nouvelle page : on repart du haut */
let key='';const r0=window.render;
window.render=function(){const r=r0.apply(this,arguments);try{const k=(window.__getView?__getView():'')+'|'+JSON.stringify((window.tab||{})[__getView&&__getView()]||'').slice(0,60);
  if(k.split('|')[0]!==key.split('|')[0]){const m=document.querySelector('.app>.main');if(m)m.scrollTop=0}key=k}catch(e){}return r};
try{render=window.render}catch(e){}
/* pavé tactile ou souris : un glissement horizontal sur la page change de page ; sur le menu de gauche, rien ne bouge */
let acc=0,lastT=0,lock=0;
addEventListener('wheel',e=>{const t=e.target;if(!t.closest||!t.closest('.app>.main')||t.closest('dialog,#modal,#fcv,#tour'))return;
  if(Math.abs(e.deltaX)<=Math.abs(e.deltaY)*1.5)return;
  for(let el=t;el&&!el.classList.contains('main');el=el.parentElement){const s=getComputedStyle(el);if((s.overflowX==='auto'||s.overflowX==='scroll')&&el.scrollWidth>el.clientWidth+4)return}
  const now=Date.now();if(now-lastT>250)acc=0;lastT=now;if(now<lock)return;acc+=e.deltaX;
  if(Math.abs(acc)>140&&window.__swipe){lock=now+700;const d=acc>0?1:-1;acc=0;__swipe(d)}},{passive:true});
})();

/* ---------- Paramètres : animation du cerveau à l'ouverture ---------- */
(function(){
const vs=VIEWS.set;
VIEWS.set=function(){const h=vs.apply(this,arguments);let on=true;try{on=localStorage.getItem('espace_intro_off')!=='1'}catch(e){}
  return h+`<div class="card" style="margin-top:16px"><h2>Ouverture du site</h2><label class="sw" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-a="introtog" ${on?'checked':''}> Animation du cerveau qui se rassemble à l’ouverture</label><p class="tiny mut" style="margin:6px 0 0">Environ 2 secondes, une fois par visite. Un appui la passe. Elle ne se joue pas si ton appareil demande de réduire les animations.</p><button class="btn sm" style="margin-top:8px" data-a="introplay">Revoir l’animation</button></div>`};
ACT.introtog=el=>{try{localStorage.setItem('espace_intro_off',el.checked?'0':'1')}catch(e){}toast(el.checked?'Animation activée':'Animation désactivée')};
ACT.introplay=()=>{try{sessionStorage.removeItem('espace_intro_seen');localStorage.setItem('espace_intro_off','0')}catch(e){}const s=document.createElement('script');s.src='js/intro.js?r='+Date.now();document.body.appendChild(s)};
})();
