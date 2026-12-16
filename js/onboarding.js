/* Questionnaire de première visite (version complète, avec mode court) puis étape finale « IA ». */
(function(){
'use strict';
const $h=(tag,attrs,...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs||{})){if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v===true)e.setAttribute(k,'');else if(v!==false&&v!=null)e.setAttribute(k,v)}
  for(const c of kids.flat())if(c!=null&&c!==false)e.append(c.nodeType?c:document.createTextNode(c));return e};
const DAYS=['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
const DAYS_ORDER=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const TYPES=[['calc','Calcul et sciences (formules)'],['lang','Langue'],['memo','À apprendre par cœur (histoire, droit, médecine…)'],['redac','Rédaction (dissertation, commentaire)'],['code','Programmation'],['autre','Autre']];
const SIT=['Collège ou lycée','Classe prépa','Université','École (ingénieur, commerce, autre)','Apprentissage ou alternance','En activité, je me forme','Autre'];
const SITK={'Collège ou lycée':'lycee','Classe prépa':'prepa','Université':'univ','École (ingénieur, commerce, autre)':'ecole','Apprentissage ou alternance':'alt','En activité, je me forme':'actif','Autre':'autre'};
const THEMES=[['1','Profil et âge','Qui est la personne, et quelles parties de l’appli on lui montre.'],['2','Études','Niveau, filière, matières et programme.'],['3','Objectifs et examens','Pour quoi tu travailles, et pour quelle date.'],['4','Emploi du temps','Quand tu peux travailler, et ce qui est déjà occupé.'],['5','Méthode et routines','Comment tu révises, tes routines et ton sommeil.'],['6','Perso','Ta vie perso.'],['7','Pro','Stage, emploi, candidatures.'],['8','Apparence','Thème, couleurs, animations et accessibilité.'],['10','Sauvegarde','Pour ne pas perdre tes données.']];
let A={},P={subjects:[],mode:'S'},step=-1,root,EDIT=false;
const ageK=()=>A['1.2'];
const minor=()=>ageK()==='Moins de 15 ans'||ageK()==='15 à 17 ans';
const under15=()=>ageK()==='Moins de 15 ans';
const sitKey=()=>SITK[A['1.3']]||'autre';
const has=(k,v)=>(A[k]||[]).includes(v);
const zone=z=>(A['1.4']||[]).includes(z);
const NOEXAM=['Apprendre pour moi','Trouver un stage ou un emploi'];
const examGoal=()=>!NOEXAM.includes(A['3.1'])||A['2.10r']==='Surtout avant un examen';

/* ---------- définition des questions ---------- */
/* s:true = présente aussi dans la version courte */
const Q=[
{id:'1.1',s:1,t:'Comment veux-tu qu’on t’appelle ?',type:'text',ph:'Un prénom ou un surnom (facultatif)',hint:'Pour te dire bonjour. Facultatif.'},
{id:'1.2',s:1,t:'Quelle est ta tranche d’âge ?',type:'single',opts:['Moins de 15 ans','15 à 17 ans','18 à 24 ans','25 ans et plus'],hint:'L’IA est réservée aux 18 ans et plus.'},
{id:'1.3',s:1,t:'Quelle est ta situation principale ?',type:'single',opts:SIT},
{id:'1.4',s:1,t:'Quelles parties veux-tu utiliser ?',type:'multi',opts:['Études','Perso','Pro','Sport','Budget'],min:1,def:['Études'],hint:'Tu pourras en ajouter plus tard.'},
{id:'1.5',t:'Dans quel pays étudies-tu ?',type:'single',opts:['France','Belgique','Suisse','Québec','Maghreb','Autre']},
{id:'1.7',off:1,t:'Prépares-tu un concours ?',type:'single',opts:['Non','Oui'],def:'Non',show:()=>zone('Études'),hint:'Si oui, la page Objectifs affiche aussi la partie concours. Tu pourras le changer dans Paramètres.'},
{id:'2.1',s:1,t:'Quel est ton niveau ou ta classe ?',type:'level',show:()=>zone('Études')},
{id:'2.2',s:1,t:'Dans quels domaines étudies-tu ?',type:'filiere',show:()=>zone('Études')},
{id:'2.3',s:1,t:'Quelles matières veux-tu ajouter ?',type:'subjects',show:()=>zone('Études'),hint:'Retire celles que tu ne suis pas, ajoute les autres. Choisis aussi leur icône et leur couleur.'},
{id:'2.3b',off:1,t:'Comment organises-tu tes études ?',type:'single',opts:['Par grandes disciplines (ex. Mathématiques, avec Analyse et Algèbre comme chapitres)','Par matières précises (ex. Analyse, Algèbre, Algorithmique), que je peux regrouper par discipline'],show:()=>zone('Études')&&P.subjects.length>1,hint:'Les deux se valent, c’est toi qui choisis.'},
{id:'2.3c',off:1,t:'Pour chaque nom de ta liste : matière ou chapitre ?',type:'subjrole',show:()=>zone('Études')&&P.subjects.length>1&&/^Par matières précises/.test(A['2.3b']||''),hint:'Un chapitre est rangé dans une matière.',more:'Une matière a ses propres chapitres. Tu peux aussi donner une discipline à une matière (ex. Analyse et Algèbre dans Mathématiques) : c’est facultatif.'},
{id:'2.4',t:'De quel type sont ces matières ?',type:'subjtypes',show:()=>zone('Études')&&P.subjects.some(s=>!s.parent&&(!s.type||s.type==='autre'||s._askType)),hint:'Les flashcards ne se fabriquent pas pareil pour des maths et pour du vocabulaire.'},
{id:'2.5',off:1,t:'Quelles matières te posent le plus de difficultés ? (0 à 3)',type:'multi',optsFn:()=>P.subjects.filter(s=>!s.parent).map(s=>s.name),max:3,show:()=>zone('Études')&&P.subjects.length>0},
{id:'2.6',off:1,t:'Dans quelle langue sont tes cours ?',type:'single',opts:['Français','Anglais','Les deux'],show:()=>zone('Études')},
{id:'2.7',s:1,t:'Comment remplit-on ton programme (la liste de chapitres) ?',type:'program',show:()=>zone('Études')&&P.subjects.length>0},
{id:'2.8',off:1,t:'Où en es-tu dans ton programme ?',type:'single',opts:['Je n’ai pas commencé','J’avance à peu près au bon rythme','J’ai du retard','J’ai de l’avance'],show:()=>zone('Études')&&A['2.7']&&A['2.7']!=='Commencer vide, j’ajoute moi-même'},
{id:'2.9',t:'Quels supports de cours utilises-tu ?',type:'multi',opts:['PDF','Photos de cahier','Documents Word','Notes en Markdown ou texte','Cours en ligne (Moodle, vidéos)','Livres'],show:()=>zone('Études')},
{id:'2.10',t:'Fais-tu des exercices et des annales ?',type:'single',opts:['Jamais','Parfois','Souvent'],show:()=>zone('Études'),hint:'Tu les places toi-même dans le planning (ou l’IA, si tu l’actives) : rien n’est posé au hasard.'},
{id:'2.10b',t:'Combien de jours par semaine fais-tu des exercices ?',type:'single',opts:['1 jour','2 jours','3 jours','4 jours','5 jours','Tous les jours'],show:()=>false},
{id:'2.10f',t:'Et pour chaque matière, combien de jours d’exercices par semaine ?',type:'subjexo',show:()=>false},
{id:'2.10r',t:'As-tu des cours fixes, en classe ?',type:'single',opts:['Oui, pour toutes mes matières','Pour certaines matières','Non, je découvre mes chapitres seul'],def:'Oui, pour toutes mes matières',show:()=>zone('Études'),hint:'Tu les placeras dans ton emploi du temps. Un chapitre vu en cours compte comme ton J0. Pour une matière sans cours fixe, l’appli te propose une première lecture à ton rythme.'},
{id:'2.10c',get t(){return A['2.10r']==='Surtout avant un examen'?'Pendant tes révisions, combien de chapitres veux-tu avancer par jour ?':'Combien de chapitres veux-tu avancer par jour ?'},type:'single',opts:['1 par jour','2 par jour','3 par jour','4 par jour','Je ne sais pas, calcule pour moi'],show:()=>zone('Études')&&/^Non|^Pour certaines/.test(A['2.10r']||'')},
{id:'2.10cw',t:'Combien de chapitres veux-tu avancer par semaine ?',type:'single',opts:['2 par semaine','3 par semaine','5 par semaine','10 par semaine','Je ne sais pas, calcule pour moi'],show:()=>zone('Études')&&A['2.10r']==='Quelques jours par semaine'},
{id:'2.10cx',t:'Combien de temps avant l’examen commences-tu à avancer tes chapitres ?',type:'single',opts:['1 semaine avant','2 semaines avant','3 semaines avant','1 mois avant','2 mois avant'],def:'2 semaines avant',show:()=>zone('Études')&&A['2.10r']==='Surtout avant un examen',hint:'Les chapitres sont placés juste avant la date d’examen.'},
{id:'2.10g',t:'Quand veux-tu préparer tes fiches de révision ?',hint:'« Le soir de chaque cours » : seulement les jours où ton emploi du temps a un cours.',type:'single',opts:['Un rappel chaque soir','Le soir de chaque cours de mon emploi du temps','Je ne fais pas de fiches'],show:()=>zone('Études')},
{id:'2.10h',t:'Chaque soir, que veux-tu qu’on te rappelle ?',type:'multi',optsFn:()=>['Faire mes flashcards',...(minor()||P.wantAI==='non'?[]:['Générer mes fiches avec l’IA']),'Écrire mes fiches moi-même'],min:1,def:['Écrire mes fiches moi-même'],show:()=>zone('Études')&&A['2.10g']==='Un rappel chaque soir',hint:'Tu peux en choisir plusieurs.'},
{id:'2.10e',off:1,t:'Quels jours te reposes-tu ?',type:'multi',opts:['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'],min:0,max:6,def:[],show:()=>zone('Études'),hint:'Aucun chapitre ni exercice n’est prévu ces jours-là. Tu peux ne rien choisir.'},
{id:'2.11',off:1,t:'As-tu des projets scolaires (exposé, mémoire, projet de groupe) ?',type:'single',opts:['Oui','Non'],show:()=>zone('Études')},
{id:'3.1',s:1,t:'Quel est ton objectif principal ?',type:'single',get opts(){return['Réussir mon année','Passer un concours',...(A['1.3']==='Collège ou lycée'?['Passer le bac']:[]),'Réussir mes partiels','Obtenir une certification','Apprendre pour moi','Trouver un stage ou un emploi']}},
{id:'3.2',s:1,t:'Quels sont tes prochains examens ou contrôles ?',type:'list',max:15,get fields(){return[['name','Examen ou contrôle',{ph:'Ex. partiel de micro'}],['subj','Matière',{sel:P.subjects.filter(x=>!x.parent).map(x=>x.name)}],['date','Date',{type:'date'}]]},show:()=>examGoal(),hint:'Facultatif. La matière permet de revoir ses chapitres avant la date.'},
{id:'3.3',t:'As-tu d’autres échéances scolaires (rendu, oral…) ?',type:'list',max:10,fields:[['name','Nom',{ph:'Ex. rendu de dossier'}],['type','Type',{sel:['examen','rendu','oral','candidature']}],['date','Date',{type:'date'}],['time','Heure',{type:'time'}]]},
{id:'3.4',off:1,t:'Quelle est ton ambition ?',type:'single',opts:['Valider','Avoir un bon résultat','Viser le meilleur classement']},
{id:'3.5',off:1,t:'Quels documents dois-tu préparer ?',type:'multi',opts:['Pièce d’identité','Dossier d’inscription','Convocation','Matériel autorisé (calculatrice…)'],other:true,show:()=>examGoal()},
{id:'3.6',t:'As-tu d’autres objectifs ? (études, sport, perso…)',type:'list',max:10,fields:[['name','Objectif',{ph:'Ex. courir 10 km, économiser, lire 12 livres'}],['cat','Catégorie',{sel:['Études','Concours et examens','Santé','Sport','Perso','Pro','Finances','Autre']}]],hint:'Tu pourras en ajouter plus tard.'},
{id:'4.1',s:1,t:'Combien d’heures peux-tu réviser par jour ?',type:'num2',fields:[['wd','En semaine (0 à 10 h)',3],['we','Le week-end (0 à 10 h)',3]],hint:'Pour ne pas prévoir plus que ce que tu peux faire.'},
{id:'4.2',s:1,t:'À quel moment préfères-tu réviser ?',type:'single',opts:['Le matin','L’après-midi','Le soir','Ça dépend'],hint:'Tes révisions sont proposées de préférence à ce moment-là.'},
{id:'4.3',t:'À quelle heure te lèves-tu et te couches-tu ?',type:'time2',fields:[['wake','Lever','07:00'],['sleep','Coucher','23:00']]},
{id:'4.4',get t(){return /^Non/.test(A['2.10r']||'')?'Veux-tu préparer ta semaine type (révisions, sport…) ?':'Quels sont tes cours fixes de la semaine ?'},type:'edt',get hint(){return /^Non/.test(A['2.10r']||'')?'Facultatif : place tes créneaux réguliers. Tu pourras le faire plus tard.':'Place tes cours : la matière, puis le type (cours, TD…). Chaque cours sera relié au chapitre vu ce jour-là. Un deuxième emploi du temps (Semestre 2…) peut copier le premier.'}},
{id:'4.5',t:'Quels jours te reposes-tu ?',type:'multi',opts:[...DAYS_ORDER,'Aucun'],exclusive:'Aucun',hint:'Rien n’est prévu ces jours-là.'},
{id:'4.6',t:'Combien de temps dure une séance de révision ?',type:'single',opts:['25 min','45 min','60 min','90 min'],def:'60 min'},
{id:'4.7',s:1,t:'Quelles sont tes vacances ?',type:'vac',show:()=>zone('Études'),hint:'On te propose les dates de ta zone, tu vérifies et tu modifies. Ajoute aussi un voyage ou un stage : rien n’est prévu ces jours-là. Tu pourras tout changer dans Paramètres.'},
{id:'5.1',s:1,t:'Quelle méthode de révision veux-tu ?',type:'single',opts:['Méthode des J (J1, J3, J5, J7, J10, J14, J30, J60, J90)','Espacement classique (J1, J3, J7, J14, J30)','Aucune révision automatique','Choisis pour moi'],def:'Choisis pour moi',hint:'« Choisis pour moi » : espacement classique si ton examen est dans moins de 3 mois, méthode des J sinon.'},
{id:'5.1b',off:1,t:'À partir de quand compter les J ?',type:'single',opts:['De ma première lecture du cours (J0)','Du cours en présentiel','Du premier des deux'],def:'Du premier des deux',show:()=>A['5.1']!=='Aucune révision automatique',hint:'Les J se rattachent à un chapitre, jamais à un créneau d’emploi du temps.'},
{id:'5.1c',t:'Veux-tu aussi des J pour tes exercices ?',type:'single',opts:['Oui','Non'],def:'Oui',show:()=>A['5.1']!=='Aucune révision automatique'},
{id:'5.2',s:1,t:'Veux-tu utiliser des flashcards ?',type:'single',opts:['Oui','Non','Plus tard'],def:'Oui'},
{id:'2.10d',th:'5',hint:'C’est le nombre de cartes proposées dans « À faire aujourd’hui ».',t:'Combien de flashcards veux-tu réviser ?',type:'single',opts:['Aucune','10 par jour','20 par jour','30 par jour','40 par jour','50 par semaine','100 par semaine','200 par semaine'],show:()=>zone('Études')&&A['5.2']!=='Non'&&A['5.2']!=='Plus tard'},
{id:'5.3',off:1,t:'Fais-tu des fiches de synthèse ?',type:'single',opts:['Oui, en texte ou Markdown','Oui, à la main','Non'],show:()=>P.subjects.some(s=>s.type==='calc')},
{id:'5.4',t:'Quelles routines veux-tu suivre ?',type:'routines',opts:['Réveil','Lecture','Respiration ou méditation','Révision du soir','Préparer le sac','Coucher','Boire de l’eau','Soins du soir'],hint:'Tu vois ce que chaque routine crée. Tu pourras tout modifier dans Routines.'},
{id:'6.4',th:'5',t:'Veux-tu suivre et réguler ton sommeil ?',type:'single',opts:['Non','Oui, suivre mon sommeil'],def:'Non',hint:'Durée, qualité et courbes, dans Routines.',more:'Les heures reprennent ton lever et ton coucher. Des plages de sommeil apparaissent dans le calendrier. Tu pourras le changer plus tard.'},
{id:'5.5',t:'Veux-tu des rappels ?',type:'remind'},
{id:'5.6',off:1,t:'Veux-tu un bilan régulier ?',type:'single',opts:['Chaque semaine','Chaque mois','Jamais']},
{id:'6.1',t:'Quels domaines de ta vie perso veux-tu suivre ?',type:'multi',opts:['Santé (rendez-vous seulement)','Administratif','Famille et amis','Loisirs et projets','Maison','Voyages'],show:()=>zone('Perso')},
{id:'6.1a0',th:'6',t:'Combien reçois-tu chaque mois (salaire, bourse, aides, famille) ?',type:'text',ph:'Ex. 900 (facultatif)',show:()=>zone('Budget'),hint:'Ajouté comme revenu qui revient chaque mois.'},
{id:'6.1a',th:'6',t:'Combien veux-tu pouvoir dépenser chaque mois ?',type:'text',ph:'Ex. 600 (facultatif)',show:()=>zone('Budget'),hint:'Pour calculer ce qu’il te reste dans Finances.'},
{id:'6.1e',th:'6',t:'Combien veux-tu mettre de côté chaque mois ?',type:'text',ph:'Ex. 100 (facultatif)',show:()=>zone('Budget')},
{id:'6.1b',t:'Quels sports pratiques-tu ?',type:'multi',opts:['Course','Musculation','Vélo','Natation','Marche','Yoga ou étirements','Football','Basket','Danse','Sport de combat','Tennis ou badminton'],show:()=>zone('Sport'),hint:'Proposés en premier quand tu notes une séance.'},
{id:'6.1d',th:'6',t:'Quels jours fais-tu du sport, et à quelle heure ?',type:'sportdays',show:()=>zone('Sport'),hint:'Une séance apparaît ces jours-là dans ton calendrier. Facultatif.'},
{id:'6.1c',t:'Combien de minutes de sport vises-tu par semaine ?',type:'single',opts:['60','90','150','200','300'],def:'150',show:()=>zone('Sport'),hint:'Ta séance du jour compte dans cet objectif. L’OMS recommande au moins 150 minutes par semaine.'},
{id:'6.2',t:'As-tu d’autres activités régulières (musique, association, job…) ?',type:'list',max:15,fields:[['title','Nom',{ph:'Ex. basket'}],['day','Jour',{days:true}],['start','Début',{type:'time'}],['end','Fin',{type:'time'}]],show:()=>zone('Perso')},
{id:'6.5',off:1,t:'À quelle heure veux-tu te coucher ?',type:'single',opts:['21:30','22:00','22:30','23:00','23:30','00:00','00:30'],def:'23:00',show:()=>/^Oui/.test(A['6.4']||'')},
{id:'6.6',off:1,t:'À quelle heure veux-tu te lever ?',type:'single',opts:['05:30','06:00','06:30','07:00','07:30','08:00','08:30','09:00'],def:'07:00',show:()=>/^Oui/.test(A['6.4']||''),hint:'La durée de sommeil visée se calcule toute seule (une nuit de 7 à 9 heures convient à la plupart des adultes, un peu plus pour les adolescents).'},
{id:'6.3',off:1,t:'Quel est ton objectif perso du moment ?',type:'text',ph:'Une phrase (facultatif)',show:()=>zone('Perso')},
{id:'7.1',s:1,t:'Quelle est ta situation professionnelle ?',type:'single',opts:['Aucune pour l’instant','Je cherche un stage','Stage en cours','Alternance','Job étudiant','Emploi','Indépendant'],show:()=>zone('Pro')},
{id:'7.2',t:'Quels postes ou secteurs vises-tu ?',type:'text',ph:'Un à trois intitulés',show:()=>zone('Pro')&&/cherche|Alternance|Emploi/.test(A['7.1']||'')},
{id:'7.3',t:'Veux-tu suivre tes candidatures dans l’appli ?',type:'single',opts:['Oui','Non'],show:()=>zone('Pro')&&/cherche/.test(A['7.1']||'')},
{id:'8.1',s:1,t:'Quel thème et quelle couleur d’accent ?',type:'theme'},
{id:'8.2',t:'Veux-tu le fond animé ?',type:'single',opts:['Oui','Non','Seulement sur ordinateur'],def:'Oui',g:'look'},
{id:'8.3',t:'Veux-tu le cerveau 3D du tableau de bord ?',type:'single',opts:['Oui','Non, juste des boutons'],def:'Oui',g:'look',hint:'Il peut ralentir un vieux téléphone.'},
{id:'8.4',off:1,t:'Quelle couleur pour chaque matière ?',type:'subjcol',show:()=>P.subjects.length>0,hint:'Change celles que tu veux.'},
{id:'8.5',off:1,t:'Quelle taille de texte et quel contraste ?',type:'single',opts:['Normal','Grand','Contraste élevé'],def:'Normal',g:'look'},
{id:'8.6',off:1,t:'Par quelle page veux-tu commencer ?',type:'single',opts:['Tableau de bord','Calendrier','Études'],def:'Tableau de bord'},
{id:'10.1',s:1,t:'Veux-tu un rappel pour sauvegarder tes données ?',type:'single',opts:['Chaque semaine','Chaque mois','Non'],def:'Chaque semaine',show:()=>P.storage!=='drive',hint:'Un fichier de sauvegarde te protège si tu vides ton navigateur.'}
];
const themeOf=q=>q.th||q.id.split('.')[0];
const visibleQs=th=>Q.filter(q=>!q.off&&themeOf(q)===th&&(P.mode==='C'||q.s)&&(!q.show||q.show()));
const steps=()=>THEMES.filter(t=>visibleQs(t[0]).length);

/* ---------- styles ---------- */
const CSS=`
#ob{--bg:#f5f5f3;--s1:rgba(255,255,255,.62);--s2:rgba(255,255,255,.9);--ln:rgba(28,28,30,.1);--hi:rgba(255,255,255,.7);--fg:#1c1c1e;--fg2:#5f5f66;--fg3:#85858d;--ink:#1c1c1e;--onink:#fff;--warn:#1c1c1e;--warnbg:rgba(28,28,30,.06);--sh:0 1px 2px rgba(0,0,0,.05),0 12px 32px rgba(0,0,0,.07);
 --font:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display",system-ui,"Segoe UI",Roboto,sans-serif;--disp:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",system-ui,sans-serif;
 position:fixed;inset:0;z-index:9999;overflow:auto;color:var(--fg);font:17px/1.5 var(--font);-webkit-font-smoothing:antialiased;
 background:radial-gradient(60% 40% at 80% 0%,rgba(255,255,255,.9),transparent 70%),radial-gradient(50% 40% at 0% 100%,rgba(0,0,0,.05),transparent 70%),var(--bg)}
@media(prefers-color-scheme:dark){#ob{--bg:#101012;--s1:rgba(40,40,44,.55);--s2:rgba(52,52,57,.8);--ln:rgba(245,245,247,.12);--hi:rgba(255,255,255,.1);--fg:#f5f5f7;--fg2:#a6a6ad;--fg3:#74747c;--ink:#f5f5f7;--onink:#101012;--warn:#f5f5f7;--warnbg:rgba(255,255,255,.07);--sh:0 1px 2px rgba(0,0,0,.4),0 16px 40px rgba(0,0,0,.35);
 background:radial-gradient(60% 45% at 85% 0%,rgba(255,255,255,.09),transparent 70%),radial-gradient(50% 40% at 0% 100%,rgba(255,255,255,.05),transparent 70%),var(--bg)}}
@media(prefers-color-scheme:dark){#ob{--bg:#000;--s1:rgba(28,28,30,.72);--s2:rgba(44,44,46,.88);--ln:rgba(245,245,247,.14);--hi:rgba(255,255,255,.08);--fg:#f5f5f7;--fg2:#a6a6ad;--fg3:#74747c;--ink:#f5f5f7;--onink:#000;--warn:#f5f5f7;--warnbg:rgba(255,255,255,.07);--sh:none;background:#000!important;color:#f5f5f7;color-scheme:dark}}
#ob *{box-sizing:border-box}
#ob .w{max-width:640px;margin:0 auto;padding:max(28px,env(safe-area-inset-top)) 20px 148px;animation:obin .24s cubic-bezier(.2,.7,.2,1)}
@keyframes obin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none;filter:none}}
#ob h1{font:600 34px/1.12 var(--disp);letter-spacing:-.022em;margin:20px 0 12px}
#ob h2{font:600 28px/1.15 var(--disp);letter-spacing:-.018em;margin:8px 0 4px}
#ob h3{font:600 17px/1.3 var(--font);margin:0}
#ob p{margin:8px 0}#ob .mu{color:var(--fg2);font-size:15px}
#ob .step{color:var(--fg3);font-size:13px;font-weight:500}
#ob .q{position:relative;background:var(--s1);-webkit-backdrop-filter:blur(28px) saturate(1.6);backdrop-filter:blur(28px) saturate(1.6);border:.5px solid var(--ln);box-shadow:inset 0 .5px 0 var(--hi),var(--sh);border-radius:24px;padding:20px;margin:16px 0}
#ob .qt{font:600 17px/1.3 var(--font);margin-bottom:4px}
#ob .hint{color:var(--fg2);font-size:15px;margin:0 0 12px}
#ob .opts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#ob .opt,#ob .btn{font:500 16px/1.25 var(--font);color:var(--fg);background:var(--s2);border:.5px solid var(--ln);border-radius:14px;min-height:44px;padding:10px 16px;cursor:pointer;text-align:left;transition:background-color .15s,transform .12s,border-color .15s;-webkit-tap-highlight-color:transparent}
#ob .opt:active,#ob .btn:active{transform:scale(.97)}
#ob .opt[aria-pressed=true]{background:var(--ink);color:var(--onink);border-color:var(--ink)}
#ob .btn.pri{background:var(--ink);color:var(--onink);border-color:var(--ink);font-weight:600}
#ob input,#ob select,#ob textarea{font:16px/1.3 var(--font);color:var(--fg);background:var(--s2);border:.5px solid var(--ln);border-radius:14px;min-height:44px;padding:10px 14px;max-width:100%;outline:0}
#ob input[type=text],#ob input[type=password],#ob textarea{width:100%}#ob textarea{min-height:128px}
#ob input[type=checkbox]{min-height:0;width:22px;height:22px;accent-color:var(--ink);vertical-align:-5px;margin-right:6px}
#ob input[type=color]{padding:2px;width:44px}
#ob ::placeholder{color:var(--fg3)}
#ob :focus-visible{outline:2px solid var(--ink);outline-offset:2px}
#ob .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
#ob .sub{display:flex;gap:8px;align-items:center;margin:8px 0}#ob .obic{width:44px;min-width:44px;height:44px;padding:0;display:grid;place-items:center;flex:none}#ob .sub input[type=text]{flex:1;min-width:0}#ob .obcol{width:36px;min-width:36px;height:36px;padding:2px;border-radius:10px;flex:none}#ob textarea.subchap{min-height:90px;margin:-2px 0 10px}
#ob .bar{height:4px;background:var(--ln);border-radius:4px;overflow:hidden;margin:12px 0 20px}#ob .bar i{display:block;height:100%;background:var(--ink);border-radius:4px;transition:width .3s cubic-bezier(.2,.7,.2,1)}
#ob .nav{position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));max-width:616px;margin:0 auto;padding:10px;display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;background:var(--s1);-webkit-backdrop-filter:blur(30px) saturate(1.8);backdrop-filter:blur(30px) saturate(1.8);border:.5px solid var(--ln);box-shadow:inset 0 .5px 0 var(--hi),var(--sh);border-radius:28px}
#ob .nav .btn{flex:1 1 auto;text-align:center;border-radius:18px}#ob .nav .btn.pri{flex:2 1 auto}
#ob .rtprev{display:flex;flex-direction:column;gap:8px;margin:14px 0}#ob .rtrow{display:flex;gap:8px;align-items:center}#ob .rtrow .rtt{flex:1;min-width:0;font-size:15px;line-height:1.35}#ob .rtrow input[type=time]{width:auto;flex:none}
#ob .warn,#ob .ok{border-radius:16px;padding:12px 16px;margin:16px 0;font-size:15px;line-height:1.45}
#ob .warn{background:none;color:var(--fg2);border:0;padding:0;font-size:14px;margin:12px 0}
#ob .ok{background:none;border:0;padding:0;color:var(--fg2);font-size:14px}
#ob .fxl{display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--mut,inherit);margin-right:10px}#ob .fxl input{width:44px;height:36px;padding:0;border:0;background:none}
#ob.intro{background:#000!important;color:#f5f5f7}@media(prefers-color-scheme:light){html #ob.intro{background:#f5f5f3!important;color:#1c1c1e}html #ob.intro .ihead,html #ob.intro a{color:#1c1c1e!important}html #ob.intro .mu,html #ob.intro .ihint{color:#5f5f66!important}html #ob.intro .btn{background:rgba(0,0,0,.05)!important;color:#1c1c1e!important;border:1px solid rgba(0,0,0,.14)!important}}#ob.intro .w{max-width:760px}#ob.intro .ihead{font-size:clamp(36px,7vw,64px);line-height:1.05;letter-spacing:-.02em;color:#f5f5f7;margin:8px 0 8px}#ob.intro .mu,#ob.intro .ihint{color:#a1a1a6}#ob.intro a{color:#f5f5f7}#ob.intro .btn{background:rgba(255,255,255,.1)!important;color:#f5f5f7!important;border:1px solid rgba(255,255,255,.22)!important}#ob .ibrain{height:min(60vh,560px);margin:4px 0;border-radius:0;background:transparent;cursor:pointer;position:relative;display:grid;place-items:center;touch-action:manipulation}#ob .ibrain canvas{touch-action:manipulation}#ob .igoogle{display:flex;flex-direction:column;align-items:center;gap:8px;margin:10px 0 6px;text-align:center;font-size:13px}#ob .ihead{text-align:center;margin-bottom:16px}#ob .ihint{text-align:center;font-size:13px;margin-top:0;opacity:.8}
#ob .sw{width:36px;height:36px;border-radius:50%;border:2px solid var(--bg);box-shadow:0 0 0 .5px var(--ln);cursor:pointer;padding:0;min-height:0}#ob .sw[aria-pressed=true]{box-shadow:0 0 0 2px var(--ink)}
#ob ol{padding-left:22px;margin:8px 0}#ob li{margin:8px 0}#ob a{color:var(--fg);text-underline-offset:3px}#ob code{background:var(--s2);padding:1px 6px;border-radius:6px}
#ob .modes{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}
#ob .mode{display:block;width:100%;text-align:left;font:inherit;color:var(--fg);background:var(--s1);-webkit-backdrop-filter:blur(28px) saturate(1.6);backdrop-filter:blur(28px) saturate(1.6);border:.5px solid var(--ln);box-shadow:inset 0 .5px 0 var(--hi),var(--sh);border-radius:24px;padding:20px;cursor:pointer;transition:transform .12s}
#ob .mode:active{transform:scale(.98)}#ob .mode b{display:block;font:600 20px/1.2 var(--disp);margin-bottom:4px}#ob .mode span{color:var(--fg2);font-size:15px}
#ob .mode.pri{background:var(--ink);color:var(--onink)}#ob .mode.pri span{color:inherit;opacity:.7}
#ob .lk{background:none;border:0;padding:0;color:var(--fg);font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
#ob .btn,#ob .opt{background:var(--s2)!important;color:var(--fg)!important;border:.5px solid var(--ln)!important;border-radius:14px!important;font-size:16px!important;min-height:44px!important;opacity:1!important}
#ob .btn.pri,#ob .opt[aria-pressed=true]{background:var(--ink)!important;color:var(--onink)!important;border-color:var(--ink)!important}
#ob .nav .btn{border-radius:18px!important}
#ob input:not([type=checkbox]):not([type=color]),#ob select,#ob textarea{background:var(--s2)!important;color:var(--fg)!important;border:.5px solid var(--ln)!important;border-radius:14px!important;min-height:44px!important;padding:10px 14px!important;font-size:16px!important}
#ob textarea{min-height:128px!important}
#ob :focus-visible{outline:2px solid var(--ink)!important;outline-offset:2px!important}
#ob .sw{min-height:0!important;border-radius:50%!important;width:36px!important;height:36px!important;border:2px solid var(--bg)!important}#ob .sw[aria-pressed=true]{box-shadow:0 0 0 2px var(--ink)!important}
#ob{touch-action:pan-y}
#ob .w.from-r{animation:obr .55s cubic-bezier(.22,1,.36,1)}#ob .w.from-l{animation:obl .55s cubic-bezier(.22,1,.36,1)}
@keyframes obr{from{opacity:0;transform:translateX(28px);filter:blur(4px)}to{opacity:1;transform:none;filter:none}}@keyframes obl{from{opacity:0;transform:translateX(-28px);filter:blur(4px)}to{opacity:1;transform:none;filter:none}}
#ob .shead{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
#ob .prog{display:flex;gap:4px;margin:10px 0 18px}#ob .seg{flex:1;height:4px;background:var(--ln);border-radius:4px;overflow:hidden}#ob .seg i{display:block;height:100%;background:var(--ink);border-radius:4px;transition:width .3s cubic-bezier(.2,.7,.2,1)}
#ob .q.solo{background:none;border:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;padding:0;margin:8px 0}
#ob .q.solo .qt{font:600 28px/1.15 var(--disp);letter-spacing:-.018em;margin:4px 0 8px}
#ob .q.solo>.hint{font-size:16px}
#ob details.more{margin:-4px 0 12px;color:var(--fg2);font-size:15px}#ob details.more summary{cursor:pointer;color:var(--fg);text-decoration:underline;text-underline-offset:3px;list-style:none;display:inline-block;min-height:32px;line-height:32px}#ob details.more summary::-webkit-details-marker{display:none}#ob details.more>div{margin-top:4px;line-height:1.5}
#ob .nav.slnav{flex-wrap:wrap}#ob .nav.slnav .btn{flex:1 1 0}#ob .nav.slnav .btn.pri{flex:2 1 0}#ob .nav.slnav .btn.skip{flex:0 0 auto;background:none!important;border-color:transparent!important;color:var(--fg2);margin-right:auto;padding-inline:8px}#ob .nav.slnav .btn.back{flex:1 1 0;font-size:inherit!important;padding:0 12px}
#ob .swh{flex:1 1 100%;margin:0 0 2px;text-align:center;font-size:13px;color:var(--fg3);pointer-events:none}
#ob .swh.first{color:var(--fg);font-weight:600;font-size:14px;animation:obnudge 1.6s ease-in-out .6s 3}
@keyframes obnudge{0%,100%{transform:none}40%{transform:translateX(-10px)}60%{transform:translateX(4px)}}
#ob .swpad{height:28px}
@media(min-width:700px) and (min-height:700px){#ob .w.slide{padding-top:max(28px,9vh)}}
#ob .nav .btn.back{flex:0 0 52px;font-size:22px!important;padding:0}
#ob .lead{font-size:19px;line-height:1.45;margin:4px 0 16px}
@media(max-width:520px){#ob .modes{grid-template-columns:1fr}#ob h1{font-size:30px}#ob .w{padding-left:16px;padding-right:16px}#ob .q{padding:16px;border-radius:20px}}
@media(prefers-reduced-motion:reduce){#ob *{animation:none!important;transition:none!important}}
@media(prefers-reduced-transparency:reduce){#ob .q,#ob .nav,#ob .mode{-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--s2)}}
`;


function addSubjects(list,src,replaceAll){
  for(const n of list){const ex=P.subjects.find(x=>x.name.toLowerCase()===n.name.toLowerCase());
    if(ex){if(replaceAll&&(!ex.chapters||!ex.chapters.length)){ex.chapters=n.chapters;ex.type=n.type}(ex.src=ex.src||[]).includes(src)||ex.src.push(src);continue}
    P.subjects.push(Object.assign({},n,{src:[src]}))}}
function dropSrc(src){P.subjects=P.subjects.filter(s=>{if(!s.src||!s.src.includes(src))return true;s.src=s.src.filter(x=>x!==src);return s.src.length>0||(s.chapters&&s.chapters.length&&false)})}

/* ---------- rendu des questions ---------- */
function setA(id,v){A[id]=v;save()}
function save(){try{sessionStorage.setItem('ob_draft',JSON.stringify({A,P,step}))}catch(e){}}
/* choix unique seul sur sa page : on passe à la suivante tout seul */
function autoNext(q){if(EDIT||q.id==='1.2')return;const sl=slides().find(s=>s.key===step);if(!sl||sl.qs.length!==1||sl.qs[0]!==q)return;
  setTimeout(()=>{if(step===q.id&&NAV.next)NAV.next('auto')},280)}
function chip(label,on,fn){return $h('button',{class:'opt',type:'button','aria-pressed':String(!!on),onclick:fn},label)}
function more(txt,label){return $h('details',{class:'more'},$h('summary',{},label||'En savoir plus'),$h('div',{},txt))}
function renderQ(q,solo){
  const box=$h('div',{class:solo?'q solo':'q'},$h(solo?'h2':'div',{class:'qt'},q.t),q.hint?$h('p',{class:'hint'},q.hint):null,q.more?more(q.more):null);
  const body=$h('div');box.append(body);
  const redraw=()=>{body.replaceChildren(...build(q,redraw))};redraw();return box}
function build(q,redraw){
  const id=q.id,out=[];
  if(q.type==='text'){out.push($h('input',{type:'text',placeholder:q.ph||'',value:A[id]||'',maxlength:80,oninput:e=>setA(id,e.target.value)}));return out}
  if(q.type==='single'){const wrap=$h('div',{class:'opts'});
    if(q.def&&A[id]==null)A[id]=q.def;
    for(const o of q.opts)wrap.append(chip(o,A[id]===o,()=>{setA(id,o);redraw();if(id==='1.2'||id==='1.3')save();autoNext(q)}));
    out.push(wrap);
    if(id==='1.2'&&under15())out.push($h('div',{class:'warn'},'Moins de 15 ans : parles-en à un parent ou à un adulte de confiance. L’appli fonctionne entièrement sur ton appareil, sans IA ni fonction en ligne.'));
    if(id==='1.2'&&A[id]==='15 à 17 ans')out.push($h('div',{class:'warn'},'L’IA est réservée aux 18 ans et plus : elle sera cachée. Tout le reste fonctionne.'));
    return out}
  if(q.type==='routines'){const PR=window.ROUTINE_PRESETS||{},cur=Array.isArray(A[id])?A[id]:(A[id]=[]);const nm=r=>typeof r==='string'?r:r.name;
    const has=n=>cur.some(r=>nm(r)===n);
    const wrap=$h('div',{class:'opts'});
    for(const o of q.opts)wrap.append(chip(o,has(o),()=>{const a=A[id]||[];setA(id,has(o)?a.filter(r=>nm(r)!==o):[...a,{name:o,time:(PR[o]||[''])[0]}]);redraw()}));
    out.push(wrap);
    const list=$h('div',{class:'rtprev'});
    cur.forEach((r,i)=>{const n=nm(r),p=PR[n]||['',['Faire : '+n]];const t=(typeof r==='object'&&r.time)||p[0]||'';
      list.append($h('div',{class:'rtrow'},$h('div',{class:'rtt'},$h('b',{},n),$h('span',{class:'mu'},' · '+p[1].join(', '))),
        $h('input',{type:'time',value:t,'aria-label':'Heure de '+n,onchange:e=>{const a=A[id].slice();a[i]=Object.assign({},typeof a[i]==='string'?{name:a[i]}:a[i],{time:e.target.value});setA(id,a)}}),
        $h('button',{class:'btn',type:'button','aria-label':'Retirer '+n,onclick:()=>{setA(id,A[id].filter((_,j)=>j!==i));redraw()}},'×')))});
    if(cur.length)out.push(list);
    const inp=$h('input',{type:'text',placeholder:'Créer ma routine (ex. relire mes fiches)'});
    const add=()=>{const v=inp.value.trim();if(!v||has(v))return;setA(id,[...(A[id]||[]),{name:v,time:''}]);redraw()};
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add()}});
    out.push($h('div',{class:'row'},inp,$h('button',{class:'btn',type:'button',onclick:add},'Ajouter')));
    return out}
  if(q.type==='sportdays'){const v=A[id]&&typeof A[id]==='object'?A[id]:(A[id]={days:[],time:'18:00'});
    const wrap=$h('div',{class:'opts'});
    DAYS_ORDER.forEach((d,i)=>{const wd=(i+1)%7;wrap.append(chip(d,v.days.includes(wd),()=>{v.days=v.days.includes(wd)?v.days.filter(x=>x!==wd):[...v.days,wd];setA(id,Object.assign({},v));redraw()}))});
    out.push(wrap,$h('label',{class:'row',style:'margin-top:12px;gap:10px;align-items:center'},'Heure',$h('input',{type:'time',value:v.time||'18:00',onchange:e=>{v.time=e.target.value;setA(id,Object.assign({},v))}})));
    return out}
  if(q.type==='multi'){const opts=q.optsFn?q.optsFn():q.opts,cur=A[id]||(q.def?[...q.def]:[]);A[id]=cur;
    const wrap=$h('div',{class:'opts'});
    for(const o of opts)wrap.append(chip(o,cur.includes(o),()=>{let a=A[id]||[];
      if(a.includes(o))a=a.filter(x=>x!==o);else{if(q.exclusive===o)a=[o];else{a=a.filter(x=>x!==q.exclusive);if(!q.max||a.length<q.max)a=[...a,o]}}
      setA(id,a);redraw()}));
    out.push(wrap);
    if(q.other)out.push($h('div',{class:'row'},$h('input',{type:'text',placeholder:'Autre (texte libre)',onchange:e=>{const v=e.target.value.trim();if(v){setA(id,[...(A[id]||[]),v]);e.target.value='';redraw()}}})));
    return out}
  if(q.type==='num2'||q.type==='time2'){const v=A[id]||(A[id]=Object.fromEntries(q.fields.map(f=>[f[0],f[2]])));
    out.push($h('div',{class:'row'},q.fields.map(f=>$h('label',{},f[1]+' ',$h('input',{type:q.type==='num2'?'number':'time',min:0,max:q.type==='num2'?10:null,step:q.type==='num2'?.5:null,value:v[f[0]],style:'width:'+(q.type==='num2'?'80px':'130px'),oninput:e=>{v[f[0]]=e.target.value;save()}})))));return out}
  if(q.type==='exam'){const v=A[id]||(A[id]={name:'',date:''});
    out.push($h('div',{class:'row'},$h('input',{type:'text',placeholder:'Nom (ex. partiels, bac, concours)',value:v.name,oninput:e=>{v.name=e.target.value;save()}})),
      $h('div',{class:'row'},$h('label',{},'Date ',$h('input',{type:'date',value:v.date,onchange:e=>{v.date=e.target.value;save()}})),$h('span',{class:'mu'},'Laisse vide si tu ne la connais pas encore.')));return out}
  if(q.type==='list'){const rows=A[id]||(A[id]=[]);
    rows.forEach((r,i)=>{const line=$h('div',{class:'row'});
      for(const[k,lab,o]of q.fields){let el;
        if(o.days)el=$h('select',{onchange:e=>{r[k]=e.target.value;save()}},$h('option',{value:''},lab),DAYS_ORDER.map(d=>$h('option',{value:DAYS.indexOf(d),selected:String(r[k])===String(DAYS.indexOf(d))},d)));
        else if(o.subj){const L=(P.subjects||[]).map(x=>x.name).filter(Boolean);el=$h('select',{onchange:e=>{r[k]=e.target.value;save()},title:lab},$h('option',{value:''},L.length?'Matière (facultatif)':'Aucune matière'),L.map(n=>$h('option',{value:n,selected:r[k]===n},n)))}
        else if(o.lbl)el=$h('label',{class:'mu',style:'display:inline-flex;align-items:center;gap:6px'},lab+' ',$h('input',{type:o.type,value:r[k]||'',onchange:e=>{r[k]=e.target.value;save()}}))
        else if(o.sel&&o.def){if(!r[k])r[k]=o.def;el=$h('label',{class:'mu',style:'display:inline-flex;flex-direction:column;gap:2px;font-size:12px'},lab,$h('select',{onchange:e=>{r[k]=e.target.value;save()}},o.sel.map(s=>$h('option',{value:s,selected:r[k]===s},s))))}
        else if(o.sel)el=$h('select',{onchange:e=>{r[k]=e.target.value;save()}},$h('option',{value:''},lab),o.sel.map(s=>$h('option',{value:s,selected:r[k]===s},s)));
        else el=$h('input',{type:o.type||'text',placeholder:o.ph||lab,title:lab,value:r[k]||'',style:o.type?'':'flex:1;min-width:140px',oninput:e=>{r[k]=e.target.value;save()}});
        line.append(el)}
      line.append($h('button',{class:'btn',type:'button',onclick:()=>{rows.splice(i,1);save();redraw()},'aria-label':'Retirer'},'×'));out.push(line)});
    if(rows.length<(q.max||10))out.push($h('button',{class:'btn',type:'button',onclick:()=>{rows.push({});save();redraw()}},'+ Ajouter'));return out}
  if(q.type==='edt'){if(window.EDT_Q)return window.EDT_Q({A,id,P,save});out.push($h('p',{class:'mu'},'Tu pourras créer ton emploi du temps dans Calendrier, Emploi du temps.'));return out}
  if(q.type==='vac'){if(!window.VAC)return out;if(!A['4.7v']||typeof A['4.7v']!=='object')A['4.7v']=window.VAC.fromAnswers(A);
    out.push(window.VAC.editor(A['4.7v'],v=>{A['4.7']=window.VAC.toList(v);save()}));return out}
  if(q.type==='remind'){const v=A[id]||(A[id]={on:true,time:'09:00',before:3});
    out.push($h('div',{class:'opts'},chip('Oui',v.on,()=>{v.on=true;save();redraw()}),chip('Non',!v.on,()=>{v.on=false;save();redraw()})));
    if(v.on)out.push($h('div',{class:'row'},$h('label',{},'Heure ',$h('input',{type:'time',value:v.time,onchange:e=>{v.time=e.target.value;save()}})),$h('label',{},'Jours avant une échéance ',$h('input',{type:'number',min:0,max:30,value:v.before,style:'width:70px',onchange:e=>{v.before=e.target.value;save()}}))),
      $h('p',{class:'hint'},'Un rappel ne s’affiche que si l’appli est ouverte : une page fermée ne peut pas envoyer de notification.'));return out}
  if(q.type==='theme'){if(!A['8.1'])A['8.1']='Sombre';if(A['8.1auto']==null)A['8.1auto']=true;const t=A['8.1'];
    if(window.THEMES){const curT=A['8.1theme']||'';
      const G=window.THEME_GROUPS||[['','Thèmes']];const tws=[];G.forEach(([gk,gn])=>{const L=window.THEMES.filter(t=>!gk||t[5]===gk);if(!L.length)return;const tw=$h('div',{class:'opts thm'});L.forEach(([n,th,bg,ac,fx])=>tw.append($h('button',{class:'opt thc',type:'button','aria-pressed':String(curT===n),onclick:()=>{setA('8.1theme',n);setA('8.1',th==='dark'?'Sombre':'Clair');setA('8.1b',ac);setA('8.1c',bg);setA('8.1fx',Object.assign({},fx));redraw()}},[$h('span',{class:'thsw',style:'background:'+(bg==='Noir'?'#000':bg)+';box-shadow:inset 0 0 0 1px rgba(128,128,128,.35)'},[$h('span',{style:'background:'+ac})]),n])));tws.push($h('p',{class:'hint',style:'margin:10px 0 4px;font-size:12px'},gn),tw)});
      tws.push($h('div',{class:'opts',style:'margin-top:8px'},[chip('Suivre le mode clair ou sombre de l’appareil',!!A['8.1auto'],()=>{setA('8.1auto',!A['8.1auto']);redraw()})]),$h('p',{class:'hint',style:'font-size:12px;margin-top:4px'},'Chaque thème a son jumeau (Noir et Blanc, Nuit rose et Rose…). Avec cette option, l’appli passe de l’un à l’autre selon ton appareil.'));out.push($h('p',{class:'hint'},'Thèmes prêts'),...tws,$h('p',{class:'hint',style:'margin-top:12px'},'Couleur d’accent')) }
    const wrap=$h('div',{class:'opts'});
    for(const[n,c]of Object.entries(window.ACCENTS))wrap.append($h('button',{class:'sw',type:'button',style:'background:'+c,title:n,'aria-label':n,'aria-pressed':String((A['8.1b']||'blanc')===n),onclick:()=>{setA('8.1b',n);redraw()}}));
    wrap.append($h('input',{type:'color',value:/^#/.test(A['8.1b']||'')?A['8.1b']:'#f5f5f7',onchange:e=>{setA('8.1b',e.target.value);redraw()},title:'Couleur libre'}));
    out.push($h('p',{class:'hint',style:'margin-top:12px'},'Couleur d’accent'),wrap);
    const fxd=Object.assign({bg:'',ink:'',ac:''},A['8.1fx']||{}),fxw=$h('div',{class:'opts'});
    [['bg','Fond'],['ink','Plis'],['ac','Reflet']].forEach(([k,l])=>{const base=(window.__fxBase&&window.__fxBase()||{})[k]||{bg:'#000000',ink:'#111111',ac:'#222222'}[k];
      fxw.append($h('label',{class:'fxl'},[l,$h('input',{type:'color',value:fxd[k]||base,'aria-label':l+' du fond animé',onchange:e=>{const v=Object.assign({},A['8.1fx']||{});v[k]=e.target.value;setA('8.1fx',v);redraw()}})]))});
    if(A['8.1fx']&&Object.keys(A['8.1fx']).length)fxw.append($h('button',{class:'btn sm',type:'button',onclick:()=>{setA('8.1fx',null);redraw()}},'Réinitialiser'));
    out.push($h('p',{class:'hint',style:'margin-top:12px'},'Couleurs personnalisées du fond animé (fond, plis, reflet)'),fxw);
    if(!A['8.1'])A['8.1']='Sombre';
    if(window.__prevHTML&&window.__prevApply){const pv=$h('div',{class:'obprev'});pv.innerHTML=window.__prevHTML();
      const acc=A['8.1b'],th={'Sombre':'dark','Clair':'light','Suivre l’appareil':'auto'}[A['8.1']]||'dark';
      setTimeout(()=>window.__prevApply({theme:th,accent:/^#/.test(acc||'')?acc:(window.ACCENTS[acc||'blanc']||'#f5f5f7'),bg:A['8.1c']||((A['8.1']||'Sombre')==='Sombre'?'Noir':''),fx:Object.assign({},A['8.1fx']||{})},pv),0);
      out.unshift($h('p',{class:'hint'},'Aperçu : rien n’est appliqué avant la fin du questionnaire.'),pv)}
    return out}
  /* --- types spéciaux : niveau, filière, matières, types, programme --- */
  if(q.type==='level'){
    const grp=sitKey(),rel=CURSUS.filter(c=>c.g.includes(grp)),oth=CURSUS.filter(c=>!rel.includes(c));
    const pick=c=>chip(c.label,P.cursusId===c.id,()=>{P.cursusId=c.id;P.year=null;P.levelId=null;P.filiereId=null;dropSrc('sante');dropSrc('preset');A['2.1']=c.years.length?'':c.label;save();redraw()});
    if(rel.length){out.push($h('div',{class:'opts'},rel.map(pick)))}
    if(oth.length){out.push($h('p',{class:'hint',style:'margin-top:14px'},rel.length?'Tous les autres cursus :':'Choisis ton cursus :'),$h('div',{class:'opts',style:'margin-top:0'},oth.map(pick)))}
    const c=CURSUS.find(x=>x.id===P.cursusId);
    if(c&&c.years.length){out.push($h('p',{class:'hint',style:'margin-top:16px'},'Quelle année ?'),
      $h('div',{class:'opts',style:'margin-top:0'},c.years.map(y=>chip(y,P.year===y,()=>{P.year=y;A['2.1']=c.label+' · '+y;P.levelId=presetFor(c,y);P.filiereId=null;
        const sa=santeSubjects(c,y);if(sa){dropSrc('sante');addSubjects(sa.map(x=>({name:x[0],type:x[1],chapters:[]})),'sante')}else dropSrc('sante');
        save();redraw()}))))}
    if(c&&!c.years.length)out.push($h('input',{type:'text',placeholder:'Ton cursus (ex. formation de pilote, concours de la fonction publique…)',value:A['2.1']||'',style:'margin-top:12px',oninput:e=>{A['2.1']=e.target.value;save()}}));
    return out}
  if(q.type==='filiere'){const L=P.levelId&&PROG[P.levelId];
    {const first=L?[P.levelId]:[],order=first.concat(Object.keys(PROG).filter(k=>!first.includes(k)));
     out.push($h('p',{class:'hint'},'Un parcours type remplit des matières et des chapitres déjà prêts.'));
     out.push($h('input',{type:'text',placeholder:'Rechercher un parcours (maths, droit, biologie…)',value:P.fq||'',oninput:e=>{P.fq=e.target.value;drawFil()}}));
     const fwrap=$h('div',{});out.push(fwrap);
     const drawFil=()=>{const f=(P.fq||'').toLowerCase();fwrap.replaceChildren(...order.flatMap(k=>{const Lk=PROG[k],fl=Lk.filieres.filter(x=>!f||x.label.toLowerCase().includes(f)||(Lk.label||'').toLowerCase().includes(f));if(!fl.length)return[];
       return[$h('p',{class:'hint',style:'margin:12px 0 4px'},Lk.label||k),$h('div',{class:'opts',style:'flex-direction:column;margin-top:0'},fl.map(x=>chip(x.label,P.filiereId===x.id,()=>{P.levelId=k;P.filiereId=x.id;A['2.2']=x.label;dropSrc('preset');addSubjects(x.subjects.map(s=>({name:s[0],type:s[1],chapters:s[2].split('|')})),'preset',true);save();redraw()})))]}))};
     drawFil()}
    out.push($h('p',{class:'hint',style:'margin-top:16px'},'Domaines : choisis-en un ou plusieurs.'));
    out.push($h('input',{type:'text',placeholder:'Rechercher un domaine (droit, physique, sociologie…)',value:P.domq||'',oninput:e=>{P.domq=e.target.value;const p=e.target.selectionStart;drawDom();}}));
    const dwrap=$h('div',{class:'opts'});out.push(dwrap);
    let drawDom=()=>{const f=(P.domq||'').toLowerCase();dwrap.replaceChildren(...DOMAINES.filter(d=>!f||d.label.toLowerCase().includes(f)).map(d=>chip(d.label,(P.domains||[]).includes(d.id),()=>{
      const cur=P.domains||(P.domains=[]);
      if(cur.includes(d.id)){P.domains=cur.filter(x=>x!==d.id);dropSrc('dom:'+d.id)}else{cur.push(d.id);if(d.id!=='langvivantes')addSubjects(d.subs.map(x=>({name:x[0],type:x[1],chapters:[]})),'dom:'+d.id)}
      save();drawDom();const sl=document.getElementById('obsubj');if(sl)sl.dispatchEvent(new Event('obrefresh'))})))};
    const lwrap=$h('div',{});
    const drawLang=()=>{const D=DOMAINES.find(x=>x.id==='langvivantes');if(!D||!(P.domains||[]).includes('langvivantes')){lwrap.replaceChildren();return}
      const on=n=>P.subjects.some(x=>x.name===n);
      lwrap.replaceChildren($h('p',{class:'hint',style:'margin-top:12px'},'Quelles langues ?'),$h('div',{class:'opts'},D.subs.map(([n])=>chip(n,on(n),()=>{if(on(n))P.subjects=P.subjects.filter(x=>x.name!==n);else addSubjects([{name:n,type:'lang',chapters:[]}],'dom:langvivantes');save();drawLang()}))))};
    {const d0=drawDom;drawDom=()=>{d0();drawLang()}}
    drawDom();out.push(lwrap);
    out.push($h('div',{class:'row',style:'margin-top:12px'},$h('input',{type:'text',placeholder:'Autre domaine (texte libre)',onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();const v=e.target.value.trim();if(v){addSubjects([{name:v,type:'autre',chapters:[]}],'free');e.target.value='';save();redraw()}}}})));
    out.push($h('p',{class:'hint'},'Les matières proposées pour un domaine sont génériques : modifie-les à l’étape suivante. Elles n’ont pas de chapitres (tu les ajoutes, l’IA les propose ou tu colles ta liste).'));
    {const pt=out.splice(0,3);out.push($h('details',{style:'margin-top:16px'},$h('summary',{class:'hint',style:'cursor:pointer'},'Parcours types (facultatif)'),...pt))}
    return out}
  if(q.type==='subjcol'){
    P.subjects.forEach((s,i)=>{if(!s.col)s.col=window.COLS[i%window.COLS.length];
      out.push($h('div',{class:'sub'},$h('input',{type:'color',value:s.col,'aria-label':'Couleur de '+s.name,oninput:e=>{s.col=e.target.value;save()}}),$h('span',{style:'flex:1'},s.name)))});
    return out}
  if(q.type==='subjects'){
    P.subjects.forEach((s,i)=>{out.push($h('div',{class:'sub'},(()=>{const b=$h('button',{class:'btn obic',type:'button',title:'Choisir l’icône','aria-label':'Choisir l’icône de '+s.name,onclick:async()=>{if(!window.iconPick)return;const v=await iconPick(s.icon||iconGuess(s.name),'Icône de « '+s.name+' »');if(v){s.icon=v;save();redraw()}}});b.innerHTML=window.iconSvg?iconSvg(s.icon||iconGuess(s.name),20):'';return b})(),$h('input',{type:'text',value:s.name,maxlength:60,oninput:e=>{s.name=e.target.value;save()}}),
      $h('input',{type:'color',class:'obcol',value:s.col||(s.col=window.COLS[i%window.COLS.length]),title:'Couleur','aria-label':'Couleur de '+s.name,oninput:e=>{s.col=e.target.value;save()}}),
      $h('button',{class:'btn mu',type:'button','aria-expanded':String(!!s._open),onclick:()=>{s._open=!s._open;redraw()}},s.chapters&&s.chapters.length?s.chapters.length+' chap.':'Chapitres'),
      $h('button',{class:'btn',type:'button','aria-label':'Retirer',onclick:()=>{P.subjects.splice(i,1);save();redraw()}},'×')));
      if(s._open)out.push($h('textarea',{class:'subchap',placeholder:'Colle ou écris les chapitres de '+s.name+', un par ligne',oninput:e=>{s.chapters=cleanChaps(e.target.value);s._own=1;save()}},(s.chapters||[]).join('\n')))});
    const inp=$h('input',{type:'text',placeholder:'+ Ajouter une matière',maxlength:60,onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();add()}}});
    const add=()=>{const v=inp.value.trim();if(!v)return;if(P.subjects.some(s=>s.name.toLowerCase()===v.toLowerCase()))return;P.subjects.push({name:v,type:'autre',chapters:[]});save();redraw()};
    out.push($h('div',{class:'row'},inp,$h('button',{class:'btn',type:'button',onclick:add},'Ajouter')));
    out.push($h('p',{class:'hint'},'Touche « Chapitres » pour coller la liste d’une matière (un par ligne). Tu peux aussi le faire plus tard.'));return out}
  if(q.type==='subjexo'){const v=A[id]||(A[id]={});const def=({'1 jour':1,'2 jours':2,'3 jours':3,'4 jours':4,'5 jours':5,'Tous les jours':7}[A['2.10b']])||2;
    const O=[[0,'Aucun'],[1,'1 jour'],[2,'2 jours'],[3,'3 jours'],[4,'4 jours'],[5,'5 jours'],[7,'Tous les jours']];
    P.subjects.filter(s=>!s.parent).forEach(s=>{if(v[s.name]==null)v[s.name]=def;out.push($h('div',{class:'sub'},$h('b',{style:'min-width:140px'},s.name),
      $h('select',{'aria-label':'Exercices par semaine : '+s.name,onchange:e=>{v[s.name]=+e.target.value;save()}},O.map(o=>$h('option',{value:o[0],selected:+v[s.name]===o[0]},o[1])))))});save();return out}
  if(q.type==='subjrole'){const prec=/^Par matières précises/.test(A['2.3b']||'');
    const DISC=['Mathématiques','Informatique','Physique','Chimie','Économie','Gestion','Droit','Langues','Lettres','Histoire-géographie','Biologie','Médecine','Philosophie','Arts'];
    const dl=$h('datalist',{id:'obdisc'},DISC.map(d=>$h('option',{value:d})));out.push(dl);
    P.subjects.forEach(s=>{const others=P.subjects.filter(o=>o!==s&&!o.parent);
      const sel=$h('select',{style:'width:190px;flex:none','aria-label':'Rôle de '+s.name,onchange:e=>{s.parent=e.target.value||'';save();redraw()}},$h('option',{value:''},'Matière'),others.map(o=>$h('option',{value:o.name,selected:s.parent===o.name},'Chapitre de '+o.name)));
      const row=$h('div',{class:'sub',style:'flex-wrap:wrap;gap:8px'},$h('b',{style:'min-width:140px'},s.name),sel);
      if(!s.parent&&(prec||s.group))row.append($h('input',{type:'text',list:'obdisc',placeholder:'Discipline (facultatif)',value:s.group||'','aria-label':'Discipline de '+s.name,style:'flex:1;min-width:150px',oninput:e=>{s.group=e.target.value.trim().slice(0,40);save()}}));
      out.push(row)});return out}
  if(q.type==='subjtypes'){P.subjects.forEach(s=>{if(!s.parent&&(!s.type||s.type==='autre'))s._askType=1});P.subjects.filter(s=>!s.parent&&s._askType).forEach(s=>out.push($h('div',{class:'sub'},$h('b',{style:'min-width:140px'},s.name),
      $h('select',{onchange:e=>{s.type=e.target.value;save()}},TYPES.map(t=>$h('option',{value:t[0],selected:s.type===t[0]},t[1]))))));return out}
  if(q.type==='program'){
    const hasCat=P.subjects.some(s=>s.chapters&&s.chapters.length);
    const opts=[];
    if(hasCat)opts.push('Utiliser le programme type de ma filière');
    if(!minor()&&P.wantAI!=='non')opts.push('Laisser l’IA le proposer (18 ans et plus, clé Gemini)');
    opts.push('Coller ma liste de chapitres','Commencer vide, j’ajoute moi-même');
    if(A[id]==null)A[id]=hasCat?opts[0]:'Commencer vide, j’ajoute moi-même';
    out.push($h('div',{class:'opts',style:'flex-direction:column'},opts.map(o=>chip(o,A[id]===o,()=>{setA(id,o);redraw()}))));
    if(A[id]&&A[id].startsWith('Laisser'))out.push($h('p',{class:'hint'},'L’IA proposera les chapitres à la fin, quand tu auras connecté ta clé. Sans clé, tes matières resteront vides.'));
    if(A[id]==='Coller ma liste de chapitres'){out.push($h('p',{class:'hint'},'Une ligne par chapitre. Pour chaque matière, écris son nom suivi de « : » sur une ligne, puis ses chapitres. Ou bien écris « Matière | Chapitre » sur chaque ligne.'),
      $h('textarea',{placeholder:'Maths :\nSuites\nLimites\nPhysique :\nMécanique',oninput:e=>{P.pasted=e.target.value;save()}},P.pasted||''))}
    return out}
  return out}

/* « Coller ma liste » : analyse du texte */
function cleanChap(l){return l.trim().replace(/^[-–•*·]\s*/,'').replace(/^(chapitre|chap\.?|ch\.?|th[eè]me|partie|unit[eé])\s*\d+\s*[:.)\-–]?\s*/i,'').replace(/^\d{1,2}\s*[.)\-–:]\s+/,'').trim()}
function cleanChaps(t){return String(t||'').split('\n').map(cleanChap).filter(Boolean)}
function parsePasted(txt){const bySub={};let cur='';
  const known=(P.subjects||[]).map(s=>s.name.toLowerCase());
  for(let l of String(txt||'').split('\n')){l=l.trim();if(!l)continue;
    if(l.includes('|')){const[a,...b]=l.split('|');(bySub[a.trim()]=bySub[a.trim()]||[]).push(cleanChap(b.join('|')));continue}
    const bare=l.replace(/[:：]\s*$/,'').trim();
    if(/[:：]\s*$/.test(l)||known.includes(bare.toLowerCase())){cur=bare;bySub[cur]=bySub[cur]||[];continue}
    const c=cleanChap(l);if(!c)continue;
    if(!cur){cur='Mes chapitres';bySub[cur]=[]}
    bySub[cur].push(c)}
  return bySub}
