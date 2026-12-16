/* Vacances : zone (A, B, C, Corse), type d'études, périodes proposées puis vérifiées et modifiables.
   Le même éditeur sert dans le questionnaire et dans Paramètres. Les vacances validées :
   - s'affichent dans le calendrier, le planning et le tableau de bord ;
   - ne reçoivent ni nouveaux chapitres ni cours fixes (et, en mode « repos », ni exercices ni fiches du soir).
   Rien n'est envoyé nulle part : les dates sont écrites ici, et la personne les corrige si besoin. */
(function(){
'use strict';

/* ---------- dates officielles (métropole), recopiées le 16 décembre 2026 ----------
   2026-2027 : education.gouv.fr, « Calendrier scolaire ».
   2027-2028 : arrêté publié au Journal officiel du 23 juillet 2026 (repris par la Banque des territoires).
   Une période va du premier jour sans cours (samedi après la fin des cours) à la veille de la reprise. */
const SRC_DATE='16 décembre 2026';
const SCOL={
 '2026-2027':{
  all:{tous:['2026-10-17','2026-11-01'],noel:['2026-12-19','2027-01-03'],asc:['2027-05-06','2027-05-09'],ete:['2027-07-03','2027-09-01']},
  A:{hiver:['2027-02-13','2027-02-28'],print:['2027-04-10','2027-04-25']},
  B:{hiver:['2027-02-20','2027-03-07'],print:['2027-04-17','2027-05-02']},
  C:{hiver:['2027-02-06','2027-02-21'],print:['2027-04-03','2027-04-18']}},
 '2027-2028':{
  /* fin de l'été 2028 : rentrée 2028 pas encore fixée, 31 août par défaut */
  all:{tous:['2027-10-23','2027-11-07'],noel:['2027-12-18','2028-01-02'],asc:['2028-05-25','2028-05-28'],ete:['2028-07-05','2028-08-31',1]},
  A:{hiver:['2028-02-19','2028-03-05'],print:['2028-04-22','2028-05-08']},
  B:{hiver:['2028-02-05','2028-02-20'],print:['2028-04-08','2028-04-23']},
  C:{hiver:['2028-02-12','2028-02-27'],print:['2028-04-15','2028-05-01']}}};
const NAMES={tous:'Vacances de la Toussaint',noel:'Vacances de Noël',hiver:'Vacances d’hiver',print:'Vacances de printemps',asc:'Pont de l’Ascension',ete:'Vacances d’été'};
const ORDER=['tous','noel','hiver','print','asc','ete'];
const ZONES=[['A','Zone A'],['B','Zone B'],['C','Zone C'],['Corse','Corse'],['autre','Hors de France ou je ne sais pas']];
const ZHINT={A:'Académies de Besançon, Bordeaux, Clermont-Ferrand, Dijon, Grenoble, Limoges, Lyon et Poitiers.',
 B:'Académies d’Aix-Marseille, Amiens, Lille, Nancy-Metz, Nantes, Nice, Normandie, Orléans-Tours, Reims, Rennes et Strasbourg.',
 C:'Académies de Créteil, Montpellier, Paris, Toulouse et Versailles.',
 Corse:'La Corse a son propre calendrier, souvent proche de la zone A : on part des dates de la zone A, vérifie-les.',
 autre:'Aucune date n’est proposée : ajoute tes périodes de vacances toi-même.'};
const NIV=[['scol','Au collège ou au lycée'],['prepa','En classe prépa'],['univ','À l’université'],['ecole','En école (ingénieur, commerce…)'],['autre','Autre']];
/* université, école, autre : durée choisie par période, calée sur les semaines de ta zone */
const WK_DEF={tous:1,noel:2,hiver:1,print:1};
const WK_ROWS=[['tous','Toussaint'],['noel','Noël'],['hiver','Hiver'],['print','Printemps']];
const SIT2NIV={'Collège ou lycée':'scol','Classe prépa':'prepa','Université':'univ','École (ingénieur, commerce, autre)':'ecole'};

/* ---------- dates ---------- */
const pad=n=>String(n).padStart(2,'0');
const isoD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c,12)};
const add=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return isoD(d)};
const today=()=>isoD(new Date());
const okDate=s=>/^\d{4}-\d\d-\d\d$/.test(s||'');
const nDays=(a,b)=>Math.round((parse(b)-parse(a))/864e5)+1;
const fmtD=(s,y)=>{try{return parse(s).toLocaleDateString('fr-FR',Object.assign({weekday:'short',day:'numeric',month:'short'},y?{year:'numeric'}:{}))}catch(e){return s}};
const fmtLong=s=>{try{return parse(s).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}catch(e){return s}};
const uid=()=>Math.random().toString(36).slice(2,9);
const clone=o=>JSON.parse(JSON.stringify(o));

