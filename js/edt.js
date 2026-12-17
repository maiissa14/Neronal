/* ---------- Emplois du temps en dossiers ----------
   Plusieurs emplois du temps (Semestre 1, Semestre 2…), chacun avec un nom et une période « du… au… » qui ne chevauche aucun autre.
   On y place, par glisser-déposer, des matières (avec leur type : cours, TD, révision…), des tâches perso ou pro, des routines ou un libellé libre.
   « Appliquer » crée les cours répétés (événements) et les tâches répétées de la période : le calendrier et le planning heure par heure suivent.
   Le même éditeur sert dans l’onglet Calendrier > Emploi du temps et dans le questionnaire (question des cours fixes).
   Données : S.edts = [{id,name,from,to,on,dirty,items:[{id,k,t,sjn,sk,typ,cat,rid,day,start,end,every,wk,eid,ap,sig}]}]
   k : 'm' matière, 'c' libellé libre, 'p' tâche perso, 'w' tâche pro, 'r' routine. every : une semaine sur N, wk : semaine de départ (0 = A). */
(function(){
'use strict';
const JR=['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'],JC=['Dim.','Lun.','Mar.','Mer.','Jeu.','Ven.','Sam.'],ORD=[1,2,3,4,5,6,0];
const RY=[[1,'Chaque semaine'],[2,'Une semaine sur deux'],[3,'Une semaine sur trois'],[4,'Une semaine sur quatre']];
const TYPES=['Cours','CM','TD','TP','Révision','Première lecture','Exercices','Flashcards','Partiel','Autre'];
const KINDS=[['m','Matière'],['p','Tâche perso'],['w','Tâche pro'],['r','Routine'],['c','Autre (libellé libre)']];
const LET='ABCD',END='9999-12-31';
const MO=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const pad=n=>String(n).padStart(2,'0');
const isoD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const PD=s=>{const[a,b,c]=String(s).split('-').map(Number);return new Date(a,b-1,c)};
const add=(s,n)=>{const d=PD(s);d.setDate(d.getDate()+n);return isoD(d)};
const today=()=>isoD(new Date());
const monOf=s=>add(s,-((PD(s).getDay()+6)%7));
const wdiff=(a,b)=>Math.round((PD(b)-PD(a))/864e5/7);
const fd=s=>{if(!s)return'';const d=PD(s);return d.getDate()+(d.getDate()===1?'er':'')+' '+MO[d.getMonth()]+(d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'')};
const toM=s=>{const m=/^(\d{1,2}):(\d\d)/.exec(s||'');return m?(+m[1])*60+(+m[2]):null};
const fromM=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const ID=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const low=s=>String(s||'').trim().toLowerCase();
const clone=o=>JSON.parse(JSON.stringify(o));
const say=(t,u)=>{try{(window.toast||console.log)(t,u)}catch(e){}};
const hi=T=>T.to||END;
const TASKK=k=>k==='p'||k==='w';

/* ---------- modèle ---------- */
function normI(it){it.id=it.id||'i'+ID();if(it.typ==='Découverte')it.typ='Première lecture';it.k=it.k||'c';it.day=(it.day==null||it.day==='')?1:+it.day;
  it.start=toM(it.start)!=null?fromM(toM(it.start)):'08:00';const s=toM(it.start),e=toM(it.end);it.end=e!=null&&e>s?fromM(e):fromM(Math.min(1439,s+60));
  it.every=Math.min(4,Math.max(1,+it.every||1));it.wk=Math.max(0,+it.wk||0)%it.every;return it}
function normT(T){T.id=T.id||'t'+ID();T.name=(T.name||'').trim()||'Emploi du temps';T.from=T.from||'';T.to=T.to||'';if(T.to&&T.from&&T.to<T.from)T.to='';T.items=(T.items||[]).filter(Boolean);T.items.forEach(normI);return T}
function clash(list,T,from,to){if(!from)return[];to=to||END;return list.filter(O=>O!==T&&O.id!==T.id&&O.from&&O.from<=to&&from<=hi(O))}
/* première date : le bon jour dans la semaine de départ (A = semaine du début de la période), jamais avant le début */
function firstDate(T,it){const m=monOf(T.from);let d=add(m,(it.day+6)%7+7*it.wk);while(d<T.from)d=add(d,7*it.every);return d}
function rtName(it,routines){const r=(routines||[]).find(x=>x.id===it.rid);return r?r.name:(it.rn||'Routine')}
/* libellé : généré (matière · type), modifiable */
function title(it,routines){
  if(it.k==='r')return rtName(it,routines);
  if(it.t)return it.t;
  if(it.k==='m')return(it.sjn||'Matière')+' · '+(it.typ||'Cours');
  if(it.k==='p')return'Tâche perso';if(it.k==='w')return'Tâche pro';
  return'Cours'}
function resolve(list,subjects){subjects=subjects||[];
  for(const T of list){normT(T);for(const it of T.items){
    if(it.sjn){const s=subjects.find(x=>low(x.name)===low(it.sjn));it.sk=s?s.k:''}
    else if(it.sk){const s=subjects.find(x=>x.k===it.sk);it.sjn=s?s.name:'';if(!s)it.sk=''}}}
  return list}
const evDay=e=>(e.rec&&e.rec.days&&e.rec.days.length)?+e.rec.days[0]:PD(e.date).getDay();
const wref=e=>monOf((e.rec&&e.rec.from)||e.date);
function sig(e){return JSON.stringify([e.t,e.start||'',e.end||'',evDay(e),(e.rec&&e.rec.every)||1,(e.rec&&e.rec.every>1)?wref(e):''])}
function catOf(it){if(it.cat)return it.cat;return it.k==='w'?'Professionnel':it.k==='p'||it.k==='r'?'Vie personnelle':'Études'}
/* Appliquer : recrée les cours (événements) et tâches répétés de la période ; garde les jours sautés, les cases cochées et les autres réglages */
function apply(st,T){normT(T);if(!T.from)return false;
  st.events=st.events||[];st.tasks=st.tasks||[];
  const oldE=new Map(st.events.filter(e=>e.edt===T.id).map(e=>[e.id,e])),oldT=new Map(st.tasks.filter(e=>e.edt===T.id).map(e=>[e.id,e]));
  st.events=st.events.filter(e=>e.edt!==T.id);st.tasks=st.tasks.filter(e=>e.edt!==T.id);
  const used=new Set([...st.events.map(e=>e.id),...st.tasks.map(e=>e.id)]);
  for(const it of T.items){
    if(!it.eid||used.has(it.eid))it.eid='e'+ID();used.add(it.eid);
    const date=firstDate(T,it),rec={f:'weekly',every:it.every,from:it.every>1?monOf(date):'',end:T.to||'',days:[it.day]};let e;
    if(TASKK(it.k)){const p=oldT.get(it.eid);const s=toM(it.start),en=toM(it.end);
      e=Object.assign({desc:'',prio:1,due:'',status:'todo',goal:'',mand:false,rem:null,subs:[],notes:'',rd:{},rep:0},p||{},{id:it.eid,t:title(it),cat:catOf(it),date,time:it.start,end:it.end,est:Math.max(15,en-s),rec,edt:T.id,ei:it.id});
      st.tasks.push(e)}
    else{const p=oldE.get(it.eid);
      e=Object.assign({},p||{},{id:it.eid,t:title(it,st.routines),type:'event',date,start:it.start,end:it.end,cat:catOf(it),notes:(p&&p.notes)||it.notes||'',sk:it.k==='m'?(it.sk||''):'',sjn:it.k==='m'?(it.sjn||''):'',edt:T.id,ei:it.id,rec});
      if(it.k==='m'&&it.typ)e.typ=it.typ;else delete e.typ;if(it.k==='r'&&it.rid)e.rid=it.rid;else delete e.rid;if(it.cid)e.cid=it.cid;
      st.events.push(e)}
    if(e.skip)e.skip=e.skip.filter(d=>d>=date&&(!T.to||d<=T.to));
    it.ap=1;it.sig=sig(e)}
  T.on=1;T.dirty=0;T.at=Date.now();return true}
function unapply(st,T){st.events=(st.events||[]).filter(e=>e.edt!==T.id);st.tasks=(st.tasks||[]).filter(e=>e.edt!==T.id);T.on=0;T.dirty=0;(T.items||[]).forEach(it=>{delete it.ap;delete it.sig})}

/* ---------- reprise de l’existant : cours fixes (questionnaire, ancien onglet, ajout guidé) ----------
   Ce qui est passé reste tel quel dans le calendrier ; à partir de cette semaine, les cours passent dans des emplois du temps,
   découpés par période (un cours du premier semestre avec « au » et un du second avec « du » donnent deux emplois du temps). */
const isCourse=e=>e&&e.rec&&e.rec.f==='weekly'&&typeof e.edt!=='string'&&!e.edtArc&&e.date&&toM(e.start)!=null&&(e.cat==='Études'||e.sk||e.edt);
function migrate(st){if(st.edtV)return false;st.edts=st.edts||[];st.edtV=1;
  const cut=monOf(today());
  const evs=(st.events||[]).filter(e=>isCourse(e)&&!(e.rec.end&&e.rec.end<cut));
  if(!evs.length)return true;
  const sOf=e=>e.date<cut?cut:monOf(e.date);
  const B=[...new Set(evs.flatMap(e=>[sOf(e)].concat(e.rec.end?[add(e.rec.end,1)]:[])))].sort();
  const segs=[];B.forEach((b,i)=>{const nx=B[i+1],act=evs.filter(e=>sOf(e)<=b&&(!e.rec.end||e.rec.end>=b));if(act.length)segs.push({from:b,to:nx?add(nx,-1):'',act})});
  const map=new Map(),reused=new Set(),nT=st.edts.length;
  segs.forEach((g,i)=>{const T=normT({id:'t'+ID(),name:segs.length+nT>1?'Emploi du temps '+(nT+i+1):'Mon emploi du temps',from:g.from,to:g.to,items:[]});
    for(const e of g.act){const days=(e.rec.days&&e.rec.days.length)?e.rec.days.map(Number):[PD(e.date).getDay()],ev=Math.min(4,Math.max(1,+e.rec.every||1));
      days.forEach(day=>{const wk=((wdiff(monOf(T.from),wref(e))%ev)+ev)%ev;
        const keep=e.date>=cut&&!reused.has(e.id);if(keep)reused.add(e.id);const eid=keep?e.id:'e'+ID();
        T.items.push(normI({id:'i'+ID(),k:e.sk?'m':'c',t:e.t||'',sk:e.sk||'',sjn:e.sjn||'',typ:e.sk?'Cours':'',day,start:e.start,end:e.end,every:ev,wk,eid,cid:e.cid,notes:e.notes||'',cat:e.cat&&e.cat!=='Études'?e.cat:''}));
        (map.get(e.id)||map.set(e.id,[]).get(e.id)).push({id:eid,from:T.from,to:hi(T),day})})}
    st.edts.push(T)});
  const orig=new Map(evs.map(e=>[e.id,e]));
  st.events=st.events.filter(e=>{if(!orig.has(e.id))return true;if(e.date<cut){e.rec=Object.assign({},e.rec,{end:add(cut,-1)});e.edtArc=1;delete e.edt;return true}return false});
  st.edts.slice(nT).forEach(T=>apply(st,T));
  const find=(L,d)=>{const wd=PD(d).getDay();return L.find(m=>d>=m.from&&d<=m.to&&m.day===wd)||L.find(m=>d>=m.from&&d<=m.to)};
  for(const[oid,L]of map){const e=orig.get(oid);for(const d of(e.skip||[])){if(d<cut)continue;const m=find(L,d),g=m&&st.events.find(x=>x.id===m.id);if(g&&!(g.skip||[]).includes(d))(g.skip=g.skip||[]).push(d)}}
  if(st.slots)for(const d of Object.keys(st.slots)){if(d<cut)continue;const sl=st.slots[d];for(const k of Object.keys(sl)){if(!k.startsWith('e:'))continue;const L=map.get(k.slice(2));if(!L)continue;const m=find(L,d);if(m&&m.id!==k.slice(2)){sl['e:'+m.id]=sl[k];delete sl[k]}}}
  return true}
/* un cours répété ajouté ailleurs (ajout guidé) rejoint l’emploi du temps appliqué de sa date */
function absorb(st,e){if(!st.edts||!e||!e.rec||!e.date)return false;const T=st.edts.find(T=>T.on&&T.from&&T.from<=e.date&&e.date<=hi(T));if(!T||toM(e.start)==null)return false;
  const ev=Math.min(4,Math.max(1,+e.rec.every||1)),day=evDay(e);
  const it=normI({k:e.sk?'m':'c',t:e.t||'',sk:e.sk||'',sjn:e.sjn||'',typ:e.sk?'Cours':'',day,start:e.start,end:e.end,every:ev,wk:((wdiff(monOf(T.from),wref(e))%ev)+ev)%ev,eid:e.id,cid:e.cid,notes:e.notes||''});
  if(!it.sjn&&it.sk){const s=(st.subjects||[]).find(x=>x.k===it.sk);if(s)it.sjn=s.name}
  T.items.push(it);e.edt=T.id;e.ei=it.id;e.rec.end=T.to||'';e.rec.days=[day];it.ap=1;it.sig=sig(e);return true}
/* un cours modifié ou supprimé depuis le calendrier : l’emploi du temps suit */
function reconcile(st){if(!st.edts||!st.edts.length)return false;let ch=false;
  const byE=new Map((st.events||[]).map(e=>[e.id,e])),byT=new Map((st.tasks||[]).map(e=>[e.id,e]));
  for(const T of st.edts){if(!T.on)continue;
    T.items=T.items.filter(it=>{if(!it.ap||!it.eid)return true;const e=(TASKK(it.k)?byT:byE).get(it.eid);
      if(!e||e.edt!==T.id){ch=true;return false}
      if(!e.rec||e.rec.f!=='weekly'){delete e.edt;delete e.ei;ch=true;return false}
      if(TASKK(it.k))return true;
      const s=sig(e);if(s===it.sig)return true;ch=true;
      if(e.t!==title(it,st.routines)&&it.k!=='r')it.t=e.t;
      if(toM(e.start)!=null)it.start=e.start;if(toM(e.end)!=null&&toM(e.end)>toM(it.start))it.end=e.end;
      it.day=evDay(e);it.every=Math.min(4,Math.max(1,+e.rec.every||1));
      if(T.from&&e.date)it.wk=((wdiff(monOf(T.from),wref(e))%it.every)+it.every)%it.every;
      e.rec.days=[it.day];it.sig=sig(e);return true})}
  return ch}

/* ---------- questionnaire : anciennes réponses (une ligne par cours) → emplois du temps ---------- */
const EVN={'Une semaine sur deux':2,'Une semaine sur trois':3,'Une semaine sur quatre':4};
function fromRows(rows){const g=new Map();
  for(const c of rows||[]){if(!c||!c.title||c.day==null||c.day==='')continue;const k=(c.from||'')+'|'+(c.to||'');
    if(!g.has(k))g.set(k,{from:c.from||'',to:c.to||'',items:[]});
    g.get(k).items.push({k:c.subj?'m':'c',t:c.title,sjn:c.subj||'',typ:c.subj?'Cours':'',day:+c.day,start:c.start||'08:00',end:c.end||'',every:EVN[c.every]||1,wk:0})}
  const L=[...g.values()];return L.map((x,i)=>normT({name:L.length>1?'Emploi du temps '+(i+1):'Mon emploi du temps',from:x.from||today(),to:x.to,items:x.items}))}
function qList(A,id){let v=A[id];if(Array.isArray(v))v=A[id]={v:2,edts:fromRows(v)};if(!v||!Array.isArray(v.edts))v=A[id]={v:2,edts:[]};return v.edts}
/* création de l’espace (generate.js) */
function fromAnswers(st,a){if(!a||Array.isArray(a)||!Array.isArray(a.edts))return false;st.edts=resolve(clone(a.edts),st.subjects);st.edtV=1;
  for(const T of st.edts)if(T.from&&!clash(st.edts,T,T.from,T.to).some(O=>O.on))apply(st,T);return true}

/* ---------- contextes : appli et questionnaire ---------- */
const CTX={};
const subjColor=(ctx,s)=>s.col||'#8e8e93';
function appCtx(){return CTX.app||(CTX.app={name:'app',ui:{open:'',pal:'m',pick:null,we:false},
  list:()=>(S.edts=S.edts||[]),st:()=>S,
  commit:(fn,label)=>mut(fn,label),paint:()=>render(),
  subjects:()=>(S.subjects||[]).filter(x=>x&&x.name).map(x=>({k:x.k,name:x.name,col:(S.set.colors||{})[x.k]||x.col||'#8e8e93'})),
  routines:()=>(S.routines||[]).map(r=>({id:r.id,name:r.name})),
  spaces:()=>((S.set&&S.set.spaces)||[]).map(s=>s.name).filter(Boolean)})}

/* ---------- affichage ---------- */
function status(ctx,T){const t=today();
  if(!T.from)return['Période à choisir','wait'];
  if(ctx.name==='q')return['Appliqué à la fin du questionnaire','on'];
  if(!T.on)return['Pas encore appliqué','wait'];
  if(T.dirty)return['Modifications à appliquer','warn'];
  if(t<T.from)return['Appliqué · commence le '+fd(T.from),'on'];
  if(T.to&&t>T.to)return['Appliqué · terminé','off'];
  return['Appliqué · en cours','live']}
const per=T=>!T.from?'Période à choisir':T.to?'Du '+fd(T.from)+' au '+fd(T.to):'À partir du '+fd(T.from)+', sans date de fin';
const sorted=L=>L.slice().sort((a,b)=>(a.from||END)<(b.from||END)?-1:(a.from||END)>(b.from||END)?1:0);
function itemColor(ctx,it){if(it.k==='m'){const s=ctx.subjects().find(x=>low(x.name)===low(it.sjn));return s?subjColor(ctx,s):'#8e8e93'}
  return{p:'#a1a1a8',w:'#5e5ce6',r:'#30a46c',c:'#2f7cf6'}[it.k]||'#8e8e93'}
function listHTML(ctx){const L=sorted(ctx.list());
  const card=T=>{const[s,c]=status(ctx,T),n=T.items.length;
    return`<div class="stack"><button type="button" class="stk ez-card ez-${c}" data-ez="open" data-id="${E(T.id)}"><b>${E(T.name)}</b><span class="mut">${E(per(T))}</span><span class="ez-pill">${E(s)}</span><span class="tiny" style="margin-top:auto">${n?n+' élément'+(n>1?'s':'')+' dans la semaine':'Vide pour l’instant'}</span></button></div>`};
  return`<div class="ez-head"><p class="mut">${ctx.name==='q'?'Crée un emploi du temps par période (par exemple Semestre 1, puis Semestre 2) et place tes cours dessus. Tu pourras tout changer ensuite dans Calendrier, Emploi du temps.':'Un emploi du temps par période, rangé comme un dossier (par exemple Semestre 1, puis Semestre 2). Une fois appliqué, il remplit ton calendrier et ton planning heure par heure pendant sa période. Deux emplois du temps ne peuvent pas se chevaucher.'}</p>
   <button type="button" class="btn pri" data-ez="new">+ Nouvel emploi du temps</button></div>
   ${L.length?`<div class="stacks ez-stacks">${L.map(card).join('')}</div>`:`<div class="ez-empty mut">Aucun emploi du temps pour l’instant.</div>`}`}
function lanes(arr){arr.sort((a,b)=>a.s-b.s);const ln=[];arr.forEach(x=>{let l=ln.findIndex(e=>e<=x.s);if(l<0){l=ln.length;ln.push(0)}ln[l]=x.e;x.l=l});arr.forEach(x=>{x.n=Math.max(1,...arr.filter(o=>o.s<x.e&&o.e>x.s).map(o=>o.l+1))});return arr}
function geom(ctx,T){const its=T.items,ui=ctx.ui;
  const days=[1,2,3,4,5].concat(ui.we||its.some(i=>i.day===6)?[6]:[]).concat(ui.we||its.some(i=>i.day===0)?[0]:[]);
  let H0=8,H1=19;for(const i of its){H0=Math.min(H0,Math.floor(toM(i.start)/60));H1=Math.max(H1,Math.ceil(toM(i.end)/60))}
  H1=Math.min(24,H1);const HP=(window.innerWidth||800)<=640?42:48;return{days,H0,H1,HP}}
function edHTML(ctx,T){const ui=ctx.ui,{days,H0,H1,HP}=geom(ctx,T),[s,c]=status(ctx,T),q=ctx.name==='q';
  const subs=ctx.subjects(),rts=ctx.routines(),sps=ctx.spaces();
  const chip=(k,v,lab,sub,col)=>`<button type="button" class="ez-chip${ui.pick&&ui.pick.k===k&&ui.pick.v===v?' on':''}" data-ezchip="${k}" data-v="${E(v)}" style="--c:${col}"><span>${E(lab)}</span>${sub?`<small>${E(sub)}</small>`:''}</button>`;
  const tabs=[['m','Matières'],['p','Perso'],['w','Pro']].concat(rts.length?[['r','Routines']]:[]).concat([['c','Autre']]);
  if(!tabs.some(x=>x[0]===ui.pal))ui.pal='m';
  let pal='';
  if(ui.pal==='m')pal=subs.length?subs.map(x=>chip('m',x.name,x.name,ui.typ||'Cours',subjColor(ctx,x))).join('')+`<label class="ez-typ">Type <select data-ezui="typ">${TYPES.map(t=>`<option ${t===(ui.typ||'Cours')?'selected':''}>${t}</option>`).join('')}</select></label>`:`<span class="mut">${q?'Ajoute d’abord tes matières (étape précédente), ou utilise « Autre ».':'Aucune matière : ajoute-en dans Études, ou utilise « Autre ».'}</span>`;
  else if(ui.pal==='p')pal=chip('p','','Tâche perso','à nommer','#a1a1a8')+sps.map(n=>chip('p',n,n,'Espace','#a1a1a8')).join('');
  else if(ui.pal==='w')pal=chip('w','','Tâche pro','à nommer','#5e5ce6');
  else if(ui.pal==='r')pal=rts.map(r=>chip('r',r.id,r.name,'Routine','#30a46c')).join('');
  else{const seen=new Set();pal=chip('c','','Libellé libre','à nommer','#2f7cf6')+ctx.list().flatMap(x=>x.items).filter(i=>i.k==='c'&&i.t&&!seen.has(low(i.t))&&seen.add(low(i.t))).slice(0,12).map(i=>chip('c',i.t,i.t,'','#2f7cf6')).join('')}
  const blocks=d=>lanes(T.items.filter(i=>i.day===d).map(i=>({i,s:toM(i.start),e:toM(i.end)}))).map(({i,s,e,l,n})=>{
    const w=100/n,big=i.k==='m'?(i.sjn||'Matière'):title(i,ctx.routines()),tag=i.k==='m'?(i.typ||'Cours'):i.k==='r'?'Routine':i.k==='p'?'Perso':i.k==='w'?'Pro':'';
    return`<div class="ez-blk" data-ezit="${E(i.id)}" tabindex="0" role="button" aria-label="${E(title(i,ctx.routines())+', '+JR[i.day]+' '+i.start+' à '+i.end+'. Toucher pour modifier, glisser pour déplacer')}" style="top:${(s-H0*60)*HP/60}px;height:${Math.max(18,(e-s)*HP/60)}px;left:calc(${l*w}% + 2px);width:calc(${w}% - 4px);--c:${itemColor(ctx,i)}">
     <b class="ez-t">${E(big)}</b>${tag?`<span class="ez-tag">${E(tag)}</span>`:''}${i.k==='m'&&i.t?`<span class="ez-lab">${E(i.t)}</span>`:''}<span class="ez-h">${i.start}–${i.end}</span>${i.every>1?`<span class="ez-rh">1 sem./${i.every} · ${LET[i.wk]}</span>`:''}<span class="ez-rs" data-ezrs="${E(i.id)}" aria-hidden="true"></span></div>`}).join('');
  const hrs=[];for(let h=H0;h<H1;h++)hrs.push(h);
  return`<div class="ez-bar"><button type="button" class="btn sm" data-ez="back">‹ Tous les emplois du temps</button><span class="ez-pill ez-${c}">${E(s)}</span></div>
  <div class="ez-meta"><label class="ez-name"><span class="tiny">Nom</span><input type="text" data-ezf="name" value="${E(T.name)}" maxlength="60" placeholder="Ex. Semestre 1"></label>
   <label><span class="tiny">Du</span><input type="date" data-ezf="from" value="${E(T.from)}" ${!T.from?'aria-invalid="true"':''}></label><label><span class="tiny">Au (facultatif)</span><input type="date" data-ezf="to" value="${E(T.to)}"></label></div>
  ${!T.from?`<p class="ez-warn">Choisis la période : « Du » est obligatoire, « Au » facultatif. Elle ne doit chevaucher aucun autre emploi du temps.</p>`:''}
  <div class="ez-acts">${q?'':`<button type="button" class="btn pri" data-ez="apply">${T.on?'Appliquer les changements':'Appliquer'}</button>${T.on?`<button type="button" class="btn" data-ez="unapply">Retirer du calendrier</button>`:''}`}<button type="button" class="btn" data-ez="dup">Dupliquer</button><button type="button" class="btn bad" data-ez="del">Supprimer</button></div>
  <div class="ez-pal"><div class="ez-ptabs" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" aria-selected="${ui.pal===k}" class="${ui.pal===k?'on':''}" data-ez="pal" data-v="${k}">${l}</button>`).join('')}</div>
   <div class="ez-chips">${pal}</div>
   ${ui.pick?`<div class="ez-pick">Touche une case de la grille pour placer « ${E(ui.pick.lab)} ». <button type="button" class="btn sm" data-ez="unpick">Annuler</button></div>`:`<div class="tiny">Glisse un élément sur la grille (ou touche-le, puis touche une case). Glisse un bloc pour le déplacer, tire sa poignée du bas pour changer la durée, touche-le pour le modifier (type, rythme, semaine de départ…).</div>`}</div>
  <div class="ez-tools"><button type="button" class="btn sm" data-ez="we">${ui.we?'Masquer le week-end':'Afficher le week-end'}</button></div>
  <div class="ez-scroll"><div class="ez-grid" data-h0="${H0}" data-hp="${HP}" style="--n:${days.length};--hp:${HP}px">
   <div class="ez-corner"></div>${days.map(d=>`<div class="ez-dh">${JC[d]}</div>`).join('')}
   <div class="ez-hours">${hrs.map(h=>`<div>${h}h</div>`).join('')}</div>
   ${days.map(d=>`<div class="ez-col" data-ezday="${d}" style="height:${(H1-H0)*HP}px">${blocks(d)}</div>`).join('')}
  </div></div>`}
function view(ctx){const T=ctx.ui.open&&ctx.list().find(x=>x.id===ctx.ui.open);if(!T)ctx.ui.open='';
  return`<div class="edtz" data-ctx="${ctx.name}">${T?edHTML(ctx,T):listHTML(ctx)}</div>`}

/* ---------- boîtes de dialogue ---------- */
function box(html,cls){const d=document.createElement('dialog');d.className='ez-dlg '+(cls||'');d.style.cssText='width:min(560px,94vw);max-height:88vh;color:var(--fg);padding:18px';d.innerHTML=html;document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();return d}
function choose(title,text,opts){return new Promise(ok=>{let v=null;const d=box(`<h2 style="margin-top:0">${E(title)}</h2><p class="mut">${E(text)}</p><div class="ez-choices">${opts.map((o,i)=>`<button type="button" class="btn ${o.pri?'pri':o.bad?'bad':''}" data-i="${i}">${E(o.l)}</button>`).join('')}<button type="button" class="btn" data-i="-1">${E(opts.cancel||'Annuler')}</button></div>`,'ez-ask');
  d.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;v=i<0?null:opts[i];d.close()});d.addEventListener('close',()=>ok(v))})}

/* ---------- période : pas de chevauchement ---------- */
let asking=false;
async function setPeriod(ctx,T,from,to,prev){if(asking)return;
  if(from&&to&&to<from){say('La date de fin doit être après la date de début');ctx.paint();return}
  const L=ctx.list(),cl=clash(L,T,from,to);
  if(!cl.length){ctx.commit(()=>{T.from=from;T.to=to;T.dirty=1},'Période de « '+T.name+' »');return}
  const O=cl[0],opts=[],st=ctx.st&&ctx.st();
  if(O.to&&(!to||to>O.to)){const nf=add(O.to,1);opts.push({l:'Commencer « '+T.name+' » le '+fd(nf)+', après « '+O.name+' »',pri:1,f:()=>{T.from=nf;T.to=to}})}
  if(from&&from>O.from)opts.push({l:'Arrêter « '+O.name+' » le '+fd(add(from,-1))+(O.on?' (son calendrier sera mis à jour)':''),f:()=>{O.to=add(from,-1);if(O.on&&st)apply(st,O);T.from=from;T.to=to}});
  if(from&&from<O.from)opts.push({l:'Finir « '+T.name+' » le '+fd(add(O.from,-1))+', avant « '+O.name+' »',f:()=>{T.from=from;T.to=add(O.from,-1)}});
  opts.cancel=prev?'Revenir aux dates d’avant':'Garder les dates d’avant';
  asking=true;let o;try{o=await choose('Ces dates chevauchent « '+O.name+' »','« '+O.name+' » va '+per(O).replace(/^Du/,'du').replace(/^À/,'à')+'. Deux emplois du temps ne peuvent pas se superposer, sinon tes cours seraient en double. Comment ajuster ?',opts)}finally{asking=false}
  const p=prev||{from:T.from,to:T.to};
  if(!o){if(prev)ctx.commit(()=>{T.from=prev.from;T.to=prev.to},'Période rétablie');else ctx.paint();return}
  ctx.commit(()=>{o.f();T.dirty=1},'Période ajustée');
  if(clash(ctx.list(),T,T.from,T.to).length)setPeriod(ctx,T,T.from,T.to,p)}

/* ---------- élément : fenêtre de modification ---------- */
function itemForm(ctx,T,it,isNew){const subs=ctx.subjects(),rts=ctx.routines(),sps=ctx.spaces();
  const o=(v,l,cur)=>`<option value="${E(v)}" ${String(v)===String(cur)?'selected':''}>${E(l)}</option>`;
  const kinds=KINDS.filter(k=>k[0]!=='r'||rts.length||it.k==='r');
  const wkOpts=ev=>Array.from({length:ev},(_,w)=>o(w,'Semaine '+LET[w]+(T.from?' : à partir de la semaine du '+fd(add(monOf(T.from),7*w)):w?' : '+(w+1)+'e semaine de la période':' : 1re semaine de la période'),it.wk)).join('');
  const d=box(`<h2 style="margin-top:0">${isNew?'Ajouter à l’emploi du temps':'Modifier'}</h2>
   <div class="ez-form">
    <label>Quoi ?<select name="k">${kinds.map(k=>o(k[0],k[1],it.k)).join('')}</select></label>
    <label data-for="m">Matière<select name="sjn">${subs.length?'':o('','Aucune matière pour l’instant','')}${subs.map(s=>o(s.name,s.name,it.sjn)).join('')}</select></label>
    <label data-for="m">Type<select name="typ">${TYPES.map(t=>o(t,t,it.typ||'Cours')).join('')}</select></label>
    <label data-for="p">Espace<select name="cat">${o('','Vie personnelle',it.cat)}${sps.map(n=>o(n,n,it.cat)).join('')}</select></label>
    <label data-for="r">Routine<select name="rid">${rts.map(r=>o(r.id,r.name,it.rid)).join('')}</select></label>
    <label data-for="m p w c" class="ez-wide">Libellé <span class="tiny" data-for="m">(facultatif : sinon « matière · type »)</span><input type="text" name="t" value="${E(it.t||'')}" maxlength="80" placeholder="${it.k==='m'?'Ex. Amphi de M. Martin':'Ex. Sport, réunion d’équipe'}"></label>
    <label>Jour<select name="day">${ORD.map(i=>o(i,JR[i],it.day)).join('')}</select></label>
    <label>Début<input type="time" name="start" value="${E(it.start)}"></label>
    <label>Fin<input type="time" name="end" value="${E(it.end)}"></label>
    <label>Rythme<select name="every">${RY.map(r=>o(r[0],r[1],it.every)).join('')}</select></label>
    <label data-ev class="ez-wide">Ça commence quelle semaine ?<select name="wk">${wkOpts(it.every)}</select></label>
   </div>
   <div class="ez-choices"><button type="button" class="btn pri" data-x="ok">${isNew?'Ajouter':'Enregistrer'}</button>${isNew?'':`<button type="button" class="btn" data-x="dup">Dupliquer</button><button type="button" class="btn bad" data-x="del">Supprimer</button>`}<button type="button" class="btn" data-x="no">Fermer</button></div>`);
  const f=n=>d.querySelector('[name="'+n+'"]');
  const sync=()=>{const k=f('k').value;d.querySelectorAll('[data-for]').forEach(x=>{x.hidden=!x.dataset.for.split(' ').includes(k)});d.querySelector('[data-ev]').hidden=+f('every').value<2};
  f('k').onchange=sync;f('every').onchange=()=>{const v=Math.min(+f('wk').value||0,+f('every').value-1);f('wk').innerHTML=wkOpts(+f('every').value);f('wk').value=v;sync()};sync();
  const read=()=>{const nt=window.normTime||(x=>x),s=nt(f('start').value),e=nt(f('end').value);
    if(!s||!e){say('Heure non comprise : écris par exemple 9, 9h10 ou 9,10');return null}
    if(toM(e)<=toM(s)){say('L’heure de fin doit être après le début');return null}
    const k=f('k').value;if(k==='m'&&!f('sjn').value){say('Choisis une matière, ou « Autre (libellé libre) »');return null}
    if(k==='r'&&!f('rid').value){say('Choisis une routine');return null}
    const r=rts.find(x=>x.id===f('rid').value);
    return{k,sjn:k==='m'?f('sjn').value:'',typ:k==='m'?f('typ').value:'',cat:k==='p'?f('cat').value:'',rid:k==='r'?f('rid').value:'',rn:r?r.name:'',t:k==='r'?'':f('t').value.trim(),day:+f('day').value,start:s,end:e,every:+f('every').value,wk:+f('wk').value||0}};
  d.querySelector('[data-x=no]').onclick=()=>d.close();
  d.querySelector('[data-x=ok]').onclick=()=>{const v=read();if(!v)return;d.close();
    const subj=subs.find(x=>x.name===v.sjn);v.sk=subj&&ctx.name!=='q'?subj.k:'';
    ctx.commit(()=>{Object.assign(it,v);normI(it);if(isNew)T.items.push(it);T.dirty=1},(isNew?'Ajouté à « ':'Modifié dans « ')+T.name+' »')};
  const dp=d.querySelector('[data-x=dup]');if(dp)dp.onclick=()=>{d.close();const c=Object.assign(clone(it),{id:'i'+ID()});delete c.eid;delete c.ap;delete c.sig;
    const len=toM(it.end)-toM(it.start),s=Math.min(1439-len,toM(it.end));c.start=fromM(s);c.end=fromM(s+len);ctx.commit(()=>{T.items.push(normI(c));T.dirty=1},'Élément dupliqué');say('Copie placée juste après : glisse-la où tu veux')};
  const dl=d.querySelector('[data-x=del]');if(dl)dl.onclick=()=>{d.close();ctx.commit(()=>{T.items=T.items.filter(x=>x!==it);T.dirty=1},'Retiré de « '+T.name+' »');say('Retiré de l’emploi du temps',true)}}
function place(ctx,T,pick,day,min){const len=pick.k==='r'?30:pick.k==='m'||pick.k==='c'&&pick.v?90:60,s=Math.max(0,Math.min(1440-len,Math.round(min/15)*15));
  const it=normI({k:pick.k,day,start:fromM(s),end:fromM(s+len)});
  if(pick.k==='m'){const sj=ctx.subjects().find(x=>x.name===pick.v);it.sjn=pick.v;it.sk=sj&&ctx.name!=='q'?sj.k:'';it.typ=ctx.ui.typ||'Cours'}
  else if(pick.k==='r'){it.rid=pick.v;const r=ctx.routines().find(x=>x.id===pick.v);it.rn=r?r.name:''}
  else if(pick.k==='p'&&pick.v)it.cat=pick.v;
  else if(pick.k==='c'&&pick.v){const src=ctx.list().flatMap(x=>x.items).find(i=>i.k==='c'&&low(i.t)===low(pick.v));it.t=pick.v;if(src){const l=toM(src.end)-toM(src.start);it.end=fromM(Math.min(1439,s+l))}}
  ctx.ui.pick=null;
  if((pick.k==='p'||pick.k==='w'||pick.k==='c')&&!pick.v){itemForm(ctx,T,it,true);ctx.paint();return}
  ctx.commit(()=>{T.items.push(it);T.dirty=1},'Ajouté à « '+T.name+' »')}

/* ---------- actions ---------- */
const getT=ctx=>ctx.list().find(x=>x.id===ctx.ui.open);
function freeFrom(L,ex){if(!L.filter(x=>x!==ex&&x.from).length)return today();if(L.some(x=>x!==ex&&x.from&&!x.to))return'';
  const m=L.filter(x=>x!==ex&&x.from).map(hi).sort().pop();return add(m,1)}
const ACTS={
  async new(ctx){const L=ctx.list();let src=null;
    if(L.length){const o=await choose('Nouvel emploi du temps','Partir d’une grille vide, ou copier un emploi du temps existant si seules quelques choses changent ?',[{l:'Partir de zéro',pri:1,v:null}].concat(sorted(L).slice(-4).reverse().map(T=>({l:'Copier « '+T.name+' »',v:T}))));if(!o)return;src=o.v}
    if(src)return ACTS.dup(ctx,src);
    const T=normT({name:L.length?'Emploi du temps '+(L.length+1):(ctx.name==='q'?'Mon emploi du temps':'Semestre 1'),from:freeFrom(L),to:'',items:[]});
    ctx.ui.open=T.id;ctx.commit(()=>{L.push(T)},'Nouvel emploi du temps');
    setTimeout(()=>{const i=document.querySelector('.edtz [data-ezf=name]');if(i){i.focus();i.select()}},80)},
  open(ctx,el){ctx.ui.open=el.dataset.id;ctx.ui.pick=null;ctx.paint();const z=document.querySelector('.edtz');if(z&&z.scrollIntoView)z.scrollIntoView({block:'start'})},
  back(ctx){ctx.ui.open='';ctx.ui.pick=null;ctx.paint()},
  pal(ctx,el){ctx.ui.pal=el.dataset.v;ctx.ui.pick=null;ctx.paint()},
  unpick(ctx){ctx.ui.pick=null;ctx.paint()},
  we(ctx){ctx.ui.we=!ctx.ui.we;ctx.paint()},
  async apply(ctx){const T=getT(ctx),st=ctx.st&&ctx.st();if(!T||!st)return;
    if(!T.from){say('Choisis d’abord la date de début (« Du »)');const i=document.querySelector('.edtz [data-ezf=from]');i&&i.focus();return}
    if(clash(ctx.list(),T,T.from,T.to).length)return setPeriod(ctx,T,T.from,T.to,{from:T.from,to:T.to});
    ctx.commit(()=>apply(st,T),'Emploi du temps appliqué : '+T.name);
    say('« '+T.name+' » appliqué : calendrier et planning à jour'+(T.from>today()?' à partir du '+fd(T.from):''),true)},
  unapply(ctx){const T=getT(ctx),st=ctx.st&&ctx.st();if(!T||!st)return;ctx.commit(()=>unapply(st,T),'Emploi du temps retiré du calendrier : '+T.name);say('Retiré du calendrier (l’emploi du temps est gardé)',true)},
  dup(ctx,src){const T=src&&src.items?src:getT(ctx);if(!T)return;const L=ctx.list();
    const c=clone(T);c.id='t'+ID();c.name=T.name+' (copie)';c.on=0;c.dirty=0;delete c.at;c.items.forEach(it=>{it.id='i'+ID();delete it.eid;delete it.ap;delete it.sig});
    let nf=T.to?add(T.to,1):'',nt='';
    if(nf){const nx=sorted(L.filter(O=>O.from&&O.from>=nf))[0];if(nx){if(nx.from===nf)nf='';else nt=add(nx.from,-1)}}
    if(nf&&clash(L,c,nf,nt).length){nf='';nt=''}
    c.from=nf;c.to=nt;ctx.ui.open=c.id;ctx.commit(()=>{L.push(c)},'Emploi du temps copié : '+T.name);
    say(nf?'Copie créée à partir du '+fd(nf)+' : renomme-la et change ce qui doit changer':'Copie créée : choisis sa période');
    setTimeout(()=>{const i=document.querySelector('.edtz [data-ezf=name]');if(i){i.focus();i.select()}},80)},
  async del(ctx){const T=getT(ctx);if(!T)return;
    const o=await choose('Supprimer « '+T.name+' » ?',T.on?'Ses cours seront retirés du calendrier pour la période '+per(T).toLowerCase()+'.':'Cet emploi du temps n’est pas appliqué : rien ne change dans le calendrier.',[{l:'Supprimer',bad:1}]);if(!o)return;
    const st=ctx.st&&ctx.st();ctx.ui.open='';ctx.commit(()=>{if(st)unapply(st,T);const L=ctx.list();L.splice(L.indexOf(T),1)},'Emploi du temps supprimé : '+T.name);say('Emploi du temps supprimé',true)}};
const ctxOf=el=>{const z=el&&el.closest&&el.closest('.edtz');return z?CTX[z.dataset.ctx]:null};
let justDragged=0;
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ez]');const ctx=b&&ctxOf(b);
  if(b&&ctx){e.preventDefault();e.stopPropagation();const f=ACTS[b.dataset.ez];if(f)Promise.resolve(f(ctx,b)).catch(err=>{console.error(err);say('Une erreur est survenue : '+err.message)});return}
  const col=e.target.closest&&e.target.closest('.ez-col'),c2=col&&ctxOf(col);
  if(!col||!c2||e.target.closest('.ez-blk')||Date.now()-justDragged<450)return;
  const T=getT(c2);if(!T)return;const g=col.closest('.ez-grid'),r=col.getBoundingClientRect(),min=(+g.dataset.h0)*60+(e.clientY-r.top)/(+g.dataset.hp)*60;
  if(c2.ui.pick)place(c2,T,c2.ui.pick,+col.dataset.ezday,min-15);
  else{const s=Math.max(0,Math.min(1380,Math.floor(min/30)*30)),subs=c2.subjects();itemForm(c2,T,normI({k:subs.length?'m':'c',sjn:subs.length?subs[0].name:'',typ:c2.ui.typ||'Cours',day:+col.dataset.ezday,start:fromM(s),end:fromM(Math.min(1439,s+90))}),true)}},true);
document.addEventListener('change',e=>{const f=e.target.closest&&e.target.closest('[data-ezf],[data-ezui]');const ctx=f&&ctxOf(f);if(!ctx)return;
  if(f.dataset.ezui){ctx.ui[f.dataset.ezui]=f.value;ctx.paint();return}
  const T=getT(ctx);if(!T)return;const k=f.dataset.ezf,v=f.value;
  if(k==='name'){const n=v.trim()||T.name;if(n!==T.name)ctx.commit(()=>{T.name=n},'Emploi du temps renommé');return}
  const from=k==='from'?v:T.from,to=k==='to'?v:T.to;if(from===T.from&&to===T.to)return;
  if(!from&&to){say('Choisis aussi la date de début');}
  setPeriod(ctx,T,from,to)});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const b=e.target.closest&&e.target.closest('.ez-blk');const ctx=b&&ctxOf(b);if(!ctx)return;e.preventDefault();const T=getT(ctx),it=T&&T.items.find(x=>x.id===b.dataset.ezit);if(it)itemForm(ctx,T,it,false)});

/* ---------- glisser : blocs (déplacer, étirer) et éléments de la palette, à la souris ou au doigt ---------- */
function scroller(el){for(let e=el&&el.parentElement;e&&e!==document.body;e=e.parentElement){const o=getComputedStyle(e).overflowY;if((o==='auto'||o==='scroll')&&e.scrollHeight>e.clientHeight+2)return e}return null}
document.addEventListener('pointerdown',e=>{if(e.button>0)return;
  const rs=e.target.closest&&e.target.closest('[data-ezrs]'),bk=!rs&&e.target.closest&&e.target.closest('.ez-blk'),ch=!rs&&!bk&&e.target.closest&&e.target.closest('[data-ezchip]'),el=rs||bk||ch;if(!el)return;
  const ctx=ctxOf(el);if(!ctx)return;const T=getT(ctx);if(!T)return;e.preventDefault();
  const z=el.closest('.edtz'),g=z.querySelector('.ez-grid'),H0=+g.dataset.h0,HP=+g.dataset.hp,pid=e.pointerId,x0=e.clientX,y0=e.clientY;
  const it=(rs||bk)&&T.items.find(x=>x.id===(rs?rs.dataset.ezrs:bk.dataset.ezit));if((rs||bk)&&!it)return;
  const blk=rs?rs.closest('.ez-blk'):bk,g0=g.getBoundingClientRect(),b0=blk&&blk.getBoundingClientRect(),grabY=b0?y0-b0.top:0;
  const sc=scroller(g),hs=z.querySelector('.ez-scroll');let lx=x0,ly=y0,on=false,raf=0,ghost=null,tgt=null;
  const pick=ch&&{k:ch.dataset.ezchip,v:ch.dataset.v,lab:ch.querySelector('span').textContent};
  const colAt=(x,y)=>{for(const c of z.querySelectorAll('.ez-col')){const r=c.getBoundingClientRect();if(x>=r.left&&x<=r.right&&y>=r.top-30&&y<=r.bottom+30)return{c,r}}return null};
  const snap=v=>Math.round(v/15)*15;
  const paint=()=>{const g1=g.getBoundingClientRect(),dx=lx-x0+(g0.left-g1.left),dy=ly-y0+(g0.top-g1.top);
    if(!on){if(Math.hypot(lx-x0,ly-y0)<6)return;on=true;document.documentElement.classList.add('ez-dragging');
      if(blk)blk.classList.add('ez-drag');else{ghost=document.createElement('div');ghost.className='ez-ghost';ghost.style.setProperty('--c',ch.style.getPropertyValue('--c'));ghost.textContent=pick.lab;document.body.append(ghost)}}
    const s0=toM(it?it.start:'00:00'),len=it?toM(it.end)-s0:(pick.k==='r'?30:pick.k==='m'?90:60);
    if(rs){const en=Math.max(s0+15,Math.min(1440,s0+snap(len+dy/HP*60)));blk.style.height=Math.max(18,(en-s0)*HP/60)+'px';tgt={end:en};blk.querySelector('.ez-h').textContent=fromM(s0)+'–'+fromM(Math.min(1439,en));return}
    const hit=colAt(lx,ly);z.querySelectorAll('.ez-col.ez-over').forEach(c=>c.classList.remove('ez-over'));
    if(hit){hit.c.classList.add('ez-over');const st=Math.max(0,Math.min(1440-len,snap(H0*60+(ly-hit.r.top-(blk?grabY:10))/HP*60)));tgt={day:+hit.c.dataset.ezday,st,len}}else tgt=null;
    if(blk){blk.style.transform=`translate(${dx}px,${dy}px)`;if(tgt)blk.querySelector('.ez-h').textContent=fromM(tgt.st)+'–'+fromM(Math.min(1439,tgt.st+len))}
    else{ghost.style.transform=`translate(${lx-20}px,${ly-18}px)`;ghost.dataset.t=tgt?JC[tgt.day]+' '+fromM(tgt.st):''}};
  const edge=()=>{const r=sc?sc.getBoundingClientRect():{top:0,bottom:innerHeight},t=Math.max(0,r.top),bt=Math.min(innerHeight,r.bottom),Z=Math.min(80,(bt-t)/4);let v=0;
    if(on){if(ly<t+Z)v=-Math.ceil((t+Z-ly)/Z*12);else if(ly>bt-Z)v=Math.ceil((ly-bt+Z)/Z*12)}
    let h=0;if(on&&hs&&!rs){const hr=hs.getBoundingClientRect();if(lx<hr.left+30)h=-8;else if(lx>hr.right-30)h=8}
    if(v){if(sc)sc.scrollTop+=v;else scrollBy(0,v)}if(h)hs.scrollLeft+=h;if(v||h)paint();raf=requestAnimationFrame(edge)};
  const move=ev=>{if(ev.pointerId!==pid)return;lx=ev.clientX;ly=ev.clientY;if(ev.cancelable)ev.preventDefault();paint();if(!raf)raf=requestAnimationFrame(edge)};
  const end=ev=>{if(ev.pointerId!==pid)return;removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);cancelAnimationFrame(raf);
    document.documentElement.classList.remove('ez-dragging');if(ghost)ghost.remove();z.querySelectorAll('.ez-col.ez-over').forEach(c=>c.classList.remove('ez-over'));
    if(!on){if(ev.type!=='pointerup')return;justDragged=Date.now();
      if(ch){ctx.ui.pick=ctx.ui.pick&&ctx.ui.pick.k===pick.k&&ctx.ui.pick.v===pick.v?null:pick;ctx.paint();return}
      itemForm(ctx,T,it,false);return}
    justDragged=Date.now();
    if(ev.type!=='pointerup'||!tgt){ctx.paint();return}
    if(rs){ctx.commit(()=>{it.end=fromM(Math.min(1439,tgt.end));T.dirty=1},'Durée modifiée');return}
    if(ch){place(ctx,T,pick,tgt.day,tgt.st);return}
    if(tgt.day===it.day&&fromM(tgt.st)===it.start){ctx.paint();return}
    ctx.commit(()=>{it.day=tgt.day;it.start=fromM(tgt.st);it.end=fromM(Math.min(1439,tgt.st+tgt.len));T.dirty=1},'Déplacé dans « '+T.name+' »')};
  addEventListener('pointermove',move,{passive:false});addEventListener('pointerup',end);addEventListener('pointercancel',end)});

/* ---------- styles ---------- */
const css=document.createElement('style');css.textContent=`
.edtz{--ezr:12px}
.edtz .ez-head{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;margin-bottom:6px}.edtz .ez-head p{margin:0;flex:1 1 320px}
.edtz .ez-stacks{margin-bottom:12px}.edtz .ez-card{min-height:120px;margin-top:10px;border-top-left-radius:0}.edtz .ez-card::after{display:none}.edtz .ez-card::before{transform:none;opacity:1;inset:auto;left:-1px;top:-15px;width:42%;height:14px;border-radius:10px 10px 0 0;border:1px solid var(--line);border-bottom:0;background:color-mix(in srgb,var(--c) 30%,var(--bg2));z-index:0}.edtz .ez-empty{padding:18px 0}
.edtz .ez-pill{display:inline-flex;align-self:flex-start;align-items:center;border-radius:99px;padding:2px 10px;font-size:12px;font-weight:500;background:color-mix(in srgb,var(--fg) 8%,transparent);color:var(--fg2)}
.edtz .ez-live .ez-pill,.edtz .ez-pill.ez-live{background:color-mix(in srgb,#30a46c 22%,transparent);color:var(--fg)}
.edtz .ez-warn .ez-pill,.edtz .ez-pill.ez-warn{background:color-mix(in srgb,#f08a24 25%,transparent);color:var(--fg)}
.edtz .ez-card.ez-live{--c:#30a46c}.edtz .ez-card.ez-on{--c:var(--ac,#2f7cf6)}.edtz .ez-card.ez-warn{--c:#f08a24}.edtz .ez-card.ez-wait,.edtz .ez-card.ez-off{--c:#8e8e93}
.edtz .ez-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}
.edtz .ez-meta{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}.edtz .ez-meta label{display:flex;flex-direction:column;gap:4px}.edtz .ez-meta .ez-name{flex:1 1 220px}.edtz .ez-meta input{min-height:40px;padding:0 12px}
.edtz .ez-meta input[aria-invalid=true]{outline:2px solid #f08a24;outline-offset:1px}
.edtz .ez-warn{margin:8px 0 0;font-size:13px;color:var(--fg2)}
.edtz .ez-acts{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.edtz .ez-pal{border:1px solid var(--line);border-radius:16px;padding:10px;margin-bottom:10px;background:color-mix(in srgb,var(--bg2) 70%,transparent)}
.edtz .ez-ptabs{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px}.edtz .ez-ptabs button{border:0;background:none;color:var(--fg2);border-radius:99px;padding:0 12px;min-height:34px;font:inherit}.edtz .ez-ptabs button.on{background:color-mix(in srgb,var(--fg) 12%,transparent);color:var(--fg);font-weight:600}
.edtz .ez-chips{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}
.edtz .ez-chip{display:inline-flex;flex-direction:column;align-items:flex-start;gap:1px;min-height:44px;padding:6px 12px 6px 10px;border-radius:12px;border:1px solid var(--line);border-left:5px solid var(--c);background:var(--bg2);color:var(--fg);font:inherit;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;text-align:left}
.edtz .ez-chip small{font-size:11px;color:var(--fg2);background:color-mix(in srgb,var(--c) 22%,transparent);border-radius:6px;padding:0 6px}
.edtz .ez-chip.on{outline:2px solid var(--c);outline-offset:2px}
.edtz .ez-typ{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--fg2)}.edtz .ez-typ select{min-height:36px;padding:0 10px}
.edtz .ez-pick{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;font-weight:500}
.edtz .ez-tools{display:flex;justify-content:flex-end;margin-bottom:6px}
.edtz .ez-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:16px;background:var(--bg2)}
.edtz .ez-grid{display:grid;grid-template-columns:38px repeat(var(--n),minmax(58px,1fr));min-width:calc(38px + var(--n) * 58px)}
.edtz .ez-dh{text-align:center;font-size:12px;font-weight:600;padding:8px 0;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg2);z-index:2}.edtz .ez-corner{border-bottom:1px solid var(--line)}
.edtz .ez-hours div{height:var(--hp);font-size:11px;color:var(--fg2);text-align:right;padding-right:6px;transform:translateY(-6px)}.edtz .ez-hours div:first-child{transform:none}
.edtz .ez-col{position:relative;border-left:1px solid var(--line);background:repeating-linear-gradient(to bottom,color-mix(in srgb,var(--fg) 9%,transparent) 0 1px,transparent 1px var(--hp));cursor:copy}
.edtz .ez-col.ez-over{background-color:color-mix(in srgb,var(--fg) 6%,transparent)}
.edtz .ez-blk{position:absolute;box-sizing:border-box;overflow:hidden;border-radius:10px;padding:4px 6px 10px;display:flex;flex-direction:column;align-items:flex-start;gap:1px;background:color-mix(in srgb,var(--c) 26%,var(--bg2));border-left:4px solid var(--c);color:var(--fg);font-size:12px;line-height:1.2;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;z-index:1}
.edtz .ez-blk:focus-visible{outline:2px solid var(--fg)}
.edtz .ez-blk .ez-t{font-size:12.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.edtz .ez-blk .ez-tag{font-size:10.5px;font-weight:600;border-radius:5px;padding:0 5px;background:color-mix(in srgb,var(--c) 45%,transparent)}
.edtz .ez-blk .ez-lab,.edtz .ez-blk .ez-h,.edtz .ez-blk .ez-rh{font-size:10.5px;color:var(--fg2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.edtz .ez-blk.ez-drag{opacity:.85;z-index:30;box-shadow:0 8px 24px rgba(0,0,0,.3);cursor:grabbing}
.edtz .ez-rs{position:absolute;left:0;right:0;bottom:0;height:12px;cursor:ns-resize;touch-action:none}
.edtz .ez-rs::after{content:'';position:absolute;left:50%;bottom:3px;width:22px;height:3px;margin-left:-11px;border-radius:2px;background:color-mix(in srgb,var(--fg) 45%,transparent)}
@media(pointer:coarse){.edtz .ez-rs{height:18px}.edtz .ez-blk{padding-bottom:16px}}
.ez-ghost{position:fixed;left:0;top:0;z-index:9999;pointer-events:none;padding:8px 12px;border-radius:12px;background:var(--bg2,#222);color:var(--fg,#fff);border-left:5px solid var(--c);box-shadow:0 10px 30px rgba(0,0,0,.35);font:600 13px -apple-system,system-ui,sans-serif}
.ez-ghost[data-t]:not([data-t=""])::after{content:' · ' attr(data-t);font-weight:400;opacity:.8}
html.ez-dragging,html.ez-dragging *{cursor:grabbing!important;user-select:none!important;-webkit-user-select:none!important}
.ez-dlg .ez-form{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}.ez-dlg .ez-form label{display:flex;flex-direction:column;gap:4px;font-size:13px}.ez-dlg .ez-form .ez-wide{grid-column:1/-1}
.ez-dlg .ez-form input,.ez-dlg .ez-form select{min-height:42px;padding:0 12px;font-size:16px}
.ez-dlg .ez-choices{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.ez-dlg .ez-choices .btn{min-height:44px}
.ez-dlg .ez-choices .btn{height:auto;line-height:1.3;padding-top:9px;padding-bottom:9px;white-space:normal;text-align:center}
.ez-dlg.ez-ask .ez-choices{flex-direction:column;align-items:stretch}
.ez-dlg .ez-form label{min-width:0}.ez-dlg .ez-form input.ttin{width:100%}
`;document.head.appendChild(css);

/* ---------- branchements dans l’appli ---------- */
window.edtView=function(){const ctx=appCtx();return view(ctx)};
if(typeof render==='function'){const _r=render;render=function(){try{if(typeof S!=='undefined'&&S&&Array.isArray(S.events)){let ch=false;if(!S.edtV)ch=migrate(S)||ch;if(reconcile(S))ch=true;if(ch)persist()}}catch(err){console.error(err)}return _r.apply(this,arguments)}}
/* une routine placée dans l’emploi du temps s’affiche comme routine (à cocher), à l’heure choisie, sans doublon */
if(typeof dayItems==='function'){const _di=dayItems;dayItems=function(date){const o=_di.apply(this,arguments);
  try{if(!S.edts||!S.edts.length)return o;const rids=new Set();
    for(const i of o){if(i.k!=='ev')continue;const e=S.events.find(x=>x.id===i.id);if(!e||!e.rid||!e.edt)continue;const r=(S.routines||[]).find(x=>x.id===e.rid);if(!r)continue;
      Object.assign(i,{k:'rt',id:r.id,t:r.name,sub:'Routine',done:typeof routineDone==='function'?routineDone(r,date):false,col:typeof colOf==='function'?colOf('perso'):i.col,_edt:1});rids.add(r.id)}
    return rids.size?o.filter(i=>!(i.k==='rt'&&rids.has(i.id)&&!i._edt)):o}catch(err){console.error(err);return o}}}
/* fenêtre d’un cours : rappel de l’emploi du temps d’où il vient */
if(typeof evModal==='function'){const _ev=evModal;evModal=function(e){let h=_ev.apply(this,arguments);try{const T=e&&e.edt&&(S.edts||[]).find(x=>x.id===e.edt);
  if(T)h=h.replace('</h2>',`</h2><p class="tiny" style="margin-top:-4px">Ce cours vient de l’emploi du temps « ${E(T.name)} ». Ce que tu changes ici (heure, jour, rythme) y est repris. <button class="btn sm" data-a="edtgo" data-id="${E(T.id)}">Ouvrir l’emploi du temps</button></p>`)}catch(err){}return h}}
if(typeof ACT==='object'){ACT.edtgo=el=>{const c=appCtx();c.ui.open=el.dataset.id;c.ui.pick=null;try{modal=null}catch(e){}try{tab.cal=Object.assign(tab.cal||{date:TODAY()},{mode:'edt'});view='cal'}catch(e){}render()}}
/* « Modifier mes réponses » : le questionnaire reprend les emplois du temps actuels, et ses changements y reviennent sans rien perdre */
function hook(){if(typeof ACT!=='object'||!ACT.editq||ACT.editq.__edt)return;const _eq=ACT.editq;
  ACT.editq=function(){try{const p=window.getProfile&&window.getProfile();if(p&&typeof S!=='undefined'&&S){p.A=p.A||{};p.A['4.4']={v:2,edts:clone(S.edts||[])};window.setProfile(p)}}catch(e){console.error(e)}return _eq.apply(this,arguments)};ACT.editq.__edt=1;
  const _ap=window.__applyProfileEdit;if(!_ap||_ap.__edt)return;
  window.__applyProfileEdit=async function(oldP,newP){const ov=oldP&&oldP.A&&oldP.A['4.4'],nv=newP&&newP.A&&newP.A['4.4'];
    const strip=p=>{const c=Object.assign({},p);c.A=Object.assign({},(p&&p.A)||{});c.A['4.4']=[];return c};
    await _ap(strip(oldP),strip(newP));window.setProfile(newP);
    if(!nv||Array.isArray(nv)||!Array.isArray(nv.edts)||JSON.stringify(ov)===JSON.stringify(nv))return;
    const before=new Set((S.edts||[]).map(T=>T.id));
    mut(()=>{const L=resolve(clone(nv.edts),S.subjects),keep=new Set(L.map(T=>T.id));
      for(const T of(S.edts||[]))if(!keep.has(T.id))unapply(S,T);
      S.edts=L;for(const T of L){if(!T.from){if(T.on)unapply(S,T);continue}if((T.on||!before.has(T.id))&&!clash(L,T,T.from,T.to).some(O=>O.on&&O!==T))apply(S,T);else if(T.on)T.dirty=1}},'Emplois du temps modifiés');
    say('Emplois du temps mis à jour : calendrier et planning suivent',true)};window.__applyProfileEdit.__edt=1}
hook();setTimeout(hook,0);

/* ---------- questionnaire ---------- */
window.EDT_Q=function(o){const node=document.createElement('div');
  const L=qList(o.A,o.id);
  const ctx=CTX.q=Object.assign(CTX.q||{ui:{open:'',pal:'m',pick:null,we:false}},{name:'q',
    list:()=>qList(o.A,o.id),st:()=>null,
    commit:fn=>{fn();o.save();ctx.paint()},paint:()=>{if(node.isConnected||!node.parentNode)node.innerHTML=view(ctx)},
    subjects:()=>(o.P.subjects||[]).filter(s=>s&&s.name&&!s.parent).map((s,i)=>({k:s.name,name:s.name,col:/^#[0-9a-f]{6}$/i.test(s.col||'')?s.col:((window.COLS||[])[i%((window.COLS||[]).length||1)]||'#8e8e93')})),
    routines:()=>{try{return(typeof S!=='undefined'&&S&&S.routines||[]).map(r=>({id:r.id,name:r.name}))}catch(e){return[]}},
    spaces:()=>{try{return((typeof S!=='undefined'&&S&&S.set&&S.set.spaces)||[]).map(s=>s.name).filter(Boolean)}catch(e){return[]}}});
  if(L.length===1&&!ctx.ui.open&&!ctx.ui.seen){ctx.ui.open=L[0].id}ctx.ui.seen=1;
  /* questionnaire en pages : glisser dans l’éditeur ne doit pas changer de page */
  node.classList.add('noswipe');node.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY))e.stopPropagation()},{passive:true});
  node.innerHTML=view(ctx);return[node]};

window.EDT={apply,unapply,migrate,resolve,fromAnswers,clash,absorb,reconcile,fromRows,title,firstDate};
window.edtAbsorb=e=>{try{return absorb(S,e)}catch(err){console.error(err);return false}};
})();
