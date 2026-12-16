/* Visite guidée : fond assombri, élément mis en lumière, flèche et bulle. Accessible au clavier. */
(function(){
const STEPS=[
 /* ---- Tableau de bord ---- */
 {sec:'Tableau de bord',v:'dash',click:'.ddots button[data-v="0"]',sel:'#dpager',t:'Ton tableau de bord',x:'Un grand carré à pages : la première montre « Bonjour » et le cerveau. Tu reviens ici à tout moment avec « Tableau de bord » dans le menu.'},
 {sec:'Tableau de bord',v:'dash',click:'.ddots button[data-v="0"]',sel:'#brainslot',opt:1,t:'Le cerveau',x:'Chaque point est une zone de l’appli (Études, Perso, Pro). Touche une zone pour l’ouvrir. Le cerveau tourne tout seul.'},
 {sec:'Tableau de bord',v:'dash',click:'.ddots button[data-v="0"]',sel:'.dnext',t:'La petite flèche',x:'Touche la flèche, ou glisse vers la gauche, pour passer à la page suivante. Les points en bas indiquent où tu es.'},
 {sec:'Tableau de bord',v:'dash',click:'.ddots button[data-v="1"]',sel:{tx:'À faire aujourd’hui'},t:'À faire aujourd’hui',x:'Tout ce qui est prévu : cours, révisions, exercices, tâches, routines. Déplie une catégorie avec la flèche, coche ce qui est fait.'},
 {sec:'Tableau de bord',v:'dash',click:'.ddots button[data-v="1"]',sel:{tx:'Cette semaine'},t:'Cette semaine',x:'Chaque pastille est un jour, avec le nombre de chapitres prévus. Touche un jour pour voir son détail.'},
 /* ---- Calendrier ---- */
 {sec:'Calendrier',v:'cal',sel:'.main .tabs',t:'Calendrier : cinq vues',x:'Jour, Semaine, Mois, Année et Échéances. Change de vue avec ces onglets.'},
 {sec:'Calendrier',v:'cal',click:{tx:'Semaine',in:'.main .tab'},sel:'.main .tabs ~ *',t:'La vue Semaine',x:'Tes séances, tes événements et tes routines, jour par jour. Touche un élément pour le modifier ou le déplacer.'},
 {sec:'Calendrier',v:'cal',sel:'[data-a="caladd"]',t:'Ajouter depuis le calendrier',x:'Ajoute une tâche, un événement, une séance, un chapitre, une échéance, un objectif ou une routine pour le jour affiché. Touche aussi un créneau vide de la grille pour préremplir l’heure.'},
 {sec:'Calendrier',v:'cal',click:{tx:'Mois',in:'.main .tab'},sel:'.main .tabs ~ *',t:'La vue Mois',x:'Une vue d’ensemble du mois pour repérer les semaines chargées.'},
 {sec:'Calendrier',v:'cal',click:{tx:'Échéances',in:'.main .tab'},sel:'.main .tabs ~ *',t:'Les échéances',x:'Tes dates importantes : examens, rendus, concours. Tu peux en ajouter dans la page Objectifs.'},
 {sec:'Calendrier',v:'cal',click:{tx:'Jour',in:'.main .tab'},sel:'[data-a="calnav"][data-v="1"]',t:'Naviguer dans le temps',x:'Les flèches avancent ou reculent, et « Aujourd’hui » te ramène à la date du jour.'},
 /* ---- Études ---- */
 {sec:'Études',z:'etu',v:'etu',sel:{tx:'Tes matières'},t:'Études : tes matières',x:'Toutes tes matières avec leur couleur. Touche une matière pour voir ses chapitres et ses fichiers.'},
 {sec:'Études',z:'etu',v:'etu',sel:'[data-a="addsubj"]',t:'Ajouter une matière',x:'Ajoute ou supprime une matière à tout moment. Les chapitres, les flashcards et les statistiques suivent.'},
 {sec:'Études',z:'etu',v:'etu',sel:{tx:'Progression'},t:'Progression',x:'Ton avancement par matière : chapitres vus, révisés, maîtrisés.'},
 {sec:'Études',z:'etu',v:'etu',sel:{tx:'Prochaines échéances'},opt:1,t:'Prochaines échéances',x:'Les prochaines dates à ne pas rater, et ce qui est en retard juste en dessous.'},
 {sec:'Études',z:'etu',v:'etu',sel:'.pgnav',t:'Glisse de page en page',x:'Dans un menu comme Études, tu passes d’une page à la suivante en glissant le doigt vers la gauche ou la droite (sur ordinateur : les flèches ← → du clavier). Les petits points et les flèches en bas font la même chose et montrent où tu es.'},
 {sec:'Études',z:'etu',v:'etu',sel:'.side',t:'Change d’onglet en glissant',x:'Glisse avec deux doigts vers la gauche ou la droite pour passer d’un onglet principal à l’autre (Tableau de bord, Calendrier, Études, Routines…). Sur les pages sans sous-pages, un seul doigt suffit, et à la dernière page d’un menu, continuer à glisser passe à l’onglet suivant. Sur ordinateur : Maj + flèches ← →.'},
 /* ---- Planning ---- */
 {sec:'Planning',z:'etu',v:'study',sel:'.main .tabs',t:'Planning',x:'« Révisions » montre ton planning par période, « Tous les chapitres » la liste complète de tes chapitres.'},
 {sec:'Planning',z:'etu',v:'study',sel:'[data-a="newch"]',t:'Ajouter un chapitre',x:'Crée un chapitre : choisis la matière, le nom et la date prévue. Tu peux aussi y joindre des fichiers.'},
 {sec:'Planning',z:'etu',v:'study',sel:['[data-a="spl"][data-v="distrib"]','[data-a="replan"]'],t:'Organiser le planning',x:'« Répartir les non planifiés » place tes chapitres sur les jours libres. Tu peux aussi réorganiser une période, décaler à partir d’un jour, ou déplanifier.'},
 {sec:'Planning',z:'etu',v:'study',sel:'[data-a="replan"]',t:'Replanifier les retards',x:'Un chapitre en retard ? Un clic le replace automatiquement sur les prochains jours.'},
 {sec:'Planning',z:'etu',v:'study',sel:'[data-a="pause"]',opt:1,t:'Mettre en pause',x:'Une semaine de vacances ou de maladie : mets une période en pause, le planning s’adapte.'},
 {sec:'Planning',z:'etu',v:'js',sel:'.main h1',t:'Mes révisions',x:'Coche un cours ou un exercice : ses révisions espacées (J+1, J+3, J+7…) apparaissent ici, pour savoir quand le revoir.'},
 /* ---- Flashcards ---- */
 {sec:'Flashcards',z:'etu',v:'anki',sel:'.main .tabs',t:'Flashcards',x:'Le Générateur (avec l’IA, si tu l’as connectée), Importer (depuis un fichier texte ou un collage, sans IA) et tes Flashcards à réviser.'},
 {sec:'Flashcards',z:'etu',v:'anki',ai:1,sel:{tx:'Comment ça marche'},opt:1,t:'Le générateur',x:'Choisis un chapitre, le générateur fabrique des cartes que tu importes dans tes flashcards.'},
 {sec:'Flashcards',z:'etu',v:'anki',click:{tx:'Flashcards',in:'.main .tab'},sel:'.main .tabs ~ *',t:'Réviser tes cartes',x:'Les cartes à revoir reviennent au bon moment. Note chaque carte selon ta facilité : la prochaine révision s’ajuste.'},
 /* ---- Exercices et ressources ---- */
 {sec:'Exercices et ressources',z:'etu',v:'ex',sel:'.main .tabs',t:'Exercices',x:'« Tous les exercices », le « Carnet d’erreurs » pour noter ce que tu rates, et les « Annales ».'},
 {sec:'Exercices et ressources',z:'etu',v:'res',sel:'.main h1',t:'Ressources',x:'Tes dossiers par matière : cours, fichiers, flashcards et fichiers d’erreurs. Tu peux y déposer tes PDF et images.'},
 /* ---- Objectifs et tâches ---- */
 {sec:'Objectifs et tâches',z:'etu',v:'goals',sel:'[data-a="newgoal"]',t:'Objectifs et concours',x:'Crée un objectif (un diplôme, un concours, une note à atteindre) et suis-le.'},
 {sec:'Objectifs et tâches',z:'etu',v:'goals',sel:{tx:'Dates et échéances'},t:'Dates et documents',x:'Les dates clés de l’objectif, les documents à préparer, les tâches administratives et tes notes.'},
 {sec:'Objectifs et tâches',z:'etu',v:'goals',sel:{tx:'Relier à cet objectif'},t:'Relier à un objectif',x:'Relie des matières, des chapitres, des tâches et des fichiers à l’objectif. Son avancement se calcule tout seul.'},
 {sec:'Objectifs et tâches',z:'etu',v:'tasks',sel:'[data-a="newtask"]',t:'Tâches et projets',x:'Ajoute une tâche avec une date, une priorité, une répétition éventuelle. Les projets scolaires (exposé, mémoire) sont ici.'},
 /* ---- Statistiques ---- */
 {sec:'Statistiques',z:'etu',v:'stats',sel:'.main .tabs',t:'Suivi et statistiques',x:'Choisis la période : jour, semaine, mois, année ou global.'},
 {sec:'Statistiques',z:'etu',v:'stats',sel:{tx:'Temps par jour'},t:'Ton temps de travail',x:'Le temps passé chaque jour, la répartition par matière et ta régularité sur 30 jours.'},
 {sec:'Statistiques',z:'etu',v:'stats',ai:1,sel:'[data-a="aibilan"]',opt:1,t:'Un bilan commenté',x:'Demande un commentaire à l’IA sur ta période.'},
 /* ---- Perso ---- */
 {sec:'Perso et routines',z:'perso',v:'perso',sel:'.main .tabs',t:'Perso',x:'Ton espace personnel, séparé des études. Tâches d’un côté, ressources de l’autre.'},
 {sec:'Perso et routines',z:'perso',v:'rout',sel:'[data-a="newrout"]',t:'Routines et habitudes',x:'Crée une routine (sport, lecture, sommeil…) avec les jours de la semaine. Coche-la chaque jour pour suivre ta régularité.'},
 /* ---- Pro ---- */
 {sec:'Pro',z:'pro',v:'pro',sel:'.main .tabs',t:'Pro',x:'Ton espace professionnel : tâches et ressources, séparés de tes études.'},
 {sec:'Pro',z:'pro',v:'stage',sel:'.main h1',t:'Stages',x:'Note les entreprises et les postes visés, et suis l’état de chaque candidature.'},
 /* ---- Assistant ---- */
 {sec:'Assistant',v:'ai',ai:1,sel:{tx:'Analyses rapides'},t:'Assistant (IA)',x:'Des analyses en un clic : replanifier les retards, alléger les journées chargées, repérer les matières délaissées.'},
 {sec:'Assistant',v:'ai',ai:1,sel:{tx:'Discussion'},t:'Discuter avec l’assistant',x:'Pose une question sur ton planning. L’assistant utilise ta clé Gemini, et rien n’est envoyé sans ton accord.'},
 /* ---- Paramètres et sauvegarde ---- */
 {sec:'Paramètres et sauvegarde',v:'set',sel:{tx:'Apparence et planning'},t:'Apparence',x:'Clair ou sombre, couleur d’accent, couleur de fond, taille du texte, fond animé et cerveau 3D.'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:{tx:'Couleurs des matières'},t:'Couleurs des matières',x:'Change la couleur de chaque matière : elle sert partout (calendrier, statistiques).'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:'[data-a="newspace"]',t:'Mes espaces',x:'Ajoute les espaces prêts à l’emploi Finances (budget du mois, dépenses) et Sport (séances, minutes par semaine), ou crée les tiens (Musique, Association…) : ils apparaissent dans le menu, le tableau de bord et le calendrier.'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:'#approk',t:'Aperçu de l’apparence',x:'Les changements d’apparence s’affichent d’abord dans l’aperçu. Touche Appliquer pour les garder, Annuler pour les abandonner.'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:{tx:'Catégories'},opt:1,t:'Catégories et priorités',x:'Tes catégories de tâches, tes priorités et tes rappels.'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:{tx:'Sauvegarde'},t:'Exporter tes données',x:'Tes données restent dans ton navigateur. Exporte un fichier de temps en temps : c’est ta vraie sauvegarde. Tu peux le réimporter ici.'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:{tx:'Points de restauration'},opt:1,t:'Points de restauration',x:'Une photo de ton espace à un instant donné, pour revenir en arrière après une erreur.'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:'#drvcard',opt:1,t:'Sauvegarde Google Drive',x:'Connecte ton compte Google : une copie automatique est gardée dans un dossier privé de ton Drive, pour tout retrouver sur un autre appareil.'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:'#gccard',opt:1,t:'Google Agenda',x:'Active la synchronisation : tes tâches, révisions et routines vont dans un agenda « Neuronly » de ton compte Google, et tes événements Google s’affichent hachurés dans le Calendrier. Tu la retrouves aussi dans « Mon compte ».'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:'#mydata',t:'Tes données et leur sécurité',x:'Ce qui est stocké, où, et comment tout effacer. Tu peux aussi refaire le questionnaire ou laisser ton avis.'},
 {sec:'Paramètres et sauvegarde',v:'set',sel:'#tourcard',t:'Revoir cette visite',x:'Tu peux la relancer en entier, ou reprendre à une rubrique précise, quand tu veux.'}
];
const SECS=[...new Set(STEPS.map(s=>s.sec))];
window.TOUR_SECTIONS=SECS;
let i=0,list=[],ov,spot,bub,prev,dirn=1;
const reduce=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
function vis(e){if(!e)return false;const r=e.getBoundingClientRect();return r.width>4&&r.height>4&&getComputedStyle(e).visibility!=='hidden'}
function one(s){try{
  if(typeof s==='string')return document.querySelector(s);
  const pool=[...document.querySelectorAll(s.in||'.main h1,.main h2,.main h3,.main button,.main .tab')];
  const e=pool.find(x=>x.textContent.trim().toLowerCase().startsWith(s.tx.toLowerCase()));
  if(!e)return null;return /^H[1-3]$/.test(e.tagName)?(e.closest('.card')||e.parentElement||e):e}catch(_){return null}}
function find(st){for(const s of[].concat(st.sel)){const e=one(s);if(vis(e))return e}return null}
function goto(st){if(st.v&&__getView()!==st.v)__setView(st.v)}
function clickIt(st){if(!st.click)return true;const c=one(st.click);if(!c)return false;try{c.click()}catch(_){}return true}
function okSt(st){
  if(st.z&&window.zoneOn&&!zoneOn(st.z))return false;
  if(st.ai&&!(window.aiVisible&&aiVisible()))return false;return true}
/* ne garde que les étapes qui pointent sur un élément réel (on visite chaque page une fois, sans rien montrer) */
function prepare(sec){
  const out=[];let lastV=null;const startV=__getView();
  for(const st of STEPS){if(sec&&st.sec!==sec)continue;if(!okSt(st))continue;
    if(st.v!==lastV){goto(st);lastV=st.v}
    if(st.click){if(one(st.click))out.push(st);continue}
    if(find(st))out.push(st)}
  if(__getView()!==startV)__setView(startV);return out}
function show(n,d){
  d=d||dirn;dirn=d;i=n;const st=list[i];if(!st)return end();
  goto(st);clickIt(st);
  let e=find(st);
  if(!e){if(i+d>=0&&i+d<list.length)return show(i+d,d);return d>0?end():show(0,1)}
  if(!e.closest('.dpager'))e.scrollIntoView({block:'center',behavior:'auto'});
  setTimeout(()=>{const e2=find(st)||e;place(st,e2)},st.click?420:80)}
function place(st,e){
  const W=innerWidth,H=innerHeight;
  let r=e.getBoundingClientRect(),p=8;
  if(r.height>H*.5)r={left:r.left,width:r.width,top:Math.max(r.top,8),height:Math.min(r.height,H*.4)};
  r.bottom=r.top+r.height;
  spot.style.cssText=`display:block;left:${Math.max(0,r.left-p)}px;top:${Math.max(0,r.top-p)}px;width:${Math.min(W,r.width+2*p)}px;height:${r.height+2*p}px`;
  const pc=Math.round((i+1)/list.length*100);
  bub.innerHTML=`<div class="tt-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${i+1}"><i style="width:${pc}%"></i></div><div class="tt-n">${esc(st.sec)} · ${i+1} / ${list.length}</div><h3 id="tt-h">${st.t}</h3><p>${st.x}</p>
  <div class="tt-b"><button type="button" data-k="skip" class="tt-l">Passer</button><span style="flex:1"></span>${i>0?'<button type="button" data-k="prev">Retour</button>':''}<button type="button" data-k="next" class="tt-p">${i===list.length-1?'Terminer':'Suivant'}</button></div><i class="tt-a"></i>`;
  const bw=Math.min(340,W-24);bub.style.width=bw+'px';bub.style.display='block';
  const bh=bub.offsetHeight;let x,y,side='top';
  if(r.bottom+bh+24<H){y=r.bottom+16;side='top'}else if(r.top-bh-24>0){y=r.top-bh-16;side='bottom'}else{y=Math.max(12,H-bh-12);side='none'}
  x=Math.min(Math.max(12,r.left+r.width/2-bw/2),W-bw-12);
  const a=bub.querySelector('.tt-a');a.className='tt-a '+side;a.style.left=Math.min(Math.max(18,r.left+r.width/2-x-8),bw-34)+'px';
  bub.style.left=x+'px';bub.style.top=Math.min(Math.max(12,y),Math.max(12,H-bh-12))+'px';
  const b=bub.querySelector('.tt-p');b&&b.focus({preventScroll:true})}
function onKey(ev){if(!ov)return;
  if(ev.key==='Escape'){ev.preventDefault();end()}
  else if(ev.key==='ArrowRight'){ev.preventDefault();nxt()}
  else if(ev.key==='ArrowLeft'){ev.preventDefault();i>0&&show(i-1,-1)}
  else if(ev.key==='Tab'){const f=[...bub.querySelectorAll('button')];if(!f.length)return;const k=f.indexOf(document.activeElement);ev.preventDefault();f[(k+(ev.shiftKey?-1:1)+f.length)%f.length].focus()}}
function nxt(){i>=list.length-1?end():show(i+1,1)}
function end(){if(!ov)return;ov.remove();ov=null;document.removeEventListener('keydown',onKey,true);removeEventListener('resize',rs);
  try{const p=getProfile()||{};p.tourDone=Date.now();setProfile(p)}catch(_){}
  try{__setView('dash');window.__dashGo&&__dashGo(0)}catch(_){}
  if(prev&&prev.focus)try{prev.focus()}catch(_){}}
const rs=()=>{if(ov&&list[i]){const e=find(list[i]);if(e)place(list[i],e)}};
window.startTour=function(sec){
  if(ov)return;prev=document.activeElement;
  list=prepare(sec);if(!list.length){try{toast('Rien à montrer pour cette rubrique')}catch(_){}return}
  ov=document.createElement('div');ov.id='tour';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-labelledby','tt-h');
  spot=document.createElement('div');spot.className='tt-s';bub=document.createElement('div');bub.className='tt-bub';
  ov.append(spot,bub);document.body.append(ov);
  ov.addEventListener('click',e=>{const k=e.target.getAttribute&&e.target.getAttribute('data-k');if(k==='next')nxt();else if(k==='prev')show(i-1,-1);else if(k==='skip')end()});
  document.addEventListener('keydown',onKey,true);addEventListener('resize',rs);
  show(0,1)};
window.tourCount=()=>STEPS.length;
const css=document.createElement('style');css.textContent=`
#tour{position:fixed;inset:0;z-index:10000;font:15px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro",system-ui,sans-serif}
#tour .tt-s{position:fixed;border-radius:14px;box-shadow:0 0 0 9999px rgba(0,0,0,.62),0 0 0 2px rgba(255,255,255,.85);pointer-events:none;transition:left .25s ease,top .25s ease,width .25s ease,height .25s ease}
#tour .tt-bub{position:fixed;display:none;box-sizing:border-box;padding:16px 18px;border-radius:18px;background:var(--bg2,#1a1a1d);color:var(--fg,#f5f5f7);border:.5px solid var(--line,rgba(255,255,255,.12));box-shadow:0 18px 50px rgba(0,0,0,.45)}
#tour .tt-prog{height:3px;border-radius:2px;background:var(--line,rgba(255,255,255,.15));margin:-4px 0 10px;overflow:hidden}#tour .tt-prog i{display:block;height:100%;background:var(--ink,#f5f5f7);transition:width .25s}#tour .tt-n{font-size:12px;opacity:.6}#tour h3{margin:2px 0 6px;font-size:18px;font-weight:600}#tour p{margin:0 0 14px;opacity:.85}
#tour .tt-b{display:flex;gap:8px;align-items:center}
#tour button{font:inherit;font-weight:500;min-height:40px;padding:0 14px;border-radius:12px;border:.5px solid var(--line,rgba(255,255,255,.2));background:transparent;color:inherit;cursor:pointer}
#tour button.tt-p{background:var(--ink,#f5f5f7);color:var(--onink,#101012);border-color:transparent}
#tour button.tt-l{border:0;opacity:.7;padding:0 4px}
#tour button:focus-visible{outline:2px solid var(--ac,#8e8e93);outline-offset:2px}
#tour .tt-a{position:absolute;width:16px;height:16px;background:inherit;border:inherit;transform:rotate(45deg)}
#tour .tt-a.top{top:-8px;border-right:0;border-bottom:0}#tour .tt-a.bottom{bottom:-8px;border-left:0;border-top:0}#tour .tt-a.none{display:none}
@media(prefers-reduced-motion:reduce){#tour .tt-s{transition:none}}`;
document.head.append(css);
})();