/* ---------- propositions ---------- */
function propose(v){
  const z=v.zone,t=today(),out=[];
  if(!z||z==='autre'||!v.niv)return out;
  const zk=z==='Corse'?'A':z,school=v.niv==='scol'||v.niv==='prepa';
  for(const yr of Object.keys(SCOL)){const Y=SCOL[yr];
    for(const k of ORDER){const r=Y.all[k]||(Y[zk]||{})[k];if(!r)continue;
      let from=r[0],to=r[1],src=r[2]?'estime':'officiel';
      if(!school){
        if(k==='asc'){/* l'Ascension est fériée pour tout le monde ; le pont, lui, dépend de l'établissement */src='estime'}
        else if(k==='ete'){const m=/^\d\d-\d\d$/.test(v.ete||'')?v.ete:'07-01';from=yr.slice(5)+'-'+m;to=yr.slice(5)+'-08-31';src='estime'}
        else{const n=v.wk&&v.wk[k]!=null?+v.wk[k]:WK_DEF[k];if(!n)continue;
          const full=nDays(r[0],r[1]);
          if(7*n+2<full){/* une semaine = du samedi au dimanche suivant ; Toussaint : la semaine du 1er novembre */
            if(k==='tous'){from=add(to,-(7*n+1))}else{to=add(from,7*n+1)}}
          src='estime'}}
      if(to<t)continue;
      out.push({id:uid(),k,label:NAMES[k],from,to,src,yr})}}
  return out}
const sig=v=>[v.zone,v.niv,JSON.stringify(v.wk||{}),v.ete||''].join('|');
function fresh(v){v.periods=propose(v);v.gen=sig(v);v.ok=false;v.edit=false;return v}

/* ---------- état ---------- */
function blank(){return{zone:'',niv:'',wk:Object.assign({},WK_DEF),ete:'07-01',periods:[],ok:false,mode:'off',gen:''}}
/* depuis les réponses du questionnaire (y compris les anciennes : zone 1.6 et liste 4.7) */
function fromAnswers(A){A=A||{};let v=A['4.7v']&&typeof A['4.7v']==='object'?A['4.7v']:null;
  if(!v){v=blank();const z=A['1.6'];if(['A','B','C','Corse'].includes(z))v.zone=z;else if(z==='Outre-mer'||(A['1.5']&&A['1.5']!=='France'))v.zone='autre';
    v.niv=SIT2NIV[A['1.3']]||(A['1.3']?'autre':'');
    const L=(Array.isArray(A['4.7'])?A['4.7']:[]).filter(b=>b&&okDate(b.from)&&okDate(b.to));
    if(L.length){v.periods=L.map(b=>({id:uid(),k:'',label:b.label||'Vacances',from:b.from<=b.to?b.from:b.to,to:b.from<=b.to?b.to:b.from,src:'perso'}));v.ok=true;v.gen=sig(v)}
    else if(v.zone&&v.niv)fresh(v)}
  else if(v.zone&&v.zone!=='autre'&&v.niv&&v.gen!==sig(v))fresh(v);
  return v}
const clean=v=>({zone:v.zone||'',niv:v.niv||'',wk:Object.assign({},WK_DEF,v.wk||{}),ete:v.ete||'07-01',mode:v.mode==='light'?'light':'off',ok:!!v.ok,gen:v.gen||'',
  periods:(v.periods||[]).filter(p=>okDate(p.from)&&okDate(p.to)).map(p=>({id:p.id||uid(),k:p.k||'',label:(p.label||'Vacances').slice(0,60),from:p.from<=p.to?p.from:p.to,to:p.from<=p.to?p.to:p.from,src:p.src||'perso'})).sort((a,b)=>a.from<b.from?-1:1)});

