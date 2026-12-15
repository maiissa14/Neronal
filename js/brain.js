/*!
 * brain.js — cerveau 3D minimaliste en nuage de points (Études / Perso / Pro)
 * Dépend de three.js (UMD r159, variable globale THREE) et du fichier points.bin.
 * Expose window.BrainViz.mountBrain(containerEl, options) -> Promise<instance>
 *
 * options :
 *   dataUrl        chemin de points.bin (défaut 'points.bin' à côté de la page) ; ou data: ArrayBuffer
 *   theme          'auto' (défaut, suit prefers-color-scheme) | 'light' | 'dark'
 *   colors         { etudes, perso, pro, centre, hypophyse } couleurs CSS (clair et sombre ont des défauts)
 *   autoRotate     true par défaut (rotation lente, non manipulable ; coupée si « réduire les animations »)
 *   rotateSpeed    radians par seconde (défaut 0.18)
 *   pointSize      taille des points en pixels CSS à l'écran de référence (défaut 2.1)
 *   viewAngle      angle de départ en radians (défaut 1.35, vue de profil)
 *   highlightOnClick  true par défaut : un clic sur un espace grise les autres ; re-clic = tout réafficher
 *   onZone(nom)    appelé au clic sur un espace : 'Études' | 'Perso' | 'Pro' (null au re-clic ou clic dans le vide)
 * instance : { setTheme(t), setColors(c), setFocus(nom|null), destroy() }
 */
