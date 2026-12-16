/* ---------- Espace Sport : séances, objectif de minutes par semaine, régularité ----------
   Données : S.sport = {cfg:{goal (minutes par semaine), acts:[favoris]}, log:[{id,date,act,min,eff,km,note,rid}]}.
   Le planning des séances est une routine ordinaire reliée à l'espace (r.sp = id de l'espace) :
   elle s'affiche déjà dans le calendrier et dans Routines. */
(function(){
'use strict';
const MD=window.MD;
const ACTS=[['course','Course'],['muscu','Musculation'],['velo','Vélo'],['natation','Natation'],['marche','Marche'],['yoga','Yoga ou étirements'],['foot','Football'],['basket','Basket'],['danse','Danse'],['combat','Sport de combat'],['tennis','Tennis ou badminton'],['autre','Autre']];
const EFF=['Très facile','Facile','Moyen','Difficile','Très difficile'];
const fill=T=>{const s=T.sport=T.sport||{};s.log=s.log||[];s.cfg=Object.assign({goal:150,acts:[]},s.cfg||{});return s};
const SP=()=>fill(S);
const actName=k=>(ACTS.find(a=>a[0]===k)||[0,k||'Séance'])[1];
const actList=()=>{const fav=SP().cfg.acts||[];return ACTS.filter(a=>fav.includes(a[0])).concat(ACTS.filter(a=>!fav.includes(a[0])))};
const wkOf=d=>mondayOf(d);
const minsOf=w=>SP().log.filter(x=>x.date&&wkOf(x.date)===w).reduce((a,x)=>a+(+x.min||0),0);
const hm=m=>m>=60?Math.floor(m/60)+' h'+(m%60?' '+String(m%60).padStart(2,'0'):''):m+' min';
const routs=sp=>(S.routines||[]).filter(r=>r.sp===sp.id);

function stats(){const s=SP(),g=+s.cfg.goal||150,w0=wkOf(TODAY());
  const weeks=Array.from({length:12},(_,i)=>addD(w0,-7*(11-i))),mins=weeks.map(minsOf);
  const cur=mins[11],full=mins.slice(0,11);
  let streak=0;for(let i=10;i>=0;i--){if(full[i]>=g)streak++;else break}if(cur>=g)streak++;
  const l4=full.slice(-4),avg4=Math.round(l4.reduce((a,b)=>a+b,0)/4);
  const since=addD(w0,-28),recent=s.log.filter(x=>x.date>=since&&x.eff);
  const eff=recent.length?recent.reduce((a,x)=>a+(+x.eff),0)/recent.length:null;
  const nWeek=s.log.filter(x=>x.date&&wkOf(x.date)===w0).length;
  return{g,weeks,mins,cur,streak,avg4,eff,nWeek}}

function chart(st){const W=560,H=180,pl=40,pr=10,pt=12,pb=24,iw=W-pl-pr,ih=H-pt-pb,n=12,max=Math.max(st.g*1.3,...st.mins,60);
  const bw=iw/n,Y=v=>pt+ih-(v/max)*ih;
  const step=max>600?120:max>300?60:30;let grid='';for(let v=step;v<max;v+=step)grid+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="currentColor" opacity=".1"/><text x="${pl-6}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">${v}</text>`;
  const bars=st.mins.map((v,i)=>{const x=pl+i*bw+bw*.18,w=bw*.64,h=Math.max(v?3:2,(v/max)*ih),ok=v>=st.g;
    return `<rect x="${x.toFixed(1)}" y="${(pt+ih-h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${v?'var(--ac)':'currentColor'}" opacity="${!v?.15:i===n-1?1:ok?.85:.45}"><title>Semaine du ${esc(fmt(st.weeks[i]))} : ${v} min</title></rect>`}).join('');
  const lab=st.weeks.map((w,i)=>i%2&&i!==n-1?'':`<text x="${(pl+i*bw+bw/2).toFixed(1)}" y="${H-6}" text-anchor="middle" font-size="10" fill="currentColor" opacity="${i===n-1?.9:.6}">${i===n-1?'cette sem.':+w.slice(8)+'/'+ +w.slice(5,7)}</text>`).join('');
  return `<svg class="md-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Minutes de sport par semaine sur 12 semaines, objectif ${st.g} minutes ; cette semaine ${st.cur} minutes">${grid}${bars}
   <line x1="${pl}" x2="${W-pr}" y1="${Y(st.g).toFixed(1)}" y2="${Y(st.g).toFixed(1)}" stroke="currentColor" stroke-dasharray="5 4" opacity=".6"/><text x="${W-pr}" y="${(Y(st.g)-5).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity=".75">objectif ${st.g} min</text>${lab}</svg>`}

function planned(sp){const t=TODAY(),o=[];for(let i=0;i<7;i++){const d=addD(t,i);for(const r of routs(sp))if(routineOn(r,d)&&!routineDone(r,d)&&!SP().log.some(x=>x.rid===r.id&&x.date===d))o.push({r,d})}return o.slice(0,4)}
const DAYS=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];

function vWeek(sp){const st=stats(),r=st.cur/st.g,pl=planned(sp),rs=routs(sp);
  return `<div class="md-grid">
   <div class="card"><div class="tiny mut">Cette semaine</div><div class="md-big">${st.cur} <span style="font-size:20px;font-weight:500" class="mut">/ ${st.g} min</span></div>${MD.bar(r)}
    <div class="sm mut">${st.cur>=st.g?'Objectif atteint, bravo.':'Encore '+(st.g-st.cur)+' min pour atteindre ton objectif.'}</div>
    <div class="row" style="margin-top:10px"><button class="btn pri" data-a="spnew">+ Séance</button></div></div>
   <div class="card"><div class="tiny mut">Séances prévues</div>${pl.length?pl.map(x=>`<div class="md-row"><span class="md-t"><b>${esc(x.r.name)}</b> <span class="mut">${esc(fmt(x.d))}${x.r.time?' à '+esc(x.r.time):''}</span></span><button class="btn sm" data-a="spnew" data-d="${esc(x.d)}" data-rid="${esc(x.r.id)}">Fait</button></div>`).join(''):
    rs.length?'<p class="sm mut">Rien de prévu ces 7 prochains jours.</p>':`<p class="sm mut" style="margin-top:4px">Choisis tes jours d’entraînement : une routine est créée, visible dans le calendrier et dans Routines.</p>
    <div class="row" style="gap:10px;flex-wrap:wrap">${DAYS.map((d,i)=>`<label class="row" style="gap:4px"><input type="checkbox" name="spr_day" value="${(i+1)%7}"> ${d}</label>`).join('')}</div>
    <div class="row" style="gap:10px;margin-top:8px;flex-wrap:wrap;align-items:flex-end"><label class="md-f" style="margin:0">Heure<input id="spr_time" type="time" value="18:00" style="width:120px"></label><label class="md-f" style="margin:0">Durée (min)<input id="spr_dur" type="number" inputmode="numeric" min="5" max="600" value="60" style="width:100px"></label><button class="btn" data-a="sprout">Planifier</button></div>`}</div>
  </div>
  <div class="md-kpis">${MD.kpi('Séances cette semaine',st.nWeek)}${MD.kpi('Semaines d’affilée',st.streak,'objectif atteint')}${MD.kpi('Moyenne sur 4 semaines',st.avg4+' min')}${MD.kpi('Effort moyen',st.eff==null?'—':EFF[Math.round(st.eff)-1],'4 dernières semaines')}</div>
  <div class="card" style="margin-bottom:16px"><h2 style="margin-top:0">12 dernières semaines</h2><div class="tiny mut">Minutes par semaine (barres) et ton objectif (tirets)</div>${chart(st)}</div>
  <details class="card"><summary><b>Réglages</b></summary>
   <label class="md-f" style="max-width:260px">Objectif par semaine (minutes)<input data-spc="goal" type="number" inputmode="numeric" min="10" max="2000" step="10" value="${st.g}"></label>
   <div class="tiny mut" style="margin-top:4px">L’OMS recommande au moins 150 minutes d’activité modérée par semaine pour les adultes.</div>
   ${rs.length?`<p class="sm" style="margin-top:12px">Planning : ${rs.map(r=>esc(r.name)+' ('+((r.days||[]).length===7?'tous les jours':(r.days||[]).map(d=>DAYS[(d+6)%7]).join(', '))+(r.time?' à '+esc(r.time):'')+')').join(' ; ')}. <button class="btn sm" data-a="go" data-v="routs">Modifier dans Mes routines</button></p>`:''}</details>`}

function vLog(sp){const l=SP().log.slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0),by={};l.forEach(x=>{const w=wkOf(x.date);(by[w]=by[w]||[]).push(x)});
  return `<div class="card"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button class="btn pri" data-a="spnew">+ Séance</button><span class="grow"></span><span class="sm mut">${l.length} séance(s) au total</span></div>
   ${Object.keys(by).length?Object.keys(by).slice(0,26).map(w=>`<div class="md-day">Semaine du ${esc(fmt(w))} · ${hm(by[w].reduce((a,x)=>a+(+x.min||0),0))}</div>`+by[w].map(x=>`<div class="md-row"><button class="md-hit" data-a="spedit2" data-id="${esc(x.id)}" aria-label="Modifier la séance : ${esc(actName(x.act))}, ${esc(fmt(x.date))}"><span class="dot" style="background:var(--ac)"></span><span class="md-t"><b>${esc(actName(x.act))}</b> <span class="mut">${esc(fmt(x.date))}${x.km?' · '+String(x.km).replace('.',',')+' km':''}${x.eff?' · '+EFF[x.eff-1].toLowerCase():''}${x.note?' · '+esc(x.note):''}</span></span><span class="md-amt">${hm(+x.min||0)}</span></button></div>`).join('')).join(''):'<p class="mut" style="margin-top:14px">Aucune séance pour l’instant. Note ta première avec « + Séance ».</p>'}</div>`}

function form(o){const ed=!!o.id;
  return `<div class="md-dlg"><h2 style="margin-top:0">${ed?'Modifier la séance':'Nouvelle séance'}</h2>
   <fieldset style="margin-top:0"><legend>Activité</legend>${MD.chips('so_act',actList(),o.act||actList()[0][0])}</fieldset>
   <label class="md-f">Durée (minutes)<input id="so_min" class="md-amtin" type="number" inputmode="numeric" min="1" max="1440" value="${esc(o.min||'')}" placeholder="45"></label>
   <div class="md-chips" style="margin-top:8px">${[20,30,45,60,90].map(m=>`<button type="button" class="btn sm" data-somin="${m}">${m} min</button>`).join('')}</div>
   <fieldset><legend>Effort ressenti</legend>${MD.chips('so_eff',EFF.map((l,i)=>[String(i+1),l]),String(o.eff||3))}</fieldset>
   <div class="row" style="gap:12px;flex-wrap:wrap"><label class="md-f">Date<input id="so_date" type="date" value="${esc(o.date||TODAY())}"></label><label class="md-f">Distance (km, facultatif)<input id="so_km" inputmode="decimal" autocomplete="off" value="${o.km?esc(String(o.km).replace('.',',')):''}" style="width:130px"></label></div>
   <label class="md-f">Note (facultatif)<input id="so_note" maxlength="80" placeholder="Ex. fractionné 6 × 400 m" value="${esc(o.note||'')}"></label>
   <div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap"><button class="btn pri" data-a="spsave2" data-id="${esc(o.id||'')}" data-rid="${esc(o.rid||'')}">Enregistrer</button>${ed?`<button class="btn bad" data-a="spdel2" data-id="${esc(o.id)}" style="margin-left:auto">Supprimer</button>`:''}</div></div>`}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-somin]');if(!b)return;const i=MD.q('#so_min');if(i){i.value=b.dataset.somin;i.focus()}});
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset||el.dataset.spc!=='goal')return;const v=Math.round(+el.value);if(!(v>=10&&v<=2000)){toast('Choisis un objectif entre 10 et 2000 minutes');return}mut(()=>{SP().cfg.goal=v},'Objectif de sport')});
const open=o=>{MD.sheet(form(o))};
ACT.spnew=function(el){const rid=el&&el.dataset&&el.dataset.rid,R=rid&&(S.routines||[]).find(r=>r.id===rid);open({date:(el&&el.dataset&&el.dataset.d)||TODAY(),rid:rid||'',min:R&&R.dur||''})};
ACT.spedit2=function(el){const x=SP().log.find(y=>y.id===el.dataset.id);if(x)open(x)};
ACT.spsave2=function(el){const min=Math.round(+MD.q('#so_min').value);if(!(min>0&&min<=1440)){toast('Indique la durée en minutes');MD.q('#so_min').focus();return}
  const kmv=(MD.q('#so_km').value||'').trim().replace(',','.'),km=kmv===''?0:+kmv;if(kmv!==''&&!(km>0&&km<1000)){toast('Distance non reconnue : écris par exemple 5,2');return}
  const o={act:(MD.q('[name=so_act]:checked')||{}).value||'autre',min,eff:+((MD.q('[name=so_eff]:checked')||{}).value||0),km:km?Math.round(km*100)/100:0,date:MD.q('#so_date').value||TODAY(),note:(MD.q('#so_note').value||'').trim()};
  const id=el.dataset.id,rid=el.dataset.rid;MD.close();
  mut(()=>{const s=SP();let x=s.log.find(y=>y.id===id);if(!x){x={id:uid(),rid:rid||''};s.log.push(x)}Object.assign(x,o);
    /* séance faite pour une routine prévue : la routine est cochée aussi */
    const R=x.rid&&(S.routines||[]).find(r=>r.id===x.rid);if(R&&R.steps&&R.steps.length&&routineOn(R,x.date)){R.log=R.log||{};const l=R.log[x.date]=R.log[x.date]||{};R.steps.forEach(st=>l[st.id]=1)}},
    id?'Séance modifiée':'Séance enregistrée');
  if(!id){const st=stats();toast(st.cur>=st.g?'Séance enregistrée : objectif de la semaine atteint':'Séance enregistrée : '+st.cur+' / '+st.g+' min cette semaine')}};