/* ---------- styles (questionnaire et appli) ---------- */
const st=document.createElement('style');st.textContent=`
.vacx{--va:var(--ac,#2f7cf6);--vo:var(--onac,#fff)}#ob .vacx{--va:var(--ink);--vo:var(--onink)}
.vacx .vh{font-weight:600;margin:18px 0 6px;font-size:15px}.vacx .vh:first-child{margin-top:0}
.vacx .vn{font-size:13px;color:var(--fg2);margin:4px 0 8px;line-height:1.45}
.vacx .vcs{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}
.vacx .vc{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid color-mix(in srgb,var(--fg) 14%,transparent);background:color-mix(in srgb,var(--fg) 5%,transparent);color:var(--fg);font:inherit;font-size:15px;cursor:pointer;transition:background .16s,transform .16s cubic-bezier(.2,.8,.2,1);touch-action:manipulation}
.vacx .vc:active{transform:scale(.96)}.vacx .vc[aria-pressed=true]{background:var(--va);color:var(--vo);border-color:transparent}
.vacx .vc.sm{min-height:34px;padding:0 12px;font-size:14px}
.vacx .vwk{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:6px 0}.vacx .vwk b{min-width:84px;font-weight:500}
.vacx .vl{border:1px solid color-mix(in srgb,var(--fg) 10%,transparent);border-radius:16px;overflow:hidden;margin:8px 0}
.vacx .vy{font-size:12px;color:var(--fg2);padding:8px 14px 4px;background:color-mix(in srgb,var(--fg) 4%,transparent);letter-spacing:.01em}
.vacx .vr{display:flex;gap:10px;align-items:center;padding:10px 14px;border-top:1px solid color-mix(in srgb,var(--fg) 8%,transparent);flex-wrap:wrap}
.vacx .vr:first-child,.vacx .vy+.vr{border-top:0}
.vacx .vr .vt{flex:1;min-width:180px}.vacx .vr .vt b{font-weight:600;display:block}.vacx .vr .vt span{font-size:14px;color:var(--fg2)}
.vacx .vbd{font-size:11px;padding:2px 8px;border-radius:99px;background:color-mix(in srgb,var(--fg) 8%,transparent);color:var(--fg2);white-space:nowrap}
.vacx .ve{display:grid;grid-template-columns:1fr auto auto auto;gap:8px;align-items:end;padding:10px 14px;border-top:1px solid color-mix(in srgb,var(--fg) 8%,transparent)}
.vacx .ve:first-child{border-top:0}
.vacx .ve>*{min-width:0}.vacx .ve label{display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--fg2)}
.vacx .ve input{font:inherit;font-size:16px;min-height:40px;padding:6px 10px;border-radius:10px;border:1px solid color-mix(in srgb,var(--fg) 16%,transparent);background:color-mix(in srgb,var(--fg) 4%,transparent);color:var(--fg);min-width:0;width:100%;box-sizing:border-box}
.vacx .ve .vx{min-height:40px;min-width:44px}
.vacx .ve.bad input[type=date]{border-color:var(--bad,#e5484d)}
.vacx .verr{grid-column:1/-1;font-size:13px;color:var(--bad,#e5484d)}
.vacx .vact{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.vacx .vbtn{min-height:42px;padding:0 16px;border-radius:12px;border:1px solid color-mix(in srgb,var(--fg) 14%,transparent);background:color-mix(in srgb,var(--fg) 6%,transparent);color:var(--fg);font:inherit;font-size:15px;cursor:pointer;touch-action:manipulation}
.vacx .vbtn.pri{background:var(--va);color:var(--vo);border-color:transparent;font-weight:600}
.vacx .vbtn.ghost{background:transparent}
.vacx .vok{display:flex;gap:8px;align-items:center;font-size:15px;margin-top:10px}
.vacx .vok i{width:22px;height:22px;border-radius:50%;background:var(--good,#30a46c);display:grid;place-items:center;color:#fff;font-style:normal;font-size:13px;flex:none}
.vacx input[type=date]{-webkit-appearance:none;appearance:none}
@media(max-width:430px){.vacx .vwk{gap:6px 8px}.vacx .vwk b{flex-basis:100%}}
@media(max-width:560px){.vacx .ve{grid-template-columns:1fr 1fr}.vacx .ve .vlab{grid-column:1/-1}.vacx .ve .vx{grid-column:1/-1;justify-self:start}}
/* calendrier */
.vacday{background-image:repeating-linear-gradient(135deg,color-mix(in srgb,#30a46c 13%,transparent) 0 6px,transparent 6px 12px)!important}
.vacchip{display:block;font-size:11px;line-height:1.3;padding:2px 6px;margin:1px 0 3px;border-radius:6px;background:color-mix(in srgb,#30a46c 24%,var(--bg2,transparent));color:var(--fg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
i.vacday{outline:1px solid color-mix(in srgb,#30a46c 60%,transparent);outline-offset:-1px}
.vacban{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:14px;margin:0 0 12px;background:color-mix(in srgb,#30a46c 16%,var(--bg2,transparent));border:1px solid color-mix(in srgb,#30a46c 35%,transparent);font-size:15px}
.vacban b{font-weight:600}
`;document.head.appendChild(st);