function finalizeSubjects(){
  const m=A['2.7'];
  if(m==='Coller ma liste de chapitres'){const pp=parsePasted(P.pasted);
    for(const s of P.subjects){const key=Object.keys(pp).find(k=>k.toLowerCase()===s.name.toLowerCase());if(key)s.chapters=pp[key];else if(!s._own)s.chapters=[]}
    for(const k of Object.keys(pp))if(!P.subjects.some(s=>s.name.toLowerCase()===k.toLowerCase()))P.subjects.push({name:k,type:'autre',chapters:pp[k]})}
  else if(m!=='Utiliser le programme type de ma filière'&&!EDIT)P.subjects.forEach(s=>{if(!s._own)s.chapters=[]});
  if(m==='Coller ma liste de chapitres')P.subjects.forEach(s=>{if(s._own&&!s.chapters.length)s._own=0});
  if(P.mode==='S'||!A['2.4'])P.subjects.forEach(s=>{s.type=s.type||'autre'});
  P.subjects.forEach(s=>{delete s._askType;delete s._open});
  deriveAnswers()}
/* Réponses déduites des autres (questions fusionnées ou retirées du parcours) */
function deriveAnswers(){
  if(A['3.1']==='Passer un concours')A['1.7']='Oui';else if(A['1.7']==null)A['1.7']='Non';
  if(Array.isArray(A['4.5']))A['2.10e']=A['4.5'].filter(x=>x!=='Aucun');
  const t=A['4.3']||{};if(t.sleep)A['6.5']=t.sleep;if(t.wake)A['6.6']=t.wake;
  if(A['10.1']==null&&P.storage==='drive')A['10.1']='Chaque mois'}