ACT.spdel2=function(el){MD.close();mut(()=>{const s=SP();s.log=s.log.filter(x=>x.id!==el.dataset.id)},'Séance supprimée');toast('Séance supprimée','undo')};
ACT.sprout=function(){const sp=modelSpace('sport');if(!sp)return;const days=[...document.querySelectorAll('[name=spr_day]:checked')].map(i=>+i.value);
  if(!days.length){toast('Coche au moins un jour');return}const time=document.getElementById('spr_time').value||'',dur=Math.round(+document.getElementById('spr_dur').value)||60;
  mut(()=>{S.routines.push({id:uid(),name:sp.name,time,freq:days.length===7?'daily':'weekly',start:TODAY(),days,steps:[{id:uid(),t:'Séance'}],log:{},sp:sp.id,dur})},'Séances planifiées');
  toast('Séances planifiées : elles apparaissent dans le calendrier')};

/* cocher la routine de sport propose d'enregistrer la séance, durée déjà remplie */
const r0=ACT.rtstep;
ACT.rtstep=function(el){const[rid,,d]=String(el.dataset.id||'').split('|'),R0=(S.routines||[]).find(r=>r.id===rid),was=R0?routineDone(R0,d):true;
  const out=r0.apply(this,arguments);
  const R=(S.routines||[]).find(r=>r.id===rid);
  if(R&&R.sp&&window.spaceOf&&spaceOf(R.sp)&&!was&&routineDone(R,d)&&!SP().log.some(x=>x.rid===R.id&&x.date===d))setTimeout(()=>open({date:d,rid:R.id,min:R.dur||''}),60);
  return out};

