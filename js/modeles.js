/* ---------- Modèles d'espace (Finances, Sport) : socle commun ----------
   Un espace personnalisé peut porter un modèle (s.model = 'finance' ou 'sport').
   Le modèle ajoute ses propres onglets avant Tâches et Ressources, une carte sur le tableau de bord
   et ses données (S.fin, S.sport), sauvegardées avec le reste de l'état (export, Drive). */
(function(){
'use strict';
const MAXSP=5;
const M=window.MODELES=window.MODELES||{};
const sps=()=>((typeof S!=='undefined'&&S&&S.set&&S.set.spaces)||[]);
window.modelSpace=kind=>sps().find(s=>s.model===kind);

/* ---------- petits outils partagés ---------- */
const MD=window.MD={
  eur(c,o){c=Math.round(c||0);const f=(o&&o.round)||c%100===0?0:2;
    return (c/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR',minimumFractionDigits:f,maximumFractionDigits:f})},
  parseEur(v){v=String(v==null?'':v).replace(/[\s €]/g,'').replace(',','.');if(!/^\d*\.?\d{0,2}$/.test(v)||v===''||v==='.')return null;const n=Math.round(parseFloat(v)*100);return isFinite(n)?n:null},
  kpi:(l,v,s)=>`<div class="md-kpi"><div class="tiny mut">${l}</div><b>${v}</b>${s?`<div class="tiny mut">${s}</div>`:''}</div>`,
  bar:(r,bad)=>`<div class="md-bar${bad?' bad':''}"><i style="width:${Math.max(0,Math.min(100,Math.round((r||0)*100)))}%"></i></div>`,
  q:s=>document.querySelector('dialog[open] '+s),
  qa:s=>[...document.querySelectorAll('dialog[open] '+s)],
  close:()=>document.querySelectorAll('dialog[open]').forEach(x=>{try{x.close()}catch(e){}}),
  sheet(html){const d=dlg(html);d.classList.add('md-sheet');return d},
  chips(name,list,cur){return `<div class="md-chips" role="radiogroup">${list.map(([v,l])=>`<label><input type="radio" name="${name}" value="${esc(v)}" ${v===cur?'checked':''}><span>${esc(l)}</span></label>`).join('')}</div>`}
};

const css=`
.md-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-bottom:16px}.md-grid>.card{margin:0!important}
.md-big{font-size:34px;font-weight:600;letter-spacing:-.01em;line-height:1.1;font-variant-numeric:tabular-nums}.md-big.bad{color:var(--bad)}
.md-bar{height:8px;border-radius:99px;background:color-mix(in srgb,var(--fg) 10%,transparent);overflow:hidden;margin:8px 0}.md-bar i{display:block;height:100%;border-radius:99px;background:var(--ac)}.md-bar.bad i{background:var(--bad)}
.md-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:12px 0}
.md-kpi{border:1px solid var(--line);border-radius:10px;padding:8px 12px}.md-kpi b{font-size:18px;font-variant-numeric:tabular-nums}
.md-row{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.md-row:first-child{border-top:0}
.md-row .md-amt{margin-left:auto;font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}.md-amt.in{color:var(--good)}
.md-row button.md-hit{all:unset;display:flex;align-items:center;gap:10px;flex:1;min-width:0;min-height:36px;cursor:pointer}.md-row button.md-hit:focus-visible{outline:2px solid var(--fg);outline-offset:2px;border-radius:6px}
.md-row .md-t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.md-day{font-size:13px;color:var(--fg2);margin:14px 0 2px;font-weight:600}
.md-cat{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:baseline;margin:10px 0}.md-cat .md-bar{grid-column:1/-1;margin:2px 0 0}.md-cat span{font-variant-numeric:tabular-nums;white-space:nowrap}
.md-chips{display:flex;flex-wrap:wrap;gap:6px}.md-chips label{cursor:pointer;position:relative}.md-chips input{position:absolute;opacity:0;pointer-events:none}
.md-chips span{display:inline-flex;align-items:center;min-height:36px;padding:0 13px;border-radius:99px;border:1px solid var(--line);background:var(--bg2)}
.md-chips input:checked+span{background:color-mix(in srgb,var(--ac) 28%,var(--bg2));border-color:var(--ac);font-weight:500}.md-chips input:focus-visible+span{outline:2px solid var(--fg);outline-offset:2px}
.md-f{display:flex;flex-direction:column;gap:4px;margin-top:12px}.md-f input,.md-f select{padding:9px;font-size:16px}
.md-dlg fieldset{border:0;padding:0;margin:12px 0 0}.md-dlg legend{font-weight:600;margin-bottom:6px}
.md-dlg .md-amtin{font-size:28px!important;font-weight:600;padding:8px 10px!important;width:100%;box-sizing:border-box}
.md-nav{display:flex;align-items:center;gap:8px;margin-bottom:12px}.md-nav b{min-width:150px;text-align:center}
.md-dashrow .md-grid{margin:0}.md-dash h2{margin:0 0 6px;font-size:17px}
.md-chart{width:100%;height:auto;display:block;color:var(--fg)}
@media (max-width:640px){dialog.md-sheet{margin:auto 0 0;width:100vw!important;max-width:100vw;max-height:92vh!important;border-radius:18px 18px 0 0;padding-bottom:max(18px,env(safe-area-inset-bottom))!important}.md-big{font-size:30px}}
`;
{const st=document.createElement('style');st.textContent=css;document.head.append(st)}

/* ---------- création d'un espace à partir d'un modèle ---------- */
window.addModelSpace=function(kind,o){const def=M[kind];if(!def)return null;o=o||{};
  let s=modelSpace(kind);if(s){s.on=true;return s}
  const nm=o.name||def.name;
  s=sps().find(x=>!x.model&&x.name.toLowerCase()===nm.toLowerCase());
  if(!s){if(sps().length>=MAXSP)return null;
    s={id:'sp'+uid().slice(0,6),on:true,name:nm,color:'#4f9dff',desc:def.desc,sections:def.sections.slice(),freq:'weekly',days:[],time:'',remind:false};
    S.set.spaces=S.set.spaces||[];S.set.spaces.push(s)}
  s.model=kind;s.on=true;
  const z=S.set.zones||['Études','Perso','Pro'];if(!z.includes(s.name))S.set.zones=z.concat([s.name]);
  if(def.init)def.init(s,o);
  return s};
ACT.addmodel=function(el){const kind=el.dataset.k,def=M[kind];if(!def)return;
  const ex=modelSpace(kind);
  if(!ex&&sps().length>=MAXSP&&!sps().some(x=>!x.model&&x.name.toLowerCase()===def.name.toLowerCase())){toast('Limite atteinte : '+MAXSP+' espaces personnalisés au maximum');return}
  let s=null;MD.close();
  mut(()=>{s=addModelSpace(kind)},'Espace ajouté : '+def.name);
  if(!s)return;try{syncSpaces()}catch(e){}view=s.id;modal=null;render();toast('Espace « '+s.name+' » prêt')};

/* ---------- page de l'espace : onglets du modèle, puis Tâches et Ressources ---------- */
const v0=window.vSpace;
window.vSpace=function(kind){const sp=window.spaceOf&&spaceOf(kind),def=sp&&sp.model&&M[sp.model];
  if(!def)return v0.apply(this,arguments);
  const st=tab['sp'+kind]||(tab['sp'+kind]={t:def.tabs[0][0]});
  const tabs=def.tabs.concat([['t','Tâches'],['r','Ressources']]);
  if(!tabs.some(x=>x[0]===st.t))st.t=def.tabs[0][0];
  const tb=`<div class="tabs">${tabs.map(x=>`<button class="tab ${st.t===x[0]?'on':''}" data-a="sptab" data-k="${esc(kind)}" data-v="${x[0]}" aria-pressed="${st.t===x[0]}">${x[1]}</button>`).join('')}</div>`;
  if(st.t==='t'||st.t==='r')return v0.apply(this,arguments).replace(/<div class="tabs">[\s\S]*?<\/div>/,tb);
  const head=`<div class="top"><div><h1>${esc(sp.name)}</h1><div class="sub">${esc(sp.desc||def.desc)}</div></div><div class="row" style="gap:8px;flex-wrap:wrap">${def.head?def.head(sp,st):''}<button class="btn" data-a="spedit" data-id="${esc(sp.id)}">Modifier l’espace</button></div></div>`;
  let body='';try{body=def.view(sp,st)}catch(e){console.error(e);body='<div class="card">Cette page n’a pas pu s’afficher : '+esc(e.message||e)+'</div>'}
  return head+tb+body};

/* ---------- Paramètres, Mes espaces : boutons « Ajouter Finances » et « Ajouter Sport » ---------- */
const sv=VIEWS.set;VIEWS.set=function(){let h=sv.apply(this,arguments);
  const add=Object.keys(M).filter(k=>!modelSpace(k)).map(k=>`<button class="btn" data-a="addmodel" data-k="${k}">+ ${esc(M[k].name)}</button>`).join('');
  if(!add)return h;
  return h.replace(/(data-a="newspace"[^>]*>[^<]*<\/button>)/,'$1'+add.replace(/<button/g,'<button style="margin-left:8px"'))};

/* ---------- tableau de bord : une petite carte par espace actif ---------- */
const dv=VIEWS.dash;VIEWS.dash=function(){const h=dv.apply(this,arguments);
  const cards=Object.keys(M).map(k=>{const s=modelSpace(k);if(!s||s.on===false||!M[k].dash)return'';try{return M[k].dash(s)}catch(e){console.error(e);return''}}).filter(Boolean);
  if(!cards.length||h.indexOf('class="dsuite"')<0)return h;
  const t=document.createElement('template');t.innerHTML=h;const box=t.content.querySelector('.dsuite');if(!box)return h;
  const w=document.createElement('template');w.innerHTML=`<div class="card md-dashrow"><div class="md-grid">${cards.join('')}</div></div>`;
  const ref=box.children[2]||null;box.insertBefore(w.content.firstElementChild,ref);
  return t.innerHTML};

/* ---------- « Ajouter un espace » : les modèles sont proposés en haut du formulaire ---------- */
const ns=ACT.newspace;ACT.newspace=function(){const r=ns.apply(this,arguments);
  const add=Object.keys(M).filter(k=>!modelSpace(k));const p=document.querySelector('dialog[open] .spw > p');
  if(add.length&&p)p.insertAdjacentHTML('afterend',`<div class="card flat" style="padding:12px;margin:8px 0 4px"><b>Espaces prêts à l’emploi</b><div class="sm mut" style="margin:2px 0 8px">${add.map(k=>esc(M[k].name)+' : '+esc(M[k].desc.toLowerCase())).join('. ')}.</div><div class="row" style="gap:8px;flex-wrap:wrap">${add.map(k=>`<button class="btn" data-a="addmodel" data-k="${k}">+ ${esc(M[k].name)}</button>`).join('')}</div></div><div class="sm mut" style="margin-top:10px">Ou crée ton propre espace :</div>`);
  return r};

/* ---------- questionnaire : « Budget » ou « Sport » coché crée l'espace ---------- */
const P0=window.PERSONALIZE;
if(P0)window.PERSONALIZE=function(st,profile){const out=P0.apply(this,arguments);
  try{const A=(profile&&profile.A)||{},dom=(A['6.1']||[]).concat(A['1.4']||[]);
    if(dom.includes('Budget')&&M.finance)window.__seedModel(out,'finance',A);
    if(dom.includes('Sport')&&M.sport)window.__seedModel(out,'sport',A)}catch(e){console.error(e)}
  return out};
/* ajoute un espace de modèle à un état qui n'est pas encore S (questionnaire) */
window.__seedModel=function(T,kind,o){const def=M[kind];T.set.spaces=T.set.spaces||[];
  if(T.set.spaces.some(x=>x.model===kind))return null;
  if(T.set.spaces.length>=MAXSP)return null;
  const s={id:'sp'+uid().slice(0,6),on:true,model:kind,name:def.name,color:'#4f9dff',desc:def.desc,sections:def.sections.slice(),freq:'weekly',days:[],time:'',remind:false};
  T.set.spaces.push(s);const z=T.set.zones||['Études'];if(!z.includes(s.name))T.set.zones=z.concat([s.name]);
  if(def.initT)def.initT(T,s,o||{});return s};
})();