/* ---------- éditeur (DOM) ----------
   v : l'état ; commit(v, redraw) : appelé à chaque changement validé.
   draft : édition en cours (dates tapées, pas encore validées). */
const h=(tag,attrs,...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs||{})){if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v===true)e.setAttribute(k,'');else if(v!==false&&v!=null)e.setAttribute(k,v)}
  for(const c of kids.flat())if(c!=null&&c!==false)e.append(c.nodeType?c:document.createTextNode(c));return e};
const chip=(label,on,fn,sm)=>h('button',{type:'button',class:'vc'+(sm?' sm':''),'aria-pressed':String(!!on),onclick:fn},label);
const badge=p=>p.src==='officiel'?'officiel, à vérifier':p.src==='estime'?'estimé, à vérifier':'';
function range(p){const y=p.from.slice(0,4)!==p.to.slice(0,4);const n=nDays(p.from,p.to);
  return p.from===p.to?fmtD(p.from,1)+' · 1 jour':'du '+fmtD(p.from,y)+' au '+fmtD(p.to,1)+' · '+n+' jours'}
function editor(v,commit){
  const root=h('div',{class:'vacx'});
  const draw=()=>{root.replaceChildren(...body())};
  const set=(fn)=>{fn(v);commit(v,draw);draw()};
  const regen=()=>{if(v.zone&&v.niv&&(v.gen!==sig(v)))fresh(v)};
  function body(){const o=[];
    o.push(h('div',{class:'vh'},'Dans quelle zone de vacances es-tu ?'));
    o.push(h('div',{class:'vcs'},ZONES.map(([k,l])=>chip(l,v.zone===k,()=>set(x=>{x.zone=k;if(k==='autre'){x.periods=x.periods.filter(p=>p.src==='perso');x.gen=sig(x);x.ok=x.periods.length>0}else regen()})))));
    if(v.zone)o.push(h('p',{class:'vn'},ZHINT[v.zone]));
    if(!v.zone)return o;
    if(v.zone!=='autre'){
      o.push(h('div',{class:'vh'},'Où étudies-tu ?'));
      o.push(h('p',{class:'vn'},'Les vacances de l’université ne suivent pas toujours celles des écoles : souvent une ou deux semaines, selon ton établissement et tes semestres.'));
      o.push(h('div',{class:'vcs'},NIV.map(([k,l])=>chip(l,v.niv===k,()=>set(x=>{x.niv=k;regen()})))));
      if(v.niv==='prepa')o.push(h('p',{class:'vn'},'En prépa, les vacances suivent en général le calendrier des lycées de ta zone. Ton lycée peut garder des colles ou des devoirs : modifie si besoin.'));
      if(!v.niv)return o;
      if(!['scol','prepa'].includes(v.niv)){
        o.push(h('div',{class:'vh'},'Combien de temps durent tes vacances ?'));
        o.push(h('p',{class:'vn'},'Aucune date officielle pour l’université ou les écoles : on cale les semaines sur ta zone, puis tu ajustes. Une semaine va du samedi au dimanche suivant.'));
        for(const[k,l]of WK_ROWS){const cur=v.wk&&v.wk[k]!=null?+v.wk[k]:WK_DEF[k];
          o.push(h('div',{class:'vwk'},h('b',{},l),...[[0,'Aucune','Pas de vacances'],[1,'1 sem.','1 semaine'],[2,'2 sem.','2 semaines']].map(([n,t,al])=>{const c=chip(t,cur===n,()=>set(x=>{(x.wk=x.wk||{})[k]=n;regen()}),1);c.setAttribute('aria-label',l+' : '+al);return c})))}
        const em=(v.ete||'07-01').split('-');
        o.push(h('div',{class:'vwk'},h('b',{},'Été'),h('span',{class:'vn',style:'margin:0'},'à partir du'),
          h('select',{class:'vc sm','aria-label':'Début des vacances d’été',onchange:e=>set(x=>{x.ete=e.target.value;regen()})},
            ['06-01','06-15','06-22','07-01','07-08','07-15'].map(m=>h('option',{value:m,selected:m===(v.ete||'07-01')},fmtMonth(m))))))}}
    o.push(...list());
    o.push(h('div',{class:'vh'},'Pendant tes vacances'));
    o.push(h('div',{class:'vcs'},chip('Repos, rien n’est prévu',v.mode!=='light',()=>set(x=>{x.mode='off'})),chip('Révision allégée',v.mode==='light',()=>set(x=>{x.mode='light'}))));
    o.push(h('p',{class:'vn'},v.mode==='light'?'Pas de nouveaux chapitres ni de cours. Tes exercices, tes révisions espacées et tes flashcards restent prévus.':'Ni nouveaux chapitres, ni cours, ni exercices. Seules tes révisions espacées déjà commencées restent visibles, à faire si tu veux.'));
    return o}
  function list(){const o=[],P=v.periods||[];
    if(v.edit)return editList();
    o.push(h('div',{class:'vh'},P.length?'Tes vacances sont-elles bien celles-ci ?':'Tes vacances'));
    if(!P.length){o.push(h('p',{class:'vn'},v.zone==='autre'?'Ajoute tes périodes de vacances : rien ne sera prévu ces jours-là.':'Aucune période à venir.'));
      o.push(h('div',{class:'vact'},h('button',{type:'button',class:'vbtn',onclick:()=>{v.edit=true;v.draft=[{id:uid(),k:'',label:'',from:'',to:'',src:'perso'}];draw()}},'+ Ajouter une période')));return o}
    const box=h('div',{class:'vl'});let yr='';
    for(const p of P){const y=schoolYear(p.from);if(y!==yr){yr=y;box.append(h('div',{class:'vy'},'Année '+y.replace('-',' - ')))}
      box.append(h('div',{class:'vr'},h('div',{class:'vt'},h('b',{},p.label),h('span',{},range(p))),badge(p)?h('span',{class:'vbd'},badge(p)):null))}
    o.push(box);
    if(P.some(p=>p.src!=='perso'))o.push(h('p',{class:'vn'},P.some(p=>p.src==='officiel')?'Dates du calendrier scolaire officiel (education.gouv.fr et Journal officiel), recopiées le '+SRC_DATE+'. Ton établissement peut avoir des dates différentes : vérifie-les.':'Dates estimées à partir de ta zone : vérifie-les avec ton établissement.'));
    if(v.ok)o.push(h('div',{class:'vok'},h('i',{'aria-hidden':'true'},'✓'),h('span',{},'Vacances vérifiées. Elles apparaissent dans le calendrier.')),h('div',{class:'vact'},h('button',{type:'button',class:'vbtn',onclick:startEdit},'Modifier')));
    else o.push(h('div',{class:'vact'},h('button',{type:'button',class:'vbtn pri',onclick:()=>set(x=>{x.ok=true})},'Oui, c’est correct'),h('button',{type:'button',class:'vbtn',onclick:startEdit},'Non, modifier')));
    return o}
  function startEdit(){v.edit=true;v.draft=clone(v.periods||[]);draw()}
  function editList(){const o=[],D=v.draft||(v.draft=[]);
    o.push(h('div',{class:'vh'},'Modifie tes vacances'));
    o.push(h('p',{class:'vn'},'Change les dates de début et de fin, supprime une période ou ajoutes-en une.'));
    const box=h('div',{class:'vl'});
    D.forEach((p,i)=>{const bad=p.from&&p.to&&p.from>p.to;
      box.append(h('div',{class:'ve'+(p._err?' bad':'')},
        h('label',{class:'vlab'},'Nom',h('input',{type:'text',value:p.label,placeholder:'Ex. vacances de Noël',maxlength:60,oninput:e=>{p.label=e.target.value}})),
        h('label',{},'Du',h('input',{type:'date',value:p.from,onchange:e=>{p.from=e.target.value;p.src='perso'}})),
        h('label',{},'Au',h('input',{type:'date',value:p.to,onchange:e=>{p.to=e.target.value;p.src='perso'}})),
        h('button',{type:'button',class:'vbtn ghost vx','aria-label':'Supprimer '+(p.label||'cette période'),onclick:()=>{D.splice(i,1);draw()}},'Supprimer'),
        p._err?h('div',{class:'verr'},p._err):null))});
    if(!D.length)box.append(h('div',{class:'vr'},h('span',{class:'vn',style:'margin:0'},'Aucune période.')));
    o.push(box);
    o.push(h('div',{class:'vact'},
      h('button',{type:'button',class:'vbtn',onclick:()=>{const last=D[D.length-1];D.push({id:uid(),k:'',label:'',from:'',to:'',src:'perso'});draw();setTimeout(()=>{const ins=root.querySelectorAll('.ve input[type=text]');ins[ins.length-1]&&ins[ins.length-1].focus()},30)}},'+ Ajouter une période'),
      v.zone&&v.zone!=='autre'&&v.niv?h('button',{type:'button',class:'vbtn ghost',onclick:()=>{v.draft=propose(v);draw()}},'Revenir aux dates proposées'):null));
    o.push(h('div',{class:'vact'},
      h('button',{type:'button',class:'vbtn pri',onclick:()=>{let err=0;
        for(const p of D){p._err='';if(!okDate(p.from)||!okDate(p.to))p._err='Indique le début et la fin.';else if(p.from>p.to)p._err='La fin est avant le début.';if(p._err)err++}
        const keep=D.filter(p=>p.from||p.to||p.label);if(err&&keep.some(p=>p._err)){v.draft=keep;draw();return}
        set(x=>{x.periods=clean({periods:keep.map(p=>Object.assign({},p,{label:p.label.trim()||'Vacances'}))}).periods;x.ok=true;x.edit=false;delete x.draft})}},'Valider ces vacances'),
      h('button',{type:'button',class:'vbtn ghost',onclick:()=>{v.edit=false;delete v.draft;draw()}},'Annuler')));
    return o}
  draw();return root}