/* ---------- écrans ---------- */
function shell(...kids){NAV={};root.classList.remove('intro');root.replaceChildren($h('div',{class:'w'},...kids));root.scrollTop=0;root.firstChild.classList.add('from-r')}
let introBrain=null;
function stopIntro(){try{introBrain&&introBrain.destroy&&introBrain.destroy()}catch(e){}introBrain=null}
function intro(){
  const dark=matchMedia('(prefers-color-scheme: dark)').matches;
  const host=$h('div',{class:'ibrain',role:'button',tabindex:'0','aria-label':'Appuie sur le cerveau pour commencer'});
  const go=()=>{stopIntro();storageChoice()};
  host.addEventListener('click',go);host.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}});
  shell($h('h1',{class:'ihead'},'Bienvenue dans Neuronly'),host,
    $h('p',{class:'mu ihint'},'Appuie sur le cerveau pour commencer'),
    window.driveEnabled&&driveEnabled()?$h('div',{class:'igoogle'},$h('button',{class:'btn',type:'button',onclick:()=>{restoreDrive()}},'Se connecter avec Google'),$h('div',{class:'mu',id:'obrmsg',role:'status'},'Tu as déjà un espace sauvegardé sur Google Drive ? Reconnecte-toi pour le retrouver.')):null,
    $h('p',{class:'mu',style:'text-align:center'},$h('a',{href:'confidentialite.html',target:'_blank'},'Confidentialité')));
  root.classList.add('intro');
  const t0=Date.now(),w=setInterval(()=>{
    if(document.getElementById('brainintro')){if(!host.isConnected)clearInterval(w);return}   /* l'intro joue encore, ou son cerveau sert d'accueil */
    if(window.BrainViz&&window.THREE){clearInterval(w);if(!host.isConnected)return;
      Promise.resolve(BrainViz.mountBrain(host,{dataUrl:'lib/points.bin',theme:dark?'dark':'light',colors:dark?{etudes:'#f5f5f7',perso:'#c7c7cc',pro:'#8e8e93',centre:'#636366',hypophyse:'#f5f5f7'}:{etudes:'#1c1c1e',perso:'#3a3a3c',pro:'#636366',centre:'#8e8e93',hypophyse:'#1c1c1e'},fit:true,autoRotate:true,highlightOnClick:false})).then(b=>{if(!host.isConnected){try{b.destroy()}catch(e){}return}introBrain=b}).catch(()=>{host.append($h('span',{class:'mu'},'Touche ici pour commencer'))})}
    else if(Date.now()-t0>6000){clearInterval(w);host.append($h('span',{class:'mu'},'Touche ici pour commencer'))}},60)}
