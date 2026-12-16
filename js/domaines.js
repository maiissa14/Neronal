/* Cursus, années et domaines d'études.
   Les matières proposées par domaine sont GÉNÉRIQUES (intitulés usuels, sans chapitres) : elles servent de point de départ
   éditable. Seuls les programmes de PROG (programmes.js) comportent des chapitres. */
(function(){
/* Cursus : id, libellé, années, groupe de situation, niveau de programme type éventuel */
const CURSUS=[
 {id:'lycee',label:'Lycée',years:['Seconde','Première','Terminale'],g:['lycee'],preset:{'Seconde':'seconde','Première':'premiere','Terminale':'terminale'}},
 {id:'prepa',label:'Classe préparatoire',years:['1re année','2e année'],g:['prepa'],preset:{'1re année':'prepa'}},
 {id:'licence',label:'Licence',years:['L1','L2','L3'],g:['univ'],preset:{'L1':'univ'}},
 {id:'master',label:'Master',years:['M1','M2'],g:['univ']},
 {id:'doctorat',label:'Doctorat',years:['1re année','2e année','3e année et plus'],g:['univ']},
 {id:'medecine',label:'Médecine',years:['PASS ou LAS','2e année (DFGSM2)','3e année (DFGSM3)','4e année (DFASM1)','5e année (DFASM2)','6e année (DFASM3)','Internat'],g:['univ'],health:'med'},
 {id:'pharmacie',label:'Pharmacie',years:['PASS ou LAS','2e année','3e année','4e année','5e année','Internat ou filière officine/industrie'],g:['univ'],health:'pharma'},
 {id:'odonto',label:'Odontologie',years:['PASS ou LAS','2e année','3e année','4e année','5e année'],g:['univ'],health:'odonto'},
 {id:'maieutique',label:'Maïeutique (sage-femme)',years:['PASS ou LAS','2e année','3e année','4e année','5e année'],g:['univ'],health:'maieu'},
 {id:'kine',label:'Kinésithérapie',years:['1re année','2e année','3e année','4e année'],g:['univ','ecole'],health:'kine'},
 {id:'ifsi',label:'Soins infirmiers (IFSI)',years:['1re année','2e année','3e année'],g:['univ','ecole'],health:'ifsi'},
 {id:'but',label:'BUT',years:['1re année','2e année','3e année'],g:['alt','univ','ecole']},
 {id:'bts',label:'BTS ou BTSA',years:['1re année','2e année'],g:['alt','ecole']},
 {id:'licpro',label:'Licence professionnelle',years:['Année unique'],g:['alt','univ']},
 {id:'ingenieur',label:'École d’ingénieurs',years:['1re année','2e année','3e année','4e année','5e année'],g:['ecole']},
 {id:'commerce',label:'École de commerce',years:['1re année','2e année','3e année','4e année','5e année'],g:['ecole']},
 {id:'artecole',label:'École d’art, design, architecture',years:['1re année','2e année','3e année','4e année','5e année'],g:['ecole']},
 {id:'ecolesup',label:'Autre école (IEP, école d’État, sociale…)',years:['1re année','2e année','3e année','4e année','5e année'],g:['ecole']},
 {id:'formation',label:'Formation pro, concours ou reconversion',years:['En cours'],g:['actif','alt','autre']},
 {id:'autre',label:'Autre cursus',years:[],g:['autre']}
];
/* Domaines : id, libellé, matières génériques [nom, type] */
const D=(id,label,subs)=>({id,label,subs});
const DOMAINES=[
 D('maths','Mathématiques',[['Analyse','calc'],['Algèbre','calc'],['Probabilités','calc'],['Statistiques','calc']]),
 D('physique','Physique',[['Mécanique','calc'],['Électromagnétisme','calc'],['Thermodynamique','calc'],['Optique','calc']]),
 D('chimie','Chimie',[['Chimie générale','calc'],['Chimie organique','memo'],['Chimie des solutions','calc'],['Thermochimie','calc']]),
 D('mathphys','Mathématiques et physique',[['Mathématiques','calc'],['Physique','calc'],['Méthodes numériques','code']]),
 D('pc','Physique-chimie',[['Physique','calc'],['Chimie','calc'],['Travaux pratiques','autre']]),
 D('sciences','Sciences (général)',[['Mathématiques','calc'],['Physique','calc'],['Chimie','calc'],['Informatique','code']]),
 D('info','Informatique',[['Algorithmique','code'],['Programmation','code'],['Bases de données','code'],['Réseaux et systèmes','memo']]),
 D('ingenierie','Sciences de l’ingénieur',[['Mécanique','calc'],['Automatique','calc'],['Électronique','calc'],['Matériaux','memo']]),
 D('electro','Électronique et électrotechnique',[['Électronique analogique','calc'],['Électronique numérique','calc'],['Électrotechnique','calc'],['Traitement du signal','calc']]),
 D('genie','Génie civil, mécanique, industriel',[['Résistance des matériaux','calc'],['Mécanique des fluides','calc'],['Dessin et conception','autre'],['Procédés','memo']]),
 D('bio','Biologie et sciences de la vie',[['Biologie cellulaire','memo'],['Génétique','memo'],['Physiologie','memo'],['Biochimie','memo']]),
 D('terre','Sciences de la Terre et de l’environnement',[['Géologie','memo'],['Climatologie','memo'],['Écologie','memo'],['Cartographie','autre']]),
 D('medecine','Santé : médecine',[['Anatomie','memo'],['Physiologie','memo'],['Pharmacologie','memo'],['Sémiologie','memo']]),
 D('pharma','Santé : pharmacie',[['Chimie thérapeutique','memo'],['Pharmacologie','memo'],['Galénique','memo'],['Pharmacognosie','memo']]),
 D('soins','Santé : soins et paramédical',[['Anatomie et physiologie','memo'],['Soins infirmiers','memo'],['Pharmacologie','memo'],['Santé publique','memo']]),
 D('psy','Psychologie',[['Psychologie cognitive','memo'],['Psychologie du développement','memo'],['Psychologie sociale','memo'],['Méthodes et statistiques','calc']]),
 D('socio','Sociologie',[['Théories sociologiques','redac'],['Méthodes d’enquête','autre'],['Statistiques','calc'],['Sociologie thématique','memo']]),
 D('anthro','Anthropologie et ethnologie',[['Anthropologie sociale','memo'],['Ethnologie','memo'],['Méthodes de terrain','autre']]),
 D('eco','Économie',[['Microéconomie','calc'],['Macroéconomie','calc'],['Statistiques et économétrie','calc'],['Histoire de la pensée économique','memo']]),
 D('gestion','Gestion et management',[['Management','memo'],['Comptabilité','calc'],['Finance','calc'],['Droit des affaires','memo']]),
 D('compta','Comptabilité, finance, audit',[['Comptabilité générale','calc'],['Contrôle de gestion','calc'],['Finance d’entreprise','calc'],['Fiscalité','memo']]),
 D('marketing','Marketing, commerce, communication',[['Marketing','memo'],['Communication','redac'],['Vente et négociation','autre'],['Études de marché','calc']]),
 D('droit','Droit',[['Droit civil','memo'],['Droit pénal','memo'],['Droit constitutionnel','memo'],['Droit administratif','memo']]),
 D('scpo','Sciences politiques et relations internationales',[['Science politique','memo'],['Relations internationales','memo'],['Institutions','memo'],['Culture générale','redac']]),
 D('histoire','Histoire',[['Histoire ancienne et médiévale','memo'],['Histoire moderne','memo'],['Histoire contemporaine','memo'],['Historiographie et méthode','redac']]),
 D('geo','Géographie et aménagement',[['Géographie humaine','memo'],['Géographie physique','memo'],['Aménagement du territoire','memo'],['Cartographie et SIG','autre']]),
 D('philo','Philosophie',[['Histoire de la philosophie','memo'],['Métaphysique','redac'],['Éthique et politique','redac'],['Logique','calc']]),
 D('lettres','Lettres',[['Littérature française','redac'],['Grammaire et linguistique','memo'],['Histoire littéraire','memo'],['Langues anciennes','lang']]),
 D('langues','Langues (LLCE, LEA)',[['Langue principale','lang'],['Civilisation','memo'],['Traduction','lang'],['Seconde langue','lang']]),
 D('langvivantes','Langues vivantes (anglais, espagnol, arabe…)',[['Anglais','lang'],['Espagnol','lang'],['Allemand','lang'],['Italien','lang'],['Arabe','lang'],['Portugais','lang'],['Chinois','lang'],['Japonais','lang'],['Russe','lang']]),
 D('lycee','Matières du lycée',[['Français','redac'],['Histoire-géographie','memo'],['Sciences de la vie et de la Terre (SVT)','memo'],['Enseignement moral et civique (EMC)','memo'],['Éducation physique et sportive (EPS)','autre'],['Sciences économiques et sociales (SES)','memo'],['Numérique et sciences informatiques (NSI)','code'],['Philosophie','redac']]),
 D('linguistique','Linguistique',[['Phonétique et phonologie','memo'],['Syntaxe','memo'],['Sémantique','memo']]),
 D('com','Information, communication, journalisme',[['Théories de la communication','memo'],['Écriture journalistique','redac'],['Médias et numérique','memo']]),
 D('arts','Arts (plastiques, spectacle, musique, cinéma)',[['Histoire de l’art','memo'],['Pratique artistique','autre'],['Esthétique et théorie','redac'],['Analyse d’œuvres','redac']]),
 D('archi','Architecture et urbanisme',[['Projet','autre'],['Histoire de l’architecture','memo'],['Construction','calc'],['Représentation','autre']]),
 D('staps','STAPS et sport',[['Anatomie et physiologie du sport','memo'],['Entraînement','memo'],['Sciences humaines du sport','memo'],['Pratique sportive','autre']]),
 D('educ','Sciences de l’éducation et enseignement',[['Didactique','memo'],['Psychologie de l’enfant','memo'],['Sciences de l’éducation','memo'],['Préparation de concours','memo']]),
 D('agro','Agronomie, agriculture, vivant',[['Biologie végétale','memo'],['Sciences du sol','memo'],['Zootechnie','memo'],['Économie agricole','calc']]),
 D('archeo','Archéologie et patrimoine',[['Archéologie','memo'],['Histoire de l’art','memo'],['Méthodes de fouille','autre']]),
 D('social','Travail social et métiers du social',[['Politiques sociales','memo'],['Droit social','memo'],['Psychologie et relation d’aide','memo']]),
 D('hotel','Hôtellerie, tourisme, restauration',[['Gestion hôtelière','memo'],['Tourisme','memo'],['Langues','lang'],['Techniques professionnelles','autre']])
];
/* Matières génériques de santé par cursus (intitulés usuels, à adapter à ta faculté, sans chapitres) */
const SANTE={
 med:{'PASS ou LAS':[['Anatomie','memo'],['Biologie cellulaire','memo'],['Biochimie','memo'],['Biophysique','calc'],['Histologie et embryologie','memo'],['Santé publique','memo'],['Sciences humaines et sociales','redac'],['Pharmacologie','memo']],
   '2e année (DFGSM2)':[['Anatomie','memo'],['Physiologie','memo'],['Biochimie','memo'],['Immunologie','memo'],['Bactériologie et virologie','memo'],['Sémiologie','memo']],
   '3e année (DFGSM3)':[['Sémiologie','memo'],['Pharmacologie','memo'],['Anatomie pathologique','memo'],['Physiopathologie','memo'],['Imagerie','memo'],['Stage hospitalier','autre']],
   '_':[['Pathologies par spécialités','memo'],['Pharmacologie et thérapeutique','memo'],['Séméiologie et diagnostic','memo'],['Cas cliniques','autre'],['Stage hospitalier','autre']]},
 pharma:{'PASS ou LAS':[['Chimie','calc'],['Biologie cellulaire','memo'],['Anatomie','memo'],['Biophysique','calc'],['Santé publique','memo'],['Pharmacologie','memo']],
   '_':[['Chimie thérapeutique','memo'],['Pharmacologie','memo'],['Galénique','memo'],['Pharmacognosie et botanique','memo'],['Biochimie clinique','memo'],['Toxicologie','memo'],['Microbiologie et immunologie','memo'],['Droit pharmaceutique','memo']]},
 odonto:{'PASS ou LAS':[['Anatomie','memo'],['Biologie cellulaire','memo'],['Biophysique','calc'],['Santé publique','memo'],['Sciences humaines et sociales','redac']],
   '_':[['Anatomie dentaire et crâniofaciale','memo'],['Odontologie conservatrice','memo'],['Prothèse','memo'],['Pathologie buccale','memo'],['Travaux pratiques','autre']]},
 maieu:{'PASS ou LAS':[['Anatomie','memo'],['Biologie cellulaire','memo'],['Santé publique','memo'],['Sciences humaines et sociales','redac']],
   '_':[['Obstétrique','memo'],['Gynécologie','memo'],['Néonatologie','memo'],['Pharmacologie','memo'],['Stages cliniques','autre']]},
 kine:{'_':[['Anatomie','memo'],['Physiologie','memo'],['Biomécanique','calc'],['Pathologies et rééducation','memo'],['Stages cliniques','autre']]},
 ifsi:{'_':[['Anatomie et physiologie','memo'],['Soins infirmiers','memo'],['Pharmacologie','memo'],['Santé publique','memo'],['Stages cliniques','autre']]}
};
window.CURSUS=CURSUS;window.DOMAINES=DOMAINES;
/* niveau de programme type (programmes.js) pour un cursus et une année, sinon null */
window.presetFor=(c,y)=>c&&c.preset?(c.preset[y]||null):null;
/* matières génériques de santé */
window.santeSubjects=(c,y)=>{const t=c&&c.health&&SANTE[c.health];if(!t)return null;return t[y]||t._||null};
})();