const fmtMonth=m=>{const[a,b]=m.split('-').map(Number);return b+(b===1?'er':'')+' '+['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'][a-1]};
const schoolYear=s=>{const y=+s.slice(0,4),m=+s.slice(5,7);return m>=8?y+'-'+(y+1):(y-1)+'-'+y};

/* ---------- vacances en cours (pour l'appli) ---------- */
let cacheK='',cacheL=[];
function periods(){try{const v=typeof S!=='undefined'&&S&&S.set&&S.set.vac;if(!v||!Array.isArray(v.periods))return[];const k=JSON.stringify(v.periods);if(k!==cacheK){cacheK=k;cacheL=v.periods.filter(p=>okDate(p.from)&&okDate(p.to))}return cacheL}catch(e){return[]}}
function periodOf(d){if(!d)return null;for(const p of periods())if(d>=p.from&&d<=p.to)return p;return null}
const mode=()=>{try{return S.set.vac.mode==='light'?'light':'off'}catch(e){return'off'}};
/* cours fixes : même définition que l'emploi du temps (Calendrier > Emploi du temps) */
const isCourse=e=>e&&e.rec&&e.rec.f==='weekly'&&(e.cat==='Études'||e.sk||e.edt)&&!e.vacKeep;

window.VAC={propose,editor,fromAnswers,clean,blank,periodOf,isOff:d=>!!periodOf(d),isCourse,mode,SCOL,NAMES,fmtLong,
  /* pour le questionnaire : périodes au format de l'ancienne question 4.7 */
  toList:v=>(v&&v.periods||[]).map(p=>({label:p.label,from:p.from,to:p.to}))};

