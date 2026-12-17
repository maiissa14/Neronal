/* Génère l'état initial de l'appli à partir des réponses du questionnaire (profil).
   Aucune donnée personnelle de l'auteur : tout vient des réponses de la personne. */
(function(){
'use strict';
const COLS=['#e5484d','#2f7cf6','#30a46c','#8e5bd8','#f08a24','#e660a8','#12a594','#c9a227','#6e6ef0','#d6409f'];
const ACCENTS={blanc:'#f5f5f7',gris:'#8e8e93',ambre:'#d9822b',bleu:'#2f7cf6',vert:'#30a46c',violet:'#8e5bd8',rose:'#e660a8',graphite:'#52525b'};
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const addD=(s,n)=>{const [a,b,c]=s.split('-').map(Number),d=new Date(a,b-1,c);d.setDate(d.getDate()+n);return iso(d)};
const dow=s=>{const [a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c).getDay()};
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
const DAYS=['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
const hexOk=v=>/^#[0-9a-f]{6}$/i.test(v||'');

/* Répartit les chapitres sans date : tour de rôle entre matières, jours de repos et périodes bloquées évités.
   Avec une échéance, le travail est étalé jusqu'à la date ; sinon on remplit les jours à la capacité choisie. */
/* routines proposées au questionnaire : heure, étapes (aussi montrées dans le questionnaire) */
window.ROUTINE_PRESETS={'Réveil':['07:00',['Se lever','Boire un verre d’eau','Ouvrir les volets']],'Sport':['18:00',['Séance de sport','Étirements']],'Lecture':['21:00',['Lire 20 minutes']],
   'Respiration ou méditation':['08:00',['5 minutes de respiration']],'Révision du soir':['20:30',['Relire les cours du jour','Revoir les flashcards du jour','Noter ce qui bloque','Préparer la liste de demain']],'Préparer le sac':['21:30',['Vérifier l’emploi du temps','Préparer le sac']],'Coucher':['22:30',['Écrans éteints','Se coucher']],'Boire de l’eau':['10:00',['Un grand verre d’eau']],'Soins du soir':['22:00',['Se démaquiller ou se laver le visage','Crème','Se brosser les dents']]};;
window.SCHEDULE=function(S,A,spread){
  const today=iso(new Date());
  const wd=+(A['4.1']||{}).wd,we=+(A['4.1']||{}).we,hWd=isFinite(wd)&&wd>=0?wd:3,hWe=isFinite(we)&&we>=0?we:3;
  const chapMin=S.set.chapMin||60;
  const rest=new Set((A['4.5']||[]).filter(x=>x!=='Aucun').map(x=>DAYS.findIndex(d=>d===x)));
  /* vacances : celles de l'appli (Paramètres) si elles existent, sinon celles du questionnaire */
  const blocked=((S.set.vac&&Array.isArray(S.set.vac.periods))?S.set.vac.periods:(A['4.7']||[])).filter(b=>b&&b.from&&b.to);
  const isOff=d=>rest.has(dow(d))||blocked.some(b=>d>=b.from&&d<=b.to);
  const cls=new Set((S.events||[]).filter(e=>e.sk&&e.rec).map(e=>e.sk));
  const subs=S.subjects.map(x=>x.k).filter(k=>!cls.has(k));
  const todo=S.custom.filter(c=>!(S.cs[c.id]||{}).d).sort((a,b)=>a.ord-b.ord);
  const bySub=subs.map(k=>todo.filter(c=>c.s===k));
  const order=[];let more=true;
  for(let r=0;more;r++){more=false;for(const L of bySub)if(L[r]){order.push(L[r].id);more=true}}
  let end=S.set.endDate;if(!end||end<=today)end=addD(today,150);
  /* « surtout avant un examen » : les chapitres ne sont placés que sur la période qui précède l'examen ; sans date d'examen, ils restent à planifier */
  let start=addD(today,1);
  if(S.set.chapRhythm==='cours')return;   /* chapitres vus en cours : rien n'est réparti, on coche quand c'est vu */
  if(S.set.chapRhythm==='examen'){if(!spread)return;const s0=addD(end,-(S.set.examLead||14));if(s0>start)start=s0}
  const days=[];for(let d=start;d<=end&&days.length<800;d=addD(d,1))if(!isOff(d))days.push(d);
  if(!order.length||!days.length)return;
  const cap=days.map(d=>{const w=dow(d)===0||dow(d)===6;return Math.max(1,Math.round((w?hWe:hWd)*60/chapMin))});
  const total=cap.reduce((a,b)=>a+b,0),scale=Math.max(1,Math.ceil(order.length/Math.max(total,1)));
  if(spread&&order.length<=total){order.forEach((id,i)=>{(S.cs[id]=S.cs[id]||{}).d=days[Math.min(days.length-1,Math.floor(i*days.length/order.length))]});return}
  let di=0,used=0;
  for(const id of order){while(di<days.length-1&&used>=cap[di]*scale){di++;used=0}(S.cs[id]=S.cs[id]||{}).d=days[di];used++}
};

/* Matières, avec leurs chapitres : profil.subjects = [{name,type,chapters:[]}] */
window.PERSONALIZE=function(S,profile){
  const A=(profile&&profile.A)||{},P=profile||{};
  const today=iso(new Date());
  const all0=(P.subjects||[]).filter(s=>s.name&&s.name.trim());
  /* un nom déclaré « chapitre de … » devient un chapitre de cette matière */
  const subjects=all0.filter(s=>!s.parent||!all0.some(o=>o.name===s.parent&&!o.parent)).map(s=>Object.assign({},s,{chapters:(s.chapters||[]).slice()}));
  all0.filter(s=>s.parent).forEach(c=>{const par=subjects.find(o=>o.name===c.parent);if(par&&!par.chapters.includes(c.name.trim()))par.chapters.unshift(c.name.trim())});
  S.subjects=subjects.map((s,i)=>({k:'m'+(i+1)+uid().slice(0,3),name:s.name.trim(),group:(s.group||'').trim(),icon:s.icon||'',col:/^#[0-9a-f]{6}$/i.test(s.col||'')?s.col:COLS[i%COLS.length],type:s.type||'autre'}));
  S.set.colors={perso:'#a1a1a8'};S.subjects.forEach(x=>S.set.colors[x.k]=x.col);
  /* objectif et échéances */
  const goalName=A['3.1']||'Mon objectif';
  const gid='g1';
  S.goals=[{id:gid,name:goalName,cat:goalName==='Trouver un stage ou un emploi'?'Pro':'Études',desc:'',prio:3,docs:[],resources:'',admin:'',notes:'',cond:''}];
  (A['3.6']||[]).forEach((x,i)=>{if(x&&x.name&&x.name.trim())S.goals.push({id:'g'+(i+2),name:x.name.trim().slice(0,80),cat:x.cat||'Autre',desc:'',prio:2,docs:[],resources:'',admin:'',notes:'',cond:''})});
  S.deadlines=[];
  const mk=(t,date,time,end,goal,notes)=>({id:uid(),t,date:date||'',time:time||'',end:end||'',rel:date?'confirmed':'unknown',goal:goal||gid,notes:notes||'',cat:'Études'});
  const EXL=Array.isArray(A['3.2'])?A['3.2'].filter(x=>x&&(x.name||x.date)).slice().sort((a,b)=>(a.date||'9')<(b.date||'9')?-1:1):[];
  const exam=Array.isArray(A['3.2'])?(EXL.find(x=>x.date&&x.date>=today)||EXL[0]||{}):(A['3.2']||{});
  for(const x of EXL)if(x!==exam)S.deadlines.push(mk((x.name||'Examen')+(x.subj?' · '+x.subj:''),x.date,'','',gid,x.date?'':'Date à vérifier'));
  let examDate='';
  if(exam.name||exam.date){examDate=exam.date||'';S.deadlines.push(mk((exam.name||'Examen')+(exam.subj?' · '+exam.subj:''),exam.date,'','',gid,exam.date?'':'Date à vérifier'))}
  for(const x of(A['3.3']||[]))if(x.name)S.deadlines.push(mk(x.name+(x.type?' ('+x.type+')':''),x.date,x.time,'',gid));
  /* chapitres (matières personnalisées de l'appli) */
  S.custom=[];S.cs={};
  const ids=[];
  S.subjects.forEach((sj,si)=>{
    const L=(subjects[si].chapters||[]);
    L.forEach((t,n)=>{const id='C'+(si+1)+'_'+(n+1);
      S.custom.push({id,s:sj.k,n:n+1,t,o:'',th:'',res:[],custom:1,ord:si*1000+n,goals:[gid],code:(sj.name[0]||'?').toUpperCase()+(n+1)});
      S.cs[id]={s:sj.k};ids.push({id,si,n})})});
  /* réglages */
  const wd=+(A['4.1']||{}).wd,we=+(A['4.1']||{}).we;
  const hWd=isFinite(wd)&&wd>=0?wd:3,hWe=isFinite(we)&&we>=0?we:3;
  const chapMin=({'25 min':25,'45 min':45,'60 min':60,'90 min':90}[A['4.6']])||(+A['4.6']>0?+A['4.6']:60);
  S.set.chapMin=chapMin;
  S.set.perDay=Math.max(1,Math.round(hWd*60/chapMin));
  S.set.dayMax=Math.max(60,Math.round(Math.max(hWd,hWe,1)*60));
  {const exoN=0;   /* les exercices ne sont plus posés sur des jours au hasard : la personne les place elle-même */
   const PRE={1:[6],2:[2,6],3:[1,3,5],4:[1,2,4,5],5:[1,2,3,4,5],7:[0,1,2,3,4,5,6]};
   const WDI={Lundi:1,Mardi:2,Mercredi:3,Jeudi:4,Vendredi:5,Samedi:6,Dimanche:0};
   const restSel=(Array.isArray(A['2.10e'])?A['2.10e']:[]).map(n=>WDI[n]).filter(x=>x!==undefined);
   const days=(A['2.10']==='Jamais'?[]:(PRE[exoN]||[])).filter(d=>!restSel.includes(d));
   const per=A['2.10f']||{};S.subjects.forEach((x,i)=>{const n=per[x.name]!=null?+per[x.name]:null;const d=n==null||A['2.10']==='Jamais'?days:(PRE[n]||[]).filter(z=>!restSel.includes(z));x.exo=d.length>0;x.exoDays=d.slice()});
   S.set.rest=restSel;const fcm=String(A['2.10d']||'').match(/(\d+)(.*semaine)?/);S.set.rhythm={fc:fcm?(fcm[2]?Math.max(1,Math.round(+fcm[1]/7)):+fcm[1]):0,exoN:2,fresh:1};
   S.set.chapRhythm={'Quelques jours par semaine':'semaine','Surtout avant un examen':'examen','Oui, pour toutes mes matières':'cours','Non, je découvre mes chapitres seul':'jour','Pour certaines matières':'jour'}[A['2.10r']]||(A['2.10r']?'jour':'cours');
   S.set.examLead={'1 semaine avant':7,'2 semaines avant':14,'3 semaines avant':21,'1 mois avant':30,'2 mois avant':60}[A['2.10cx']]||14;
   const cp={'1 par jour':1,'2 par jour':2,'3 par jour':3,'4 par jour':4}[A['2.10c']];if(cp&&S.set.chapRhythm!=='semaine')S.set.perDay=cp;
   /* anciennes réponses : « 5 par semaine » dans 2.10c */
   const cw=String((S.set.chapRhythm==='semaine'?A['2.10cw']:'')||A['2.10c']||'').match(/^(\d+) par semaine/);if(cw){if(!A['2.10r'])S.set.chapRhythm='semaine';S.set.perWeek=+cw[1];S.set.perDay=Math.max(1,Math.round(+cw[1]/Math.max(1,7-restSel.length)))}}
  const wake=(A['4.3']||{}).wake,sleep=(A['4.3']||{}).sleep;
  S.set.startHour=wake?Math.max(0,Math.min(12,+wake.split(':')[0])):({'Le matin':7,'L’après-midi':9,'Le soir':9}[A['4.2']]||7);
  S.set.theme={'Sombre':'dark','Clair':'light','Suivre l’appareil':'auto'}[A['8.1']]||'dark';S.set.themeAuto=A['8.1auto']!==false;{const fw={'Oui':'veille','La veille du cours':'veille','Le soir même du cours':'soir','Le lendemain du cours':'lendemain','Un rappel chaque soir':'jour','Le soir de chaque cours de mon emploi du temps':'soir'}[A['2.10g']];S.set.fiches=!!fw;S.set.fichesWhen=fw||'veille';
   const ft=(Array.isArray(A['2.10h'])?A['2.10h']:[]).map(x=>({'Faire mes flashcards':'fc','Générer mes fiches avec l’IA':'ia','Écrire mes fiches moi-même':'ecrire'})[x]).filter(Boolean);S.set.fichesTodo=ft.length?ft:['ecrire']}
  const acc=A['8.1b']||'blanc';S.set.accent=hexOk(acc)?acc:(ACCENTS[acc]||'#f5f5f7');S.set.acv2=1;const bgc=A['8.1c']||(S.set.theme==='dark'?'Noir':'');S.set.bg=hexOk(bgc)?bgc:(BGS[bgc]?bgc:'');
  {const f=A['8.1fx'];if(f&&typeof f==='object'){const u=Object.assign({},S.set.fxu||{bg:'#000000',ink:'#111111',ac:'#222222'});['bg','ink','ac'].forEach(k=>{if(hexOk(f[k]))u[k]=f[k]});S.set.fxu=u;S.set.fx=Object.assign({},u)}}
  if(bgc==='Noir'&&!S.set.fxu){S.set.fxu={bg:'#000000',ink:'#111111',ac:'#222222'};S.set.fx=Object.assign({},S.set.fxu)}
  S.set.fxAnim=!(A['8.2']==='Non'||(A['8.2']==='Seulement sur ordinateur'&&matchMedia('(pointer:coarse)').matches));
  S.set.brain3d=A['8.3']!=='Non, juste des boutons';
  S.set.textSize=A['8.5']==='Grand'?'big':'normal';S.set.contrast=A['8.5']==='Contraste élevé';
  S.set.userName=(A['1.1']||'').trim();
  S.set.zones=((A['1.4']||[]).filter(z=>['Études','Perso','Pro'].includes(z)).length?(A['1.4']||[]).filter(z=>['Études','Perso','Pro'].includes(z)):['Études']);
  S.set.sleep={on:/^Oui/.test(A['6.4']||''),bed:A['6.5']||'23:00',wake:A['6.6']||'07:00',cal:true,rem:true};S.sleepLog=S.sleepLog||{};
  S.set.hide=[];
  if(A['5.2']==='Non')S.set.hide.push('anki');
  if(A['2.10']==='Jamais')S.set.hide.push('ex');
  const m=A['5.1']||'Choisis pour moi';
  let method={'Méthode des J (J1, J3, J5, J7, J10, J14, J30, J60, J90)':'J','Espacement classique (J1, J3, J7, J14, J30)':'S','Aucune révision automatique':'N'}[m];
  const daysToExam=examDate?Math.round((new Date(examDate)-new Date(today))/864e5):999;
  if(!method)method=daysToExam<90?'S':'J';
  S.set.method=method;S.set.jExo=A['5.1c']!=='Non';S.set.jStart=({'De ma première lecture du cours (J0)':'lecture','Du cours en présentiel':'cours'})[A['5.1b']]||'premier';
  if(method!=='J')S.set.hide.push('js');
  S.set.aiOn=!!(window.isAdult&&window.isAdult());
  const rem=A['5.5'];
  S.set.rem=(rem&&rem.on===false)?[]:[{o:+((rem||{}).before)||0,t:(rem||{}).time||'09:00'}];
  S.set.startView=({'Calendrier':'cal','Études':'etu','Tableau de bord':'dash'})[A['8.6']]||'dash';
  S.set.endDate=examDate||addD(today,150);
  S.set.backupEvery=({'Chaque semaine':7,'Chaque mois':30})[A['10.1']]||0;
  S.set.country=A['1.5']||'France';
  /* catégories de tâches */
  const cats=[['Études','#2f7cf6']];
  for(const d of(A['6.1']||[]))cats.push([d,COLS[(cats.length+2)%COLS.length]]);
  if((A['1.4']||[]).includes('Pro')||A['7.1'])cats.push(['Professionnel','#5e5ce6']);
  cats.push(['Administration','#f08a24'],['Vie personnelle','#a1a1a8']);
  const seen=new Set();S.set.cats=cats.filter(c=>!seen.has(c[0])&&seen.add(c[0]));
  /* vacances (zone, type d'études, périodes vérifiées) : affichées dans le calendrier, sans chapitres ni cours fixes */
  S.set.vac=window.VAC?window.VAC.clean(window.VAC.fromAnswers(A)):{periods:(A['4.7']||[]).filter(b=>b&&b.from&&b.to).map(b=>({label:b.label||'Vacances',from:b.from,to:b.to,src:'perso'})),mode:'off'};
  /* routines */
  S.routines=[];
  const RT=window.ROUTINE_PRESETS;
  for(const r of(A['5.4']||[])){const name=typeof r==='string'?r:r.name;if(!name)continue;const p=RT[name]||['',['Faire : '+name]];
   S.routines.push({id:uid(),name,time:(r&&r.time)||p[0],freq:'daily',start:today,days:[0,1,2,3,4,5,6],steps:p[1].map(t=>({id:uid(),t})),log:{}})}
  /* événements : cours fixes, activités, travail */
  S.events=[];
  const nextDate=wd=>{let d=today;for(let i=0;i<8&&dow(d)!==wd;i++)d=addD(d,1);return d};
  const addWeekly=(t,wdIdx,start,end,cat)=>S.events.push({id:uid(),t,type:'event',date:nextDate(wdIdx),start:start||'',end:end||'',cat:cat||'Études',notes:'',rec:{f:'weekly',every:1,end:'',days:[wdIdx]}});
  const EV={'Une semaine sur deux':2,'Une semaine sur trois':3,'Une semaine sur quatre':4};
  for(const c of(Array.isArray(A['4.4'])?A['4.4']:[]))if(c.title&&c.day!=null&&c.day!==''){
    let d=c.from&&/^\d{4}-\d\d-\d\d$/.test(c.from)?c.from:today;for(let i=0;i<8&&dow(d)!==+c.day;i++)d=addD(d,1);
    const sj=c.subj?S.subjects.find(x=>x.name===c.subj):null;
    S.events.push({id:uid(),t:c.title,type:'event',date:d,start:c.start||'',end:c.end||'',cat:'Études',notes:'',sk:sj?sj.k:'',sjn:c.subj||'',rec:{f:'weekly',every:EV[c.every]||1,end:c.to||'',days:[+c.day]}})}
  for(const c of(A['6.2']||[]))if(c.title&&c.day!=null&&c.day!=='')addWeekly(c.title,+c.day,c.start,c.end,'Vie personnelle');
  /* tâches : documents, objectifs perso */
  S.tasks=[];
  for(const d of(A['3.5']||[]))if(d)S.tasks.push({id:uid(),t:'Préparer : '+d,desc:'',cat:'Administration',prio:2,date:'',time:'',est:30,due:examDate?addD(examDate,-14):'',status:'todo',goal:gid,mand:false,rec:null,rem:null,subs:[],notes:'',rd:{},rep:0});
  if(A['6.3'])S.tasks.push({id:uid(),t:A['6.3'],desc:'',cat:'Vie personnelle',prio:2,date:'',time:'',est:30,due:'',status:'todo',goal:'',mand:false,rec:null,rem:null,subs:[],notes:'',rd:{},rep:0});
  if(A['7.2']&&(A['7.2']+'').trim())S.tasks.push({id:uid(),t:'Préparer CV et documents pour : '+A['7.2'],desc:'',cat:'Professionnel',prio:2,date:'',time:'',est:60,due:'',status:'todo',goal:'',mand:false,rec:null,rem:null,subs:[],notes:'',rd:{},rep:0});
  /* emplois du temps créés dans le questionnaire (js/edt.js) : appliqués tout de suite */
  if(window.EDT&&A['4.4']&&!Array.isArray(A['4.4']))window.EDT.fromAnswers(S,A['4.4']);
  /* planning initial (après l'emploi du temps : une matière qui a des cours fixes n'a pas de première lecture planifiée) */
  window.SCHEDULE(S,A,!!examDate);
  S.moodle=[];S.eco=[];S.objectives=[];
  S.set.showOnline=(A['2.9']||[]).includes('Cours en ligne (Moodle, vidéos)');
  S.set.dyslexiaFree=true;
  S.profileDone=true;
  return S};
window.ACCENTS=ACCENTS;window.COLS=COLS;
/* fonds : nom → [fond, thème] */
const BGS={'Noir':['#000000','dark'],'Graphite':['#1c1c1e','dark'],'Nuit bleue':['#0e1626','dark'],'Forêt':['#0f1a14','dark'],'Prune':['#1a1020','dark'],'Blanc':['#ffffff','light'],'Crème':['#f6f1e7','light'],'Gris clair':['#e9e9ee','light']};
window.BGS=BGS;
window.THEMES=[["Noir", "dark", "Noir", "#8e8e93", {"bg": "#000000", "ink": "#111111", "ac": "#222222"}, "sn"], ["Graphite", "dark", "#1c1c1e", "#a1a1a6", {"bg": "#1c1c1e", "ink": "#2a2a2d", "ac": "#3a3a3e"}, "sn"], ["Ardoise", "dark", "#15181d", "#9aa4b2", {"bg": "#15181d", "ink": "#20252c", "ac": "#2e3540"}, "sn"], ["Nuit rose", "dark", "#1a0f15", "#ff7aa8", {"bg": "#1a0f15", "ink": "#351c27", "ac": "#4c2735"}, "sc"], ["Braise", "dark", "#1c120a", "#ff9a4d", {"bg": "#1c120a", "ink": "#372212", "ac": "#4e3019"}, "sc"], ["Ambre", "dark", "#1a160a", "#f2c14e", {"bg": "#1a160a", "ink": "#342b12", "ac": "#4a3c19"}, "sc"], ["Forêt", "dark", "#0f1a13", "#5fd38a", {"bg": "#0f1a13", "ink": "#193021", "ac": "#21432d"}, "sc"], ["Lagon", "dark", "#0b1a1a", "#4fd1c5", {"bg": "#0b1a1a", "ink": "#13302f", "ac": "#1a4240"}, "sc"], ["Nuit bleue", "dark", "#0d1522", "#6aa8ff", {"bg": "#0d1522", "ink": "#18273d", "ac": "#213553"}, "sc"], ["Prune", "dark", "#160f22", "#b48cff", {"bg": "#160f22", "ink": "#291e3d", "ac": "#392a53"}, "sc"], ["Blanc", "light", "#ffffff", "#3a3a3c", {"bg": "#ffffff", "ink": "#ececf0", "ac": "#ffffff"}, "cn"], ["Gris clair", "light", "#eeeef1", "#48484a", {"bg": "#eeeef1", "ink": "#dcdce1", "ac": "#ffffff"}, "cn"], ["Crème", "light", "#f6f1e7", "#5c5346", {"bg": "#f6f1e7", "ink": "#e8dfcd", "ac": "#ffffff"}, "cn"], ["Rose", "light", "#fbe9ef", "#c2185b", {"bg": "#fbe9ef", "ink": "#f3ccda", "ac": "#ffffff"}, "cc"], ["Orange", "light", "#fdeedd", "#c75000", {"bg": "#fdeedd", "ink": "#f5d8be", "ac": "#ffffff"}, "cc"], ["Jaune", "light", "#fbf5d8", "#8a6d00", {"bg": "#fbf5d8", "ink": "#ebe2ba", "ac": "#ffffff"}, "cc"], ["Vert", "light", "#e8f4ea", "#2e7d32", {"bg": "#e8f4ea", "ink": "#cee3d0", "ac": "#ffffff"}, "cc"], ["Turquoise", "light", "#e2f4f3", "#00796b", {"bg": "#e2f4f3", "ink": "#c2e3e0", "ac": "#ffffff"}, "cc"], ["Bleu", "light", "#e6effa", "#1f5fbf", {"bg": "#e6effa", "ink": "#cadbf2", "ac": "#ffffff"}, "cc"], ["Violet", "light", "#efe9fa", "#6a3fc1", {"bg": "#efe9fa", "ink": "#dcd1f2", "ac": "#ffffff"}, "cc"]];window.THEME_GROUPS=[["sn","Sombres neutres"],["sc","Sombres colorés"],["cn","Clairs neutres"],["cc","Clairs colorés"]];
})();
