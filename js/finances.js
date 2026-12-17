/* ---------- Espace Finances : budget du mois, dépenses et revenus, opérations récurrentes ----------
   Données : S.fin = {dispo, epargne (centimes), cats:[{id,name,budget}], ops:[{id,date,amt,sens,cat,note,recId}],
   rec:[{id,t,day,amt,sens,cat,from}], recDone:{'recId|AAAA-MM':1}}. Montants en centimes. Rien n'est envoyé ailleurs. */
(function(){
'use strict';
const MD=window.MD;
const OUT=[['log','Logement'],['cou','Courses'],['tra','Transport'],['sor','Sorties et restos'],['abo','Abonnements'],['etu','Études'],['san','Santé'],['sho','Shopping'],['div','Autre']];
const IN=[['bou','Bourse'],['aid','Aides (APL, CAF)'],['job','Job ou salaire'],['fam','Famille'],['rin','Autre revenu']];
const fill=T=>{const f=T.fin=T.fin||{};f.ops=f.ops||[];f.rec=f.rec||[];f.recDone=f.recDone||{};
  f.cats=f.cats||OUT.map(([id,name])=>({id,name,budget:0}));if(f.dispo==null)f.dispo=0;if(f.epargne==null)f.epargne=0;return f};
const F=()=>fill(S);
const catName=(id,sens)=>{if(sens==='in')return(IN.find(c=>c[0]===id)||[0,'Revenu'])[1];const c=F().cats.find(c=>c.id===id);return c?c.name:'Autre'};
const mOf=d=>d.slice(0,7);
const pad2=n=>String(n).padStart(2,'0');
const nDays=m=>{const[y,mo]=m.split('-').map(Number);return new Date(y,mo,0).getDate()};
const addM=(m,k)=>{let[y,mo]=m.split('-').map(Number);mo+=k;while(mo>12){mo-=12;y++}while(mo<1){mo+=12;y--}return y+'-'+pad2(mo)};
const mLabel=m=>{const[y,mo]=m.split('-').map(Number);const l=MONL[mo-1];return l[0].toUpperCase()+l.slice(1)+' '+y};
const recDate=(r,m)=>m+'-'+pad2(Math.min(Math.max(1,+r.day||1),nDays(m)));

/* les opérations récurrentes s'ajoutent toutes seules le jour venu (une fois par mois, même si on supprime l'opération ensuite) */
function syncRec(){const f=F(),t=TODAY(),cur=mOf(t);let ch=false;
  for(const r of f.rec){let m=r.from||cur;if(m<addM(cur,-24))m=addM(cur,-24);
    for(;m<=cur;m=addM(m,1)){const k=r.id+'|'+m,d=recDate(r,m);if(f.recDone[k]||d>t)continue;
      f.ops.push({id:uid(),date:d,amt:r.amt,sens:r.sens||'out',cat:r.cat,note:r.t||'',recId:r.id});f.recDone[k]=1;ch=true}}
  if(ch)try{persist()}catch(e){}}
function upcoming(m){const f=F(),t=TODAY();
  return f.rec.filter(r=>(r.from||'')<=m).map(r=>({r,d:recDate(r,m)})).filter(x=>x.d>t&&!f.recDone[x.r.id+'|'+m]).sort((a,b)=>a.d<b.d?-1:1)}
function month(m){const f=F(),ops=f.ops.filter(o=>o.date&&o.date.startsWith(m));
  const out=ops.filter(o=>o.sens!=='in').reduce((a,o)=>a+o.amt,0),inn=ops.filter(o=>o.sens==='in').reduce((a,o)=>a+o.amt,0);
  const up=upcoming(m).filter(x=>(x.r.sens||'out')==='out').reduce((a,x)=>a+x.r.amt,0);
  const base=Math.max(inn,f.dispo||0),reste=base-out-up-(f.epargne||0);
  return{ops,out,inn,up,base,reste,fromInc:inn>0&&inn>=(f.dispo||0)}}

/* courbe : dépenses cumulées jour après jour, et rythme régulier (base ÷ jours du mois) */
function chart(m,s){const n=nDays(m),t=TODAY(),cur=mOf(t),last=m<cur?n:m===cur?+t.slice(8):0;
  const per=Array(n+1).fill(0);s.ops.forEach(o=>{if(o.sens!=='in')per[+o.date.slice(8)]+=o.amt});
  const cum=[];let a=0;for(let d=1;d<=n;d++){a+=per[d];cum.push(d<=last?a:null)}
  const W=560,H=190,pl=48,pr=10,pt=12,pb=24,iw=W-pl-pr,ih=H-pt-pb,max=Math.max(1000,s.base,a)*1.08;
  const X=d=>pl+(d-1)*iw/(n-1),Y=v=>pt+ih-(v/max)*ih;
  const step=[1000,2000,5000,10000,20000,50000,100000,200000,500000].find(v=>max/v<=5)||1e6;
  let grid='';for(let v=step;v<max;v+=step)grid+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="currentColor" opacity=".12"/><text x="${pl-6}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">${MD.eur(v,{round:1})}</text>`;
  const path=cum.map((v,i)=>v==null?'':(i?'L':'M')+X(i+1).toFixed(1)+' '+Y(v).toFixed(1)).join('');
  const lab=[1,5,10,15,20,25,n].filter((d,i,l)=>l.indexOf(d)===i&&(d===n||n-d>2)).map(d=>`<text x="${X(d).toFixed(1)}" y="${H-6}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">${d}</text>`).join('');
  const pace=s.base>0?`<line x1="${X(1)}" y1="${Y(0)}" x2="${X(n)}" y2="${Y(s.base).toFixed(1)}" stroke="currentColor" stroke-dasharray="5 4" opacity=".5"/><text x="${W-pr}" y="${(Y(s.base)-5).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity=".7">${MD.eur(s.base,{round:1})}</text>`:'';
  const end=last?`<circle cx="${X(last).toFixed(1)}" cy="${Y(cum[last-1]).toFixed(1)}" r="4" fill="var(--ac)"><title>${MD.eur(cum[last-1])} dépensés au ${last}</title></circle>`:'';
  return `<svg class="md-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Dépenses cumulées de ${esc(mLabel(m))} : ${MD.eur(a)}${s.base?' sur '+MD.eur(s.base):''}">${grid}<line x1="${pl}" x2="${W-pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="currentColor" opacity=".25"/>${pace}<path d="${path}" fill="none" stroke="var(--ac)" stroke-width="2.5" stroke-linejoin="round"/>${end}${lab}</svg>`}

function nav(sp,st){return `<div class="md-nav"><button class="btn" data-a="finm" data-k="${esc(sp.id)}" data-v="-1" aria-label="Mois précédent">‹</button><b aria-live="polite">${esc(mLabel(st.m))}</b><button class="btn" data-a="finm" data-k="${esc(sp.id)}" data-v="1" aria-label="Mois suivant">›</button>${st.m!==mOf(TODAY())?`<button class="btn sm ghost" data-a="finm" data-k="${esc(sp.id)}" data-v="0">Ce mois-ci</button>`:''}</div>`}
function opRow(o){const r=o.sens==='in';
  return `<div class="md-row"><button class="md-hit" data-a="finedit" data-id="${esc(o.id)}" aria-label="Modifier : ${esc(catName(o.cat,o.sens))} ${MD.eur(o.amt)}"><span class="dot" style="background:${r?'var(--good)':'var(--ac)'}"></span><span class="md-t"><b>${esc(catName(o.cat,o.sens))}</b>${o.note?' <span class="mut">'+esc(o.note)+'</span>':''}${o.recId?' <span class="tiny mut">mensuel</span>':''}</span><span class="md-amt ${r?'in':''}">${r?'+':'−'} ${MD.eur(o.amt)}</span></button></div>`}

function vMois(sp,st){const f=F(),s=month(st.m),cur=st.m===mOf(TODAY());
  if(!f.dispo&&!f.ops.length&&!f.rec.length)return nav(sp,st)+`<div class="card"><h2 style="margin-top:0">Commence par ton budget du mois</h2><p class="sm mut">Combien as-tu à dépenser chaque mois (bourse, aides, job, argent des parents) ? Tu pourras le changer dans l’onglet Budget.</p>
    <label class="md-f" style="max-width:240px">Montant par mois (€)<input id="fin_dispo0" inputmode="decimal" autocomplete="off" placeholder="Ex. 600"></label>
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn pri" data-a="findispo0">Enregistrer</button><button class="btn" data-a="finnew" data-v="out">+ Dépense</button></div></div>`;
  const used=s.base?(s.out+s.up)/s.base:0,neg=s.reste<0;
  const cats=f.cats.map(c=>({c,sp:s.ops.filter(o=>o.sens!=='in'&&o.cat===c.id).reduce((a,o)=>a+o.amt,0)})).filter(x=>x.sp||x.c.budget).sort((a,b)=>b.sp-a.sp);
  const up=cur?upcoming(st.m).concat(upcoming(addM(st.m,1))).slice(0,3):[];
  return nav(sp,st)+`<div class="md-grid">
   <div class="card"><div class="tiny mut">${cur?'Reste à dépenser ce mois-ci':'Reste en fin de mois'}</div><div class="md-big ${neg?'bad':''}">${MD.eur(s.reste)}</div>${MD.bar(used,used>1)}
    <div class="sm mut">${s.base?`${s.fromInc?'Revenus du mois':'Budget du mois'} : ${MD.eur(s.base)}`:'Aucun budget indiqué'} · dépensé ${MD.eur(s.out)}${s.up?` · à venir ${MD.eur(s.up)}`:''}${f.epargne?` · épargne visée ${MD.eur(f.epargne)}`:''}</div></div>
   <div class="card"><div class="tiny mut">Prochains prélèvements</div>${up.length?up.map(x=>`<div class="md-row"><span class="md-t">${esc(x.r.t||catName(x.r.cat,x.r.sens))} <span class="mut">${esc(fmt(x.d))}</span></span><span class="md-amt ${x.r.sens==='in'?'in':''}">${x.r.sens==='in'?'+':'−'} ${MD.eur(x.r.amt)}</span></div>`).join(''):`<p class="sm mut">${cur?'Rien de prévu. Ajoute ton loyer ou tes abonnements dans l’onglet Budget : ils s’ajouteront tout seuls chaque mois.':'Les prélèvements à venir s’affichent sur le mois en cours.'}</p>`}</div>
  </div>
  <div class="card" style="margin-bottom:16px"><h2 style="margin-top:0">Dépenses du mois</h2><div class="tiny mut">Dépenses cumulées (trait plein) et rythme régulier pour tenir le budget (tirets)</div>${chart(st.m,s)}</div>
  <div class="card"><h2 style="margin-top:0">Par catégorie</h2>${cats.length?cats.map(x=>{const over=x.c.budget&&x.sp>x.c.budget;return `<div class="md-cat"><b>${esc(x.c.name)}</b><span class="${over?'':'mut'}" style="${over?'color:var(--bad)':''}">${MD.eur(x.sp)}${x.c.budget?' / '+MD.eur(x.c.budget):''}</span>${x.c.budget?MD.bar(x.sp/x.c.budget,over):''}</div>`}).join(''):'<p class="sm mut">Aucune dépense ce mois-ci.</p>'}
   <div class="tiny mut" style="margin-top:8px">Fixe un montant par catégorie dans l’onglet Budget pour voir les barres.</div></div>`}

function vOps(sp,st){const s=month(st.m),by={};s.ops.slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0).forEach(o=>(by[o.date]=by[o.date]||[]).push(o));
  return nav(sp,st)+`<div class="card"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><button class="btn pri" data-a="finnew" data-v="out">+ Dépense</button><button class="btn" data-a="finnew" data-v="in">+ Revenu</button><span class="grow"></span><span class="sm mut">Dépensé ${MD.eur(s.out)} · reçu ${MD.eur(s.inn)}</span></div>
   ${Object.keys(by).length?Object.keys(by).map(d=>`<div class="md-day">${esc(fmtY(d))}</div>`+by[d].map(opRow).join('')).join(''):'<p class="mut" style="margin-top:14px">Aucune opération ce mois-ci.</p>'}</div>`}

function vBudget(sp,st){const f=F();
  return `<div class="md-grid">
  <div class="card"><h2 style="margin-top:0">Chaque mois</h2>
   <label class="md-f">Montant disponible par mois (€)<input data-fin="dispo" inputmode="decimal" autocomplete="off" value="${f.dispo?esc((f.dispo/100).toString().replace('.',',')):''}" placeholder="Ex. 600"></label>
   <div class="tiny mut" style="margin-top:4px">Si tes revenus notés ce mois-ci (bourse, job…) dépassent ce montant, ce sont eux qui comptent.</div>
   <label class="md-f">Épargne visée par mois (€, facultatif)<input data-fin="epargne" inputmode="decimal" autocomplete="off" value="${f.epargne?esc((f.epargne/100).toString().replace('.',',')):''}" placeholder="Ex. 50"></label>
   <div class="row" style="margin-top:12px"><button class="btn sm" data-a="fingoal">Relier à un objectif</button></div></div>
  <div class="card"><h2 style="margin-top:0">Opérations qui reviennent</h2><p class="sm mut" style="margin-top:0">Loyer, téléphone, abonnements, bourse : elles s’ajoutent toutes seules le jour prévu.</p>
   ${f.rec.length?f.rec.slice().sort((a,b)=>(+a.day)-(+b.day)).map(r=>`<div class="md-row"><button class="md-hit" data-a="finrec" data-id="${esc(r.id)}"><span class="md-t"><b>${esc(r.t||catName(r.cat,r.sens))}</b> <span class="mut">le ${+r.day} du mois</span></span><span class="md-amt ${r.sens==='in'?'in':''}">${r.sens==='in'?'+':'−'} ${MD.eur(r.amt)}</span></button></div>`).join(''):''}
   <div class="row" style="margin-top:10px"><button class="btn" data-a="finnew" data-v="out" data-rec="1">+ Opération mensuelle</button></div></div></div>
  <div class="card"><h2 style="margin-top:0">Budget par catégorie</h2><p class="sm mut" style="margin-top:0">Laisse vide si tu ne veux pas de limite.</p>
   ${f.cats.map(c=>`<div class="row" style="gap:10px;align-items:center;margin-top:8px"><span class="grow">${esc(c.name)}</span><input data-fin="cat" data-id="${esc(c.id)}" inputmode="decimal" autocomplete="off" aria-label="Budget ${esc(c.name)} en euros" value="${c.budget?esc((c.budget/100).toString().replace('.',',')):''}" placeholder="—" style="width:110px;padding:8px;text-align:right"> €</div>`).join('')}
   <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap"><input id="fin_newcat" maxlength="24" placeholder="Nouvelle catégorie" style="padding:8px;flex:1;min-width:160px"><button class="btn" data-a="finaddcat">Ajouter</button></div></div>`}

/* ---------- saisie : feuille qui monte du bas sur téléphone ---------- */
function form(o,mode){const isRec=mode==='rec',ed=!!o.id,sens=o.sens||'out';
  const title=isRec?(ed?'Opération mensuelle':'Nouvelle opération mensuelle'):(ed?'Modifier l’opération':(sens==='in'?'Nouveau revenu':'Nouvelle dépense'));
  return `<div class="md-dlg"><h2 style="margin-top:0">${title}</h2>
   ${MD.chips('fo_sens',[['out','Dépense'],['in','Revenu']],sens)}
   <label class="md-f">Montant (€)<input id="fo_amt" class="md-amtin" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${o.amt?esc((o.amt/100).toFixed(2).replace('.',',')):''}"></label>
   <fieldset><legend>Catégorie</legend><div id="fo_cats">${catChips(sens,o.cat)}</div></fieldset>
   ${isRec?`<label class="md-f">Jour du mois<input id="fo_day" type="number" inputmode="numeric" min="1" max="31" value="${esc(o.day||+TODAY().slice(8))}" style="width:110px"></label>
     <label class="md-f">Nom<input id="fo_note" maxlength="40" placeholder="Ex. Loyer, Forfait téléphone" value="${esc(o.t||'')}"></label>`
   :`<label class="md-f">Date<input id="fo_date" type="date" value="${esc(o.date||TODAY())}"></label>
     <label class="md-f">Note (facultatif)<input id="fo_note" maxlength="60" placeholder="Ex. courses de la semaine" value="${esc(o.note||'')}"></label>
     ${ed?'':`<label style="display:flex;align-items:center;gap:10px;margin-top:14px;cursor:pointer"><input type="checkbox" id="fo_rec" style="flex:none;width:20px;height:20px"><span>Tous les mois à cette date (loyer, abonnement…)</span></label>`}`}
   <div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap"><button class="btn pri" data-a="finsave" data-id="${esc(o.id||'')}" data-mode="${isRec?'rec':'op'}">Enregistrer</button>
   ${ed?`<button class="btn bad" data-a="findel" data-id="${esc(o.id)}" data-mode="${isRec?'rec':'op'}" style="margin-left:auto">Supprimer</button>`:''}</div>
   ${ed&&!isRec&&o.recId?'<p class="tiny mut">Ajoutée par une opération mensuelle : la modifier ici ne change que ce mois-ci.</p>':''}${isRec&&ed?'<p class="tiny mut">Les changements valent pour les prochains mois. Supprimer arrête les prochains ajouts et garde les opérations déjà passées.</p>':''}</div>`}
function catChips(sens,cur){const l=sens==='in'?IN:F().cats.map(c=>[c.id,c.name]);return MD.chips('fo_cat',l,cur&&l.some(x=>x[0]===cur)?cur:l[0][0])}
document.addEventListener('change',e=>{const el=e.target;
  if(el.name==='fo_sens'){const box=MD.q('#fo_cats');if(box)box.innerHTML=catChips(el.value)}
  else if(el.dataset&&el.dataset.fin){const k=el.dataset.fin,v=el.value.trim(),c=v===''?0:MD.parseEur(v);
    if(c==null){toast('Montant non reconnu : écris par exemple 12,50');return}
    mut(()=>{const f=F();if(k==='cat'){const x=f.cats.find(x=>x.id===el.dataset.id);if(x)x.budget=c}else f[k]=c},'Budget modifié')}});

ACT.finnew=function(el){MD.sheet(form({sens:el.dataset.v||'out'},el.dataset.rec?'rec':'op'));setTimeout(()=>{const i=MD.q('#fo_amt');if(i)i.focus()},50)};
ACT.finedit=function(el){const o=F().ops.find(x=>x.id===el.dataset.id);if(o)MD.sheet(form(o,'op'))};
ACT.finrec=function(el){const r=F().rec.find(x=>x.id===el.dataset.id);if(r)MD.sheet(form(r,'rec'))};
ACT.finsave=function(el){const amt=MD.parseEur(MD.q('#fo_amt').value);if(!amt){toast('Indique un montant, par exemple 12,50');MD.q('#fo_amt').focus();return}
  const sens=(MD.q('[name=fo_sens]:checked')||{}).value||'out',cat=(MD.q('[name=fo_cat]:checked')||{}).value||'div',note=(MD.q('#fo_note').value||'').trim(),id=el.dataset.id;
  if(el.dataset.mode==='rec'){const day=Math.min(31,Math.max(1,parseInt(MD.q('#fo_day').value,10)||1));MD.close();
    mut(()=>{const f=F();let r=f.rec.find(x=>x.id===id);if(!r){r={id:uid(),from:mOf(TODAY())};f.rec.push(r)}Object.assign(r,{t:note,day,amt,sens,cat})},id?'Opération mensuelle modifiée':'Opération mensuelle ajoutée');
    syncRec();render();toast(id?'Enregistré':'Ajoutée : elle reviendra chaque mois');return}
  const date=MD.q('#fo_date').value||TODAY(),rec=!id&&MD.q('#fo_rec')&&MD.q('#fo_rec').checked;MD.close();
  mut(()=>{const f=F();
    if(rec){const r={id:uid(),from:mOf(date),t:note,day:+date.slice(8),amt,sens,cat};f.rec.push(r);
      f.ops.push({id:uid(),date,amt,sens,cat,note,recId:r.id});f.recDone[r.id+'|'+mOf(date)]=1}
    else{let o=f.ops.find(x=>x.id===id);if(!o){o={id:uid()};f.ops.push(o)}Object.assign(o,{date,amt,sens,cat,note})}},
    id?'Opération modifiée':(sens==='in'?'Revenu ajouté':'Dépense ajoutée'));
  if(rec)syncRec();toast(id?'Enregistré':(sens==='in'?'Revenu ajouté':'Dépense ajoutée'))};
ACT.findel=function(el){const id=el.dataset.id,rec=el.dataset.mode==='rec';MD.close();
  mut(()=>{const f=F();if(rec)f.rec=f.rec.filter(x=>x.id!==id);else f.ops=f.ops.filter(x=>x.id!==id)},rec?'Opération mensuelle supprimée':'Opération supprimée');toast('Supprimé','undo')};
ACT.finm=function(el){const st=tab['sp'+el.dataset.k];if(!st)return;const v=+el.dataset.v;st.m=v?addM(st.m||mOf(TODAY()),v):mOf(TODAY());render()};
ACT.findispo0=function(){const c=MD.parseEur(document.getElementById('fin_dispo0').value);if(!c){toast('Indique un montant, par exemple 600');return}mut(()=>{F().dispo=c},'Budget du mois');toast('Budget enregistré')};
ACT.finaddcat=function(){const i=document.getElementById('fin_newcat'),n=(i.value||'').trim();if(!n)return;const f=F();if(f.cats.some(c=>c.name.toLowerCase()===n.toLowerCase())){toast('Cette catégorie existe déjà');return}
  mut(()=>{F().cats.splice(Math.max(0,F().cats.length-1),0,{id:'c'+uid().slice(0,6),name:n,budget:0})},'Catégorie ajoutée')};
ACT.fingoal=function(){const f=F(),sp=modelSpace('finance');const name=f.epargne?'Épargner '+MD.eur(f.epargne)+' par mois':'Épargner chaque mois';
  if(S.goals.some(g=>g.fin)){view='goals';modal=null;render();return}
  mut(()=>{S.goals.push({id:'g'+uid(),name,desc:'Objectif de l’espace '+(sp?sp.name:'Finances'),docs:[],resources:'',admin:'',notes:'',prio:2,fin:1})},'Objectif d’épargne créé');toast('Objectif créé dans Objectifs')};

/* ---------- modèle ---------- */
window.MODELES.finance={name:'Finances',desc:'Budget du mois, dépenses et revenus',sections:['tasks','res','goals'],
  tabs:[['mois','Ce mois'],['ops','Opérations'],['bud','Budget']],
  init(s){fill(S)},
  initT(T,s,A){const f=fill(T);const c=MD.parseEur((A&&A['6.1a'])||'');if(c)f.dispo=c;
    const ep=MD.parseEur((A&&A['6.1e'])||'');if(ep)f.epargne=ep;
    const rv=MD.parseEur((A&&A['6.1a0'])||'');if(rv&&!f.rec.some(r=>r.sens==='in'))f.rec.push({id:uid(),t:'Revenus du mois',day:1,amt:rv,sens:'in',cat:'rin',from:mOf(TODAY())})},
  head:()=>`<button class="btn pri" data-a="finnew" data-v="out">+ Dépense</button>`,
  view(sp,st){syncRec();st.m=st.m||mOf(TODAY());return st.t==='ops'?vOps(sp,st):st.t==='bud'?vBudget(sp,st):vMois(sp,st)},
  dash(sp){syncRec();const s=month(mOf(TODAY())),f=F();if(!s.base&&!s.ops.length)return '';const used=s.base?(s.out+s.up)/s.base:0;
    return `<div class="md-dash"><h2>${esc(sp.name)}</h2><div class="md-big ${s.reste<0?'bad':''}" style="font-size:26px">${MD.eur(s.reste)}</div><div class="sm mut">reste à dépenser ce mois-ci</div>${MD.bar(used,used>1)}<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm pri" data-a="finnew" data-v="out">+ Dépense</button><button class="btn sm" data-a="go" data-v="${esc(sp.id)}">Ouvrir</button></div></div>`}};
})();