/* ---------- branchements dans l'appli (le script principal est déjà chargé) ---------- */
if(typeof render!=='function'||typeof isPause!=='function'||typeof occurs!=='function')return;

/* pas de nouveaux chapitres pendant les vacances */
const _ip=isPause;isPause=function(d){return _ip(d)||!!periodOf(d)};
/* pas de cours fixes ; en mode repos, pas d'exercices récurrents non plus */
const _oc=occurs;occurs=function(it,date){if(!_oc(it,date))return false;
  if(periodOf(date)&&(isCourse(it)||(mode()==='off'&&it&&it.mg==='rhythm')))return false;return true};

/* Paramètres : carte « Vacances » (brouillon gardé entre deux rendus) */
let pv=null;
function setCard(){const m=document.querySelector('.main');if(!m||m.querySelector('#vaccard'))return;
  if(!pv||pv._from!==JSON.stringify(S.set.vac||null)){pv=S.set.vac?clone(S.set.vac):fromAnswers((window.getProfile&&getProfile()||{}).A);pv._from=JSON.stringify(S.set.vac||null)}
  const card=h('div',{class:'card',id:'vaccard'},h('h2',{},'Vacances'),h('p',{class:'mut sm',style:'margin-top:0'},'Tes vacances apparaissent dans le calendrier. Aucun nouveau chapitre ni cours fixe n’y est placé.'));
  card.append(editor(pv,(v)=>{const c=clean(v);
    /* seulement quand quelque chose d'enregistré change (pas pendant la saisie) */
    if(JSON.stringify(c)===JSON.stringify(clean(S.set.vac||blank())))return;
    /* le brouillon suivant est prêt avant le nouveau rendu, pour garder l'édition en cours */
    pv=clone(c);pv._from=JSON.stringify(c);if(v.edit){pv.edit=true;pv.draft=v.draft}
    syncProfile(c);mut(()=>{S.set.vac=c},'Vacances modifiées')}));
  const anchor=[...m.querySelectorAll('.card')].find(c=>/Questionnaire et effacement/.test((c.querySelector('h2')||{}).textContent||''));
  if(anchor)anchor.before(card);else m.append(card)}