function storageChoice(){
  const pick=v=>{P.storage=v;try{localStorage.setItem('espace_storage',v)}catch(e){}save();aiChoice()};
  const on=window.driveEnabled&&window.driveEnabled();
  shell($h('h1',{},'Où garder tes données ?'),
   $h('p',{class:'lead mu'},'Une sauvegarde te permet de tout retrouver, même après avoir vidé ton navigateur.'),
   $h('div',{class:'modes'},
     $h('button',{class:'mode pri',onclick:()=>pick('drive')},$h('b',{},'Avec Google Drive'),$h('span',{},on?'Une copie privée, sur tous tes appareils.':'Bientôt disponible. En attendant, tout reste ici.')),
     $h('button',{class:'mode',onclick:()=>pick('local')},$h('b',{},'Sur cet appareil'),$h('span',{},'Sans compte. Tu exportes un fichier quand tu veux.'))),
   more($h('div',{},
     $h('p',{},'Sans sauvegarde, tout reste dans ce navigateur : si tu effaces l’historique ou les données du site, tout disparaît, et rien n’est partagé entre tes appareils.'),
     $h('p',{},'Avec Google Drive, la copie est rangée dans un dossier privé de ton Drive. Tu choisis à la fin du questionnaire de te connecter ou non. Proposé à partir de 15 ans.'),
     $h('p',{},'Tu peux changer d’avis plus tard dans « Mon compte ». ',$h('a',{href:'confidentialite.html',target:'_blank'},'Confidentialité')))),
   $h('div',{class:'nav'},$h('button',{class:'btn',onclick:intro},'‹ Retour')))}