(function(global){
'use strict';
var NAMES=['Études','Perso','Pro','Centre','Hypophyse'];
var PAL={
 light:{etudes:'#5b7cfa',perso:'#f08a5d',pro:'#3fb68b',centre:'#9a9aa2',hypophyse:'#e8b83a',gray:'#d9d6cf'},
 dark:{etudes:'#7f98ff',perso:'#ff9f78',pro:'#5fd2a8',centre:'#a9a9b2',hypophyse:'#f2c85a',gray:'#44444c'}};
var KEYS=['etudes','perso','pro','centre','hypophyse'];
var SC=0.019, CEN=[0,-19,5];
var VS='attribute float aZone;attribute float aSub;attribute float aShade;uniform vec3 uCol[5];uniform vec3 uGray;uniform float uFocus;uniform float uSize;uniform float uPR;uniform float uZc;uniform float uDark;'+
'varying vec3 vC;varying float vA;'+
'void main(){vec4 mv=modelViewMatrix*vec4(position,1.);int z=int(aZone+.5);vec3 c=uCol[0];'+
' if(z==1)c=uCol[1];else if(z==2)c=uCol[2];else if(z==3)c=uCol[3];else if(z==4)c=uCol[4];'+
' c=mix(c,vec3(uDark>.5?0.:1.),aSub*(uDark>.5?.0:.28));'+
' float k=1.-aShade*.25;c*=uDark>.5?(1.+(-aShade)*.2):k;'+
' if(uFocus>=-.5&&abs(aZone-uFocus)>.5)c=uGray;'+
' vC=c;float depth=mv.z-uZc;vA=mix(.22,1.,smoothstep(-.9,.5,depth));'+
' gl_PointSize=max(1.,uSize*uPR*(6.4/-mv.z));gl_Position=projectionMatrix*mv;}';
var FS='varying vec3 vC;varying float vA;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d);if(r>.25)discard;gl_FragColor=linearToOutputTexel(vec4(vC,vA*smoothstep(.25,.12,r)));}';

function mountBrain(el,opt){
 opt=opt||{};var THREE=global.THREE;
 if(!THREE)return Promise.reject(new Error('three.js (global THREE) est requis'));
 var url=opt.dataUrl||'points.bin';
 var load=opt.data?Promise.resolve(opt.data):fetch(url).then(function(r){if(!r.ok)throw new Error('points.bin introuvable');return r.arrayBuffer()});
 return load.then(function(buf){return build(el,opt,buf,THREE)});
}
function build(el,opt,buf,THREE){
 var dv=new DataView(buf);
 if(String.fromCharCode(dv.getUint8(0),dv.getUint8(1),dv.getUint8(2),dv.getUint8(3))!=='BRN1')throw new Error('format points.bin inconnu');
 var N=dv.getUint32(4,true),o=8;
 var pos16=new Int16Array(buf.slice(o,o+N*6));o+=N*6;
 var zone=new Uint8Array(buf,o,N);o+=N;var sub=new Uint8Array(buf,o,N);o+=N;var shade=new Int8Array(buf,o,N);
 var p=new Float32Array(N*3),az=new Float32Array(N),as=new Float32Array(N),ash=new Float32Array(N);
 for(var i=0;i<N;i++){var x=pos16[i*3]/100,y=pos16[i*3+1]/100,z=pos16[i*3+2]/100;
  p[i*3]=(x-CEN[0])*SC;p[i*3+1]=(z-CEN[2])*SC;p[i*3+2]=-(y-CEN[1])*SC;az[i]=zone[i];as[i]=sub[i];ash[i]=shade[i]/127;}
 var g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('aZone',new THREE.BufferAttribute(az,1));
 g.setAttribute('aSub',new THREE.BufferAttribute(as,1));g.setAttribute('aShade',new THREE.BufferAttribute(ash,1));
 g.computeBoundingSphere();
 var mq=global.matchMedia?global.matchMedia('(prefers-color-scheme: dark)'):null;
 var themeOpt=opt.theme||'auto',theme=themeOpt==='auto'?(mq&&mq.matches?'dark':'light'):themeOpt;
 var userColors=opt.colors||{};
 var uCol=[];for(var k=0;k<5;k++)uCol.push(new THREE.Color());
 var uGray=new THREE.Color();
 var mat=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,
  uniforms:{uCol:{value:uCol},uGray:{value:uGray},uFocus:{value:-1},uSize:{value:opt.pointSize||2.1},uPR:{value:1},uZc:{value:-6.4},uDark:{value:0}}});
 function applyTheme(){var pal=PAL[theme];
  for(var k=0;k<5;k++)uCol[k].set(userColors[KEYS[k]]||pal[KEYS[k]]);
  uGray.set(pal.gray);mat.uniforms.uDark.value=theme==='dark'?1:0;
  mat.blending=theme==='dark'?THREE.AdditiveBlending:THREE.NormalBlending;mat.needsUpdate=true;}
 applyTheme();
 var renderer=new THREE.WebGLRenderer({antialias:false,alpha:true,powerPreference:'low-power'});
 renderer.setClearColor(0x000000,0);
 var cv=renderer.domElement;cv.style.cssText='display:block;width:100%;height:100%;touch-action:pan-y';cv.setAttribute('role','img');
 cv.setAttribute('aria-label','Cerveau 3D en points avec trois espaces : Études, Perso et Pro');
 el.appendChild(cv);
 var scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(34,1,.1,50),root=new THREE.Group(),pts=new THREE.Points(g,mat);
 pts.frustumCulled=false;root.add(pts);scene.add(root);root.rotation.set(.18,opt.viewAngle!=null?opt.viewAngle:1.35,0);
 var focus=-1,raf=0,last=0,visible=true,destroyed=false;
 var reduce=global.matchMedia&&global.matchMedia('(prefers-reduced-motion: reduce)').matches;
 var auto=opt.autoRotate!==false&&!reduce,speed=opt.rotateSpeed||.18;
 function size(){var w=el.clientWidth||300,h=el.clientHeight||300;var pr=Math.min(global.devicePixelRatio||1,2);
  renderer.setPixelRatio(pr);renderer.setSize(w,h,false);cam.aspect=w/h;
  cam.position.set(0,0,w<h?9.6:6.4);mat.uniforms.uZc.value=-cam.position.z;mat.uniforms.uPR.value=pr*Math.min(1,Math.max(.6,Math.min(w,h)/700));
  cam.updateProjectionMatrix();draw();}
 function draw(){renderer.render(scene,cam)}
 function loop(t){raf=0;if(destroyed||!visible||document.hidden){last=0;return}
  if(auto){if(last)root.rotation.y+=speed*Math.min(.05,(t-last)/1000);last=t;draw();raf=requestAnimationFrame(loop)}else{last=0}}
 function start(){if(!raf&&auto&&visible&&!destroyed)raf=requestAnimationFrame(loop)}
 var ro=global.ResizeObserver?new ResizeObserver(size):null;if(ro)ro.observe(el);else global.addEventListener('resize',size);
 var io=global.IntersectionObserver?new IntersectionObserver(function(e){visible=e[0].isIntersecting;if(visible){last=0;start();draw()}}):null;if(io)io.observe(el);
 function vis(){if(!document.hidden){last=0;start()}}document.addEventListener('visibilitychange',vis);
 // clic : on prend le point le plus proche du pointeur parmi les points de l'avant du cerveau
 var ray=new THREE.Raycaster();ray.params.Points={threshold:.035};
 function setFocus(f){focus=f;mat.uniforms.uFocus.value=f;draw()}
 function onClick(ev){
  var r=cv.getBoundingClientRect(),m=new THREE.Vector2(((ev.clientX-r.left)/r.width)*2-1,-((ev.clientY-r.top)/r.height)*2+1);
  root.updateMatrixWorld(true);cam.updateMatrixWorld(true);ray.setFromCamera(m,cam);
  var hits=ray.intersectObject(pts),z=-1;
  for(var i=0;i<hits.length;i++){var zz=zone[hits[i].index];if(zz<=2){z=zz;break}}
  if(z>=0&&opt.highlightOnClick!==false)setFocus(focus===z?-1:z);else if(z<0&&opt.highlightOnClick!==false)setFocus(-1);
  if(typeof opt.onZone==='function')opt.onZone(focus>=0&&focus<=2?NAMES[focus]:(opt.highlightOnClick===false&&z>=0?NAMES[z]:null));
 }
 cv.addEventListener('click',onClick);cv.style.cursor='pointer';
 size();start();
 var inst={
  setTheme:function(t){themeOpt=t;theme=t==='auto'?(mq&&mq.matches?'dark':'light'):t;applyTheme();draw()},
  setColors:function(c){userColors=c||{};applyTheme();draw()},
  setFocus:function(n){var f=n==null?-1:NAMES.indexOf(n);setFocus(f)},
  destroy:function(){destroyed=true;if(raf)cancelAnimationFrame(raf);if(ro)ro.disconnect();else global.removeEventListener('resize',size);
   if(io)io.disconnect();document.removeEventListener('visibilitychange',vis);cv.removeEventListener('click',onClick);
   if(mq&&mq.removeEventListener)mq.removeEventListener('change',onMq);g.dispose();mat.dispose();renderer.dispose();
   if(renderer.forceContextLoss)renderer.forceContextLoss();if(cv.parentNode)cv.parentNode.removeChild(cv)}
 };
 function onMq(){if(themeOpt==='auto'){inst.setTheme('auto')}}
 if(mq&&mq.addEventListener)mq.addEventListener('change',onMq);
 return inst;
}
global.BrainViz={mountBrain:mountBrain,zones:NAMES.slice(0,3)};
})(window);