function syncProfile(c){try{const p=window.getProfile&&getProfile();if(!p||!p.A)return;p.A['4.7v']=clone(c);p.A['4.7']=VAC.toList(c);window.setProfile(p)}catch(e){}}

/* calendrier, planning, tableau de bord : jours de vacances hachurés, nom de la période */
const short=p=>p.label.replace(/^Vacances (de la |de |d’|d')/,'').replace(/^Pont de l’/,'').replace(/^./,c=>c.toUpperCase());
function paint(){const m=document.querySelector('.main');if(!m||!periods().length)return;
  m.querySelectorAll('[data-day]').forEach(el=>{const d=el.dataset.day,p=periodOf(d);if(!p||el.classList.contains('vacday'))return;el.classList.add('vacday');
    const tip=p.label+' ('+range(p)+')';el.title=tip;
    if(el.classList.contains('allday')){el.prepend(h('span',{class:'vacchip'},short(p)))}
    else if(el.closest('.month')&&(d===p.from||new Date(d+'T12:00').getDay()===1||!el.previousElementSibling||!el.previousElementSibling.classList.contains('vacday'))){const dn=el.querySelector('.dn'),c=h('span',{class:'vacchip'},short(p));if(dn)dn.after(c);else el.prepend(c)}
    else if(el.tagName==='DETAILS'){const s=el.querySelector('summary');if(s)s.append(h('span',{class:'vacchip',style:'display:inline-block;margin-left:8px'},short(p)))}});
  m.querySelectorAll('i[data-date],button[data-a="dashday"]').forEach(el=>{const p=periodOf(el.dataset.date);if(p){el.classList.add('vacday');el.title=p.label+(el.title?' · '+el.title:'')}});
  /* tableau de bord : bandeau au-dessus de « À faire » */
  try{if(__getView()==='dash'&&!m.querySelector('.vacban')){const box=[...m.querySelectorAll('.card')].find(c=>/^À faire/.test((c.querySelector('h2')||{}).textContent||''));
    const d=(typeof tab!=='undefined'&&tab.dash&&tab.dash.day)||TODAY(),p=periodOf(d);
    if(box&&p)box.prepend(h('div',{class:'vacban',role:'note'},h('span',{'aria-hidden':'true'},'☀️'),h('div',{},h('b',{},p.label),h('div',{class:'sm mut'},'Jusqu’au '+fmtLong(p.to)+'. '+(mode()==='light'?'Pas de nouveaux chapitres ni de cours : seulement des révisions.':'Pas de nouveaux chapitres, de cours ni d’exercices. Repose-toi !')))))}}catch(e){}}

const _r=render;render=function(){const r=_r.apply(this,arguments);
  try{if(window.ficheSoirRow&&!window.ficheSoirRow.__vac){const f=window.ficheSoirRow;window.ficheSoirRow=function(d){return periodOf(d)&&mode()==='off'?'':f.apply(this,arguments)};window.ficheSoirRow.__vac=1}}catch(e){}
  try{if(__getView()==='set')setCard()}catch(e){console.error(e)}
  try{paint()}catch(e){console.error(e)}
  return r};
})();