/* ---------- modèle ---------- */
/* relie la routine « Sport » du questionnaire, ou celle d'un ancien espace Sport supprimé puis recréé */
const link=(T,s)=>{const ids=((T.set&&T.set.spaces)||[]).map(x=>x.id),free=r=>!r.sp||!ids.includes(r.sp);
  const l=(T.routines||[]).filter(r=>free(r)&&(r.sp||/^sport$/i.test(r.name||'')));l.forEach(R=>{R.sp=s.id;R.dur=R.dur||60})};
window.MODELES.sport={name:'Sport',desc:'Séances, objectif de la semaine et régularité',sections:['tasks','res','rout','goals'],
  tabs:[['sem','Cette semaine'],['log','Séances']],
  init(s){fill(S);link(S,s)},
  initT(T,s,A){const x=fill(T),m=parseInt((A&&A['6.1c'])||'',10);if(m)x.cfg.goal=m;
    const map={'Course':'course','Musculation':'muscu','Vélo':'velo','Natation':'natation','Marche':'marche','Yoga ou étirements':'yoga','Football':'foot','Basket':'basket','Danse':'danse','Sport de combat':'combat','Tennis ou badminton':'tennis'};
    x.cfg.acts=((A&&A['6.1b'])||[]).map(a=>map[a]).filter(Boolean);
    /* jours et heure choisis au questionnaire : une séance « Sport » ces jours-là */
    const sd=A&&A['6.1d'];if(sd&&Array.isArray(sd.days)&&sd.days.length){T.routines=T.routines||[];let R=T.routines.find(r=>/^sport$/i.test(r.name||''));
      if(!R){R={id:uid(),name:'Sport',time:sd.time||'18:00',freq:'daily',start:TODAY(),days:sd.days.slice(),steps:[{id:uid(),t:'Séance de sport'},{id:uid(),t:'Étirements'}],log:{}};T.routines.push(R)}
      else{R.days=sd.days.slice();R.time=sd.time||R.time}}
    link(T,s)},
  head:()=>`<button class="btn pri" data-a="spnew">+ Séance</button>`,
  view(sp,st){return st.t==='log'?vLog(sp):vWeek(sp)},
  dash(sp){const st=stats();return `<div class="md-dash"><h2>${esc(sp.name)}</h2><div class="md-big" style="font-size:26px">${st.cur} <span class="mut" style="font-size:16px;font-weight:500">/ ${st.g} min</span></div><div class="sm mut">cette semaine${st.streak>1?' · '+st.streak+' semaines d’affilée':''}</div>${MD.bar(st.cur/st.g)}<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm pri" data-a="spnew">+ Séance</button><button class="btn sm" data-a="go" data-v="${esc(sp.id)}">Ouvrir</button></div></div>`}};
})();