function aiChoice(){
  const pick=v=>{P.wantAI=v;save();if(v==='oui')aiKeyEarly();else welcome()};
  shell($h('h1',{},'Une IA pour t’aider ?'),
   $h('p',{class:'lead mu'},'Elle range tes matières, ton planning et crée des flashcards à partir de ce que tu lui racontes.'),
   $h('div',{class:'modes'},
     $h('button',{class:'mode pri',onclick:()=>pick('oui')},$h('b',{},'Oui, avec l’IA'),$h('span',{},'Clé Gemini gratuite, 18 ans et plus.')),
     $h('button',{class:'mode',onclick:()=>pick('non')},$h('b',{},'Non, sans IA'),$h('span',{},'Tout fonctionne aussi sans IA.'))),
   more($h('div',{},
     $h('p',{},'L’IA ne touche jamais au style du site (couleurs, thème, polices) : elle crée et organise seulement du contenu (matières, chapitres, planning, cartes).'),
     $h('p',{},'Avec « Oui », un guide pas à pas t’aide à créer ta clé. Sans IA, tu peux importer tes flashcards depuis un fichier texte, et activer l’IA plus tard dans Paramètres.'))),
   $h('div',{class:'nav'},$h('button',{class:'btn',onclick:storageChoice},'‹ Retour')))}
function welcome(){
  shell($h('h1',{},'Ton espace, à ta façon'),
   $h('p',{class:'lead mu'},'Quelques questions, une par page : on glisse pour avancer. L’appli se prépare ensuite pour toi.'),
   (P.storage==='drive'
     ?$h('div',{class:'ok'},$h('b',{},'Sauvegarde Google Drive. '),'Tu te connecteras à la fin, si tu veux.')
     :$h('div',{class:'warn'},$h('b',{},'Sans sauvegarde. '),'Pense à exporter un fichier de temps en temps.')),
   more(P.storage==='drive'
     ?'Tes données restent d’abord dans ton navigateur. Une fois connecté à Google, une copie privée est gardée dans un dossier caché de ton Drive que seule cette appli peut ouvrir. Il n’y a aucun serveur : nous ne recevons rien. On ne te demande ni nom de famille, ni école, ni ville.'
     :'Tout est gardé dans ton navigateur, sur cet appareil, sans compte ni serveur. Si tu vides l’historique, si tu changes d’appareil ou si Safari efface un site peu visité, tes données disparaissent. L’export se fait dans Paramètres, et tu peux activer la sauvegarde Google plus tard dans « Mon compte ».'),
   $h('div',{class:'modes'},
     $h('button',{class:'mode',onclick:()=>{P.mode='S';next(0)}},$h('b',{},'Version courte'),$h('span',{},'2 à 3 minutes. Le reste est réglé par défaut.')),
     $h('button',{class:'mode pri',onclick:()=>{P.mode='C';next(0)}},$h('b',{},'Version complète'),$h('span',{},'Rythme, routines, sommeil, apparence. Tout se passe.'))),
   $h('div',{class:'q',style:'margin-top:18px'},$h('b',{},'Tu as déjà un espace ? '),$h('span',{class:'mu'},'Restaure ta sauvegarde.'),
     $h('div',{class:'row',style:'margin-top:8px'},$h('label',{class:'btn'},'Restaurer un fichier',$h('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:restoreFile})),
       window.driveEnabled&&driveEnabled()?$h('button',{class:'btn',onclick:restoreDrive},'Restaurer depuis Google Drive'):null),$h('div',{class:'mu',id:'obrmsg'})),
   $h('p',{class:'mu',style:'margin-top:14px'},'Tout reste modifiable dans Paramètres. ',$h('a',{href:'confidentialite.html',target:'_blank'},'Confidentialité')))}
async function restoreFile(e){const f=e.target.files[0];if(!f)return;const m=document.getElementById('obrmsg');
  try{const o=JSON.parse(await f.text());const st=await window.restoreBackup(o);localStorage.setItem('espace_v1',JSON.stringify(st));location.reload()}
  catch(x){m.textContent='Fichier invalide : '+(x.message||'')}}
async function restoreDrive(){const m=document.getElementById('obrmsg');m.textContent='Connexion à Google…';
  try{await driveSignIn(true);const mm=driveMeta();mm.linked=true;localStorage.setItem('espace_drive',JSON.stringify(mm));const o=await drivePull();if(!o){m.textContent='Aucune sauvegarde trouvée dans ce compte Google.';return}driveRestoreApply(o)}
  catch(x){m.textContent=x.message||'Connexion impossible'}}
/* ---------- défilé : une question (ou un petit groupe) par page ---------- */
function slides(){const out=[];
  for(const t of steps())for(const q of visibleQs(t[0])){const l=out[out.length-1];
    if(l&&l.th===t&&q.g&&l.g===q.g)l.qs.push(q);else out.push({th:t,g:q.g,qs:[q],key:q.id})}
  return out}
const ordOf=id=>{const q=Q.find(x=>x.id===id);if(!q)return -1;return THEMES.findIndex(t=>t[0]===themeOf(q))*1000+Q.indexOf(q)};
let NAV={};
function slideIndex(S){if(step==='recap')return S.length;let i=S.findIndex(s=>s.qs.some(q=>q.id===step));
  if(i<0&&typeof step==='string'){const o=ordOf(step);i=S.findIndex(s=>ordOf(s.key)>o);if(i<0)i=S.length;i-=.5}
  return i}
/* compatibilité : next(i) = aller au début de la section i */
function next(i){const S=steps(),SL=slides();if(i>=S.length){step='recap';save();return recap()}
  const sl=SL.find(s=>s.th===S[i]);step=sl?sl.key:'recap';save();sl?page(1):recap()}
function go(d){const SL=slides(),i=slideIndex(SL);
  if(d>0){const j=Number.isInteger(i)?i+1:Math.ceil(i);if(j>=SL.length){step='recap';save();return recap()}step=SL[j].key}
  else{const j=Number.isInteger(i)?i-1:Math.floor(i);if(j<0)return EDIT?editMenu():welcome();step=SL[j].key}
  save();page(d)}
function canLeave(sl){if(sl.qs.some(q=>q.id==='1.2')&&!A['1.2'])return'Choisis ta tranche d’âge pour continuer : elle décide si l’IA est proposée.';return''}
const TOUCH=matchMedia('(pointer:coarse)').matches;
function page(dir){
  const SL=slides();let i=slideIndex(SL);
  if(!Number.isInteger(i)){i=Math.ceil(i);if(i>=SL.length)return recap();step=SL[i].key}
  const sl=SL[i],th=sl.th,S=steps(),solo=sl.qs.length===1;
  const err=$h('div',{class:'warn',role:'alert',hidden:true});
  const fwd=how=>{if(how!=='auto'&&Date.now()-(window.__obAuto||0)<900)return;if(how==='auto')window.__obAuto=Date.now();const m=canLeave(sl);if(m){err.textContent=m;err.hidden=false;if(how==='swipe')snap();return}go(1)};
  /* barre de progression : un segment par thème */
  const prog=()=>{const SL2=slides(),cur=SL2.findIndex(s=>s.key===sl.key),S2=steps();
    return $h('div',{class:'prog','aria-hidden':'true'},S2.map(t=>{const mine=SL2.filter(s=>s.th===t),done=mine.filter(s=>SL2.indexOf(s)<cur).length+(mine.some(s=>s.key===sl.key)?1:0);
      return $h('span',{class:'seg'},$h('i',{style:'width:'+Math.round(done/Math.max(1,mine.length)*100)+'%'}))}))};
  const mine=SL.filter(s=>s.th===th),pos=mine.indexOf(sl)+1;
  const head=$h('div',{class:'shead'},$h('span',{class:'step'},th[1]),$h('span',{class:'step'},pos+' / '+mine.length));
  const progBox=$h('div',{},prog());
  const content=$h('div');
  const draw=()=>{content.replaceChildren(...sl.qs.filter(q=>!q.show||q.show()||sl.qs.length===1).map(q=>renderQ(q,solo)));progBox.replaceChildren(prog())};draw();
  content.addEventListener('click',e=>{if(e.target.closest('button'))setTimeout(()=>{const y=root.scrollTop;err.hidden=true;draw();root.scrollTop=y},0)});
  const hint=$h('p',{class:'swh'+(i===0&&!EDIT?' first':'')},TOUCH?'Glisse vers la gauche pour continuer':'Flèches ← →, molette ou pavé tactile pour défiler');
  const nav=$h('div',{class:'nav slnav'},hint,
    EDIT?$h('button',{class:'btn skip',onclick:()=>{step='recap';save();recap()}},'Terminer'):$h('button',{class:'btn skip',onclick:()=>next(S.indexOf(th)+1)},'Passer'),
    $h('button',{class:'btn back','aria-label':EDIT?'Retour aux sections':'Page précédente',onclick:()=>EDIT&&pos===1?editMenu():go(-1)},'‹ Retour'),
    $h('button',{class:'btn pri',onclick:()=>fwd('btn')},'Continuer ›'));
  shell(head,progBox,content,err,$h('div',{class:'swpad'}));
  const w=root.querySelector('.w');w.classList.add('slide',dir<0?'from-l':'from-r');
  root.append(nav);NAV={next:fwd,prev:()=>go(-1)};bindSwipe()}
function snap(){const w=root.querySelector('.w');if(!w)return;w.style.transition='transform .25s cubic-bezier(.2,.7,.2,1),opacity .25s';w.style.transform='';w.style.opacity=''}
/* gestes : glisser au doigt, flèches du clavier, molette ou pavé tactile */
function hScroll(t){for(let e=t;e&&e!==root;e=e.parentElement){if(e.scrollWidth>e.clientWidth+2&&/auto|scroll/.test(getComputedStyle(e).overflowX))return true}return false}
function bindSwipe(){if(root._sw)return;root._sw=1;const el=root;
  let id=null,x0=0,y0=0,dx=0,drag=false,w=null;
  el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!NAV.next||e.target.closest('input,textarea,select,details,.noswipe')||hScroll(e.target))return;
    id=e.pointerId;x0=e.clientX;y0=e.clientY;dx=0;drag=false;w=el.querySelector('.w')});
  el.addEventListener('pointermove',e=>{if(e.pointerId!==id||!w)return;dx=e.clientX-x0;const dy=e.clientY-y0;
    if(!drag){if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.3)drag=true;else if(Math.abs(dy)>12){id=null;return}else return}
    w.classList.remove('from-l','from-r');w.style.transition='none';w.style.transform='translateX('+dx*.9+'px)';w.style.opacity=String(1-Math.min(.5,Math.abs(dx)/700))});
  const end=e=>{if(e.pointerId!==id)return;id=null;if(!drag||!w)return;drag=false;
    if(Math.abs(dx)>Math.min(80,el.clientWidth*.2)){if(dx<0)NAV.next('swipe');else NAV.prev('swipe')}else snap()};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  let acc=0,lock=0,lastW=0,edge=0;
  el.addEventListener('wheel',e=>{if(!NAV.next||e.ctrlKey)return;const now=Date.now(),gap=now-lastW;lastW=now;
    if(now<lock){if(gap<180)lock=now+250;return}
    const fits=el.scrollHeight<=el.clientHeight+4,atEnd=el.scrollTop+el.clientHeight>=el.scrollHeight-2,atTop=el.scrollTop<=0;
    /* un nouveau geste ne change de page au bord que s'il commence déjà au bord (pas l'élan d'un défilement) */
    if(gap>300){acc=0;edge=fits?2:atEnd?1:atTop?-1:0}
    const horiz=Math.abs(e.deltaX)>Math.abs(e.deltaY);
    if(!horiz&&!(edge===2||(e.deltaY>0&&edge===1)||(e.deltaY<0&&edge===-1)))return;
    acc+=horiz?e.deltaX:e.deltaY;
    if(Math.abs(acc)>(horiz?60:120)){const d=acc;acc=0;lock=now+700;d>0?NAV.next('wheel'):NAV.prev('wheel')}},{passive:true})}
document.addEventListener('keydown',e=>{if(!root||!root.isConnected||!NAV.next)return;const t=e.target;
  if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable]'))return;if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='ArrowRight'){e.preventDefault();NAV.next('key')}else if(e.key==='ArrowLeft'){e.preventDefault();NAV.prev('key')}});
function recap(){
  finalizeSubjects();
  const nCh=P.subjects.reduce((a,s)=>a+(s.chapters||[]).length,0);
  const li=(a,b)=>b?$h('li',{},$h('b',{},a+' : '),b):null;
  shell($h('div',{class:'bar'},$h('i',{style:'width:92%'})),$h('h2',{},EDIT?'Tes réponses modifiées':'Voici ce qu’on a préparé pour toi'),
   $h('div',{class:'q'},$h('ul',{},
     li('Prénom',A['1.1']),li('Matières',P.subjects.map(s=>s.name).join(', ')||'aucune pour l’instant'),li('Chapitres',nCh?nCh+' chapitres répartis dans le planning':'à ajouter toi-même'),
     li('Objectif',A['3.1']),li('Examens',Array.isArray(A['3.2'])?A['3.2'].filter(x=>x&&x.name).map(x=>x.name+(x.date?' le '+x.date:'')).join(', '):((A['3.2']&&A['3.2'].name)?A['3.2'].name+(A['3.2'].date?' le '+A['3.2'].date:''):'')),
     li('Parties',(A['1.4']||[]).join(', ')),li('Thème',A['8.1']||'Sombre'),
     li('Rappel de sauvegarde',A['10.1']||''))),
   $h('p',{class:'mu'},EDIT?'Rien n’est effacé : tes matières, chapitres, tâches, flashcards et fichiers sont gardés. Seuls les changements de tes réponses sont appliqués (nouvelles matières, nouveaux chapitres, objectif, rythme, apparence…).':'Tout est modifiable dans Paramètres. Le planning est une première proposition : tu peux déplacer chaque chapitre.'),
   $h('div',{class:'nav'},$h('button',{class:'btn',onclick:()=>EDIT?editMenu():go(-1)},EDIT?'‹ Sections':'‹ Retour'),
     EDIT?$h('button',{class:'btn',onclick:()=>{root.remove();sessionStorage.removeItem('ob_draft')}},'Annuler'):null,
     $h('button',{class:'btn pri',onclick:EDIT?applyEdit:create},EDIT?'Enregistrer les changements':'Créer mon espace')))}
function editMenu(){const S_=steps();
  shell($h('h1',{},'Modifier mes réponses'),$h('p',{class:'lead mu'},'Choisis une section à revoir. Rien n’est effacé : seuls les changements sont appliqués.'),
   $h('div',{class:'q'},...S_.map((t,i)=>$h('div',{class:'row',style:'justify-content:space-between;align-items:center;padding:8px 0;border-top:.5px solid var(--ln)'},$h('span',{},$h('b',{},t[1]),$h('br'),$h('span',{class:'mu'},t[2]||'')),$h('button',{class:'btn',onclick:()=>next(i)},'Modifier')))),
   $h('div',{class:'nav'},$h('button',{class:'btn',onclick:()=>{root.remove();sessionStorage.removeItem('ob_draft')}},'Annuler'),$h('button',{class:'btn',onclick:()=>next(0)},'Tout revoir'),$h('button',{class:'btn pri',onclick:()=>{step='recap';save();recap()}},'Voir le résumé')))}
function applyEdit(){const old=window.getProfile()||{};const np=Object.assign({},old,P,{A});np.concours=A['1.7']==='Oui';
  sessionStorage.removeItem('ob_draft');root.remove();window.__applyProfileEdit&&window.__applyProfileEdit(old,np)}
function create(){
  P.A=A;P.created=Date.now();P.concours=A['1.7']==='Oui';
  if(!A['1.2'])A['1.2']='18 à 24 ans';
  window.setProfile(P);
  try{localStorage.removeItem('espace_v1')}catch(e){}
  sessionStorage.removeItem('ob_draft');
  root.remove();
  window.__bootApp(()=>{const nx=()=>{if(!window.isAdult()&&P.aiKeyOk){try{window.geminiSetKey('')}catch(e){}}if(P.wantAI!=='non'&&window.isAdult()&&!P.aiKeyOk)aiStep();else if(P.aiKeyOk&&window.isAdult()&&A['2.7']&&A['2.7'].startsWith('Laisser')&&window.__aiProgram){Promise.resolve(window.__aiProgram()).catch(()=>{}).then(done)}else done()};if(A['1.2']!=='Moins de 15 ans')driveStep(nx);else nx()})}

/* ---------- étape : sauvegarde avec le compte Google ---------- */
function driveStep(next){
  if(P.storage==='local'){next();return}
  const o=$h('div',{id:'ob'});document.body.append(o);root=o;
  const on=window.driveEnabled&&window.driveEnabled();if(on&&window.driveWarm)window.driveWarm();const msg=$h('div',{class:'mu',role:'status'});
  const cal=$h('input',{type:'checkbox',style:'width:20px;height:20px;flex:none'});
  const go=async()=>{msg.textContent='Connexion à Google…';
    try{if(window.gcalSetOn)gcalSetOn(cal.checked);window.__gcalCombine=cal.checked;const r=await window.driveLink();
      if(cal.checked&&window.gcalReady&&!gcalReady())gcalSetOn(false);msg.textContent=r.remote?'Une sauvegarde existe déjà sur ce compte. Tu pourras la restaurer dans Paramètres.':'Connecté : ta sauvegarde est créée.';setTimeout(()=>{o.remove();next()},1300)}
    catch(e){msg.textContent='Ça n’a pas marché : '+(e.message||'connexion refusée')+'. Tu pourras réessayer dans Paramètres.'}};
  o.append($h('div',{class:'w'},$h('h1',{},'Connecter Google Drive ?'),
   $h('p',{class:'lead mu'},'Ta copie va dans un dossier privé de ton Drive. Tu peux aussi le faire plus tard.'),
   more($h('ul',{},
     $h('li',{},'La copie est rangée dans un dossier privé et caché de ton Google Drive, que seule cette appli peut ouvrir.'),
     $h('li',{},'Sur un autre appareil ou après avoir vidé ton navigateur, tu te reconnectes et tu retrouves tout.'),
     $h('li',{},'L’appli ne lit aucun autre fichier de ton Drive, et nous ne recevons rien : il n’y a pas de serveur.'),
     $h('li',{},'Tu peux te déconnecter à tout moment dans Paramètres.'))),
   on&&window.gcalSetOn?$h('div',{class:'q'},$h('label',{style:'display:flex;gap:10px;align-items:flex-start;cursor:pointer'},cal,$h('span',{},$h('b',{},'Synchroniser aussi Google Agenda'),$h('br'),$h('span',{class:'mu'},'Tes révisions dans un agenda « Neuronly », tes événements Google dans ton calendrier. Facultatif.')))):null,
   on?null:$h('div',{class:'warn'},'Bientôt disponible. En attendant, sauvegarde par fichier dans Paramètres.'),
   msg,
   $h('div',{class:'nav'},$h('button',{class:'btn',onclick:()=>{o.remove();next()}},on?'Passer, plus tard':'Continuer'),on?$h('button',{class:'btn pri',onclick:go},'Se connecter avec Google'):null)))}

/* ---------- IA : tuto et clé dès la réponse « oui » ---------- */
function aiKeyEarly(){
  const adult=$h('input',{type:'checkbox',id:'oba'}),consent=$h('input',{type:'checkbox',id:'obc2'}),keyI=$h('input',{type:'password',placeholder:'Colle ta clé ici (commence souvent par AIza…)',autocomplete:'off',style:'width:100%'}),msg=$h('div',{class:'mu',role:'status'});
  const test=async()=>{
    if(!adult.checked){msg.textContent='La clé gratuite est réservée aux 18 ans et plus : coche la case si c’est ton cas, ou choisis « Plus tard ».';return}
    if(!consent.checked){msg.textContent='Coche la case de compréhension pour continuer.';return}
    const k=keyI.value.trim();if(!k){msg.textContent='Colle d’abord ta clé.';return}
    const pg=window.__keyProg(msg);
    try{const model=await window.geminiTest(k,pg);window.geminiSetKey(k);window.geminiSetModel(model);P.aiKeyOk=1;P.aiConsent=Date.now();save();
      msg.textContent='Clé acceptée (modèle '+model+'). L’IA est connectée.';setTimeout(welcome,900)}
    catch(e){msg.textContent='Ça n’a pas marché : '+(e.message||'clé refusée')+'. Vérifie que tu as copié toute la clé.'}};
  shell($h('h1',{},'Connecter l’IA (clé Gemini gratuite)'),
   $h('p',{class:'lead mu'},'Facultatif : tu peux aussi le faire plus tard dans Paramètres.'),
   $h('div',{class:'q'},$h('div',{class:'qt'},'Obtenir ta clé en 2 minutes'),
    $h('ol',{},$h('li',{},'Ouvre ',$h('a',{href:'https://aistudio.google.com/apikey',target:'_blank',rel:'noopener'},'Google AI Studio (aistudio.google.com/apikey)'),' et connecte-toi avec ton compte Google.'),
      $h('li',{},'Accepte les conditions si Google te les propose.'),
      $h('li',{},'Clique sur « Créer une clé API » (Create API key), puis choisis ou crée un projet.'),
      $h('li',{},'Copie la clé affichée, reviens ici et colle-la ci-dessous.'))),
   $h('div',{class:'warn'},$h('b',{},'À lire. '),'Sur l’offre gratuite, Google peut lire tes textes : n’envoie rien de sensible.'),
   more('La clé gratuite est réservée aux 18 ans et plus. Google peut utiliser les textes envoyés pour améliorer ses produits, et des personnes peuvent les lire : n’envoie ni donnée sensible, ni document confidentiel. Ta clé reste dans ton navigateur et les appels partent directement vers Google.'),
   $h('div',{class:'q'},$h('label',{},adult,' J’ai 18 ans ou plus.'),$h('br'),$h('label',{},consent,' Je comprends que l’offre gratuite de Google peut utiliser mes textes et que des personnes peuvent les lire.'),
     $h('div',{class:'row',style:'margin-top:10px'},keyI),msg),
   $h('div',{class:'nav'},$h('button',{class:'btn',onclick:aiChoice},'‹ Retour'),$h('button',{class:'btn',onclick:welcome},'Plus tard'),$h('button',{class:'btn pri',onclick:test},'Tester et enregistrer la clé')))}
/* ---------- étape finale : IA ---------- */
function aiStep(){
  const o=$h('div',{id:'ob'});document.body.append(o);root=o;
  const C=P.mode==='C';
  const consent=$h('input',{type:'checkbox',id:'obc'}),keyI=$h('input',{type:'password',placeholder:'Colle ta clé ici (commence souvent par AIza…)',autocomplete:'off',style:'width:100%'}),msg=$h('div',{class:'mu'});
  const tone=$h('select',{},['doux','neutre','strict'].map(x=>$h('option',{},x))),len=$h('select',{},['courte','détaillée'].map(x=>$h('option',{},x))),vous=$h('select',{},['Tu','Vous'].map(x=>$h('option',{},x))),know=$h('input',{type:'text',placeholder:'Ex. je préfère les maths le matin (pas de données sensibles)'});
  const test=async()=>{
    if(!consent.checked){msg.textContent='Coche la case pour continuer.';return}
    const k=keyI.value.trim();if(!k){msg.textContent='Colle d’abord ta clé.';return}
    const pg=window.__keyProg(msg);
    try{const model=await window.geminiTest(k,pg);window.geminiSetKey(k);window.geminiSetModel(model);P.aiConsent=Date.now();window.setProfile(P);
      if(C)window.__applyAI&&window.__applyAI({tone:tone.value,len:len.value,vous:vous.value,know:know.value.trim()});
      msg.textContent='Clé acceptée (modèle '+model+'). L’IA est connectée.';
      if(A['2.7']&&A['2.7'].startsWith('Laisser'))await window.__aiProgram&&window.__aiProgram();
      setTimeout(()=>{o.remove();done()},1100)}
    catch(e){msg.textContent='Ça n’a pas marché : '+(e.message||'clé refusée')+'. Vérifie que tu as copié toute la clé.'}};
  o.append($h('div',{class:'w'},$h('h1',{},'Dernière étape : connecter l’IA ?'),
   $h('p',{class:'lead mu'},'Facultatif : l’appli fonctionne entièrement sans IA.'),
   $h('div',{class:'q'},$h('div',{class:'qt'},'Comment obtenir ta clé Gemini gratuite (2 minutes)'),
    $h('ol',{},$h('li',{},'Ouvre ',$h('a',{href:'https://aistudio.google.com/apikey',target:'_blank',rel:'noopener'},'Google AI Studio (aistudio.google.com/apikey)'),' et connecte-toi avec ton compte Google.'),
      $h('li',{},'Accepte les conditions si Google te les propose.'),
      $h('li',{},'Clique sur « Créer une clé API » (Create API key), puis choisis ou crée un projet.'),
      $h('li',{},'Copie la clé affichée.'),$h('li',{},'Reviens ici et colle-la dans la case ci-dessous.'))),
   $h('div',{class:'warn'},$h('b',{},'À lire. '),'Sur l’offre gratuite, Google peut lire tes textes : n’envoie rien de sensible.'),
   more('La clé gratuite est réservée aux personnes de 18 ans et plus. Google peut utiliser les textes envoyés pour améliorer ses produits, et des personnes peuvent les lire. N’envoie ni information sensible, ni donnée personnelle, ni document confidentiel. Ta clé reste dans ton navigateur (les appels partent directement vers Google). Ne la partage pas et efface-la sur un ordinateur partagé.'),
   $h('div',{class:'q'},$h('label',{},consent,' Je comprends que l’offre gratuite de Google peut utiliser mes textes pour améliorer ses produits, et que des personnes peuvent les lire.'),
     $h('div',{class:'row',style:'margin-top:10px'},keyI),
     C?$h('div',{},$h('p',{class:'hint'},'Style de l’assistant'),$h('div',{class:'row'},$h('label',{},'Ton ',tone),$h('label',{},'Longueur ',len),$h('label',{},'Tu / vous ',vous)),$h('div',{class:'row'},know)):null,
     msg),
   $h('div',{class:'nav'},$h('button',{class:'btn',onclick:()=>{o.remove();done()}},'Non merci / plus tard'),$h('button',{class:'btn pri',onclick:test},'Tester et enregistrer la clé'))))}
function done(){window.__afterOnboarding&&window.__afterOnboarding()}

/* ---------- point d'entrée ---------- */
window.startOnboarding=function(){
  const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
  root=$h('div',{id:'ob'});document.body.append(root);
  try{const d=JSON.parse(sessionStorage.getItem('ob_draft')||'null');if(d){A=d.A||{};P=d.P||P}}catch(e){}
  intro()};
window.PARSE_PASTED=parsePasted;
window.startOnboardingEdit=function(prefill){
  if(!document.getElementById('obcss')){const st=document.createElement('style');st.id='obcss';st.textContent=CSS;document.head.append(st)}
  root=$h('div',{id:'ob'});document.body.append(root);EDIT=true;
  const pr=JSON.parse(JSON.stringify(window.getProfile()||{}));A=pr.A||{};P=Object.assign({subjects:[],mode:'C'},pr);P.mode='C';delete P.A;
  if(prefill&&prefill.subjects)P.subjects=prefill.subjects;
  editMenu()};
})();
