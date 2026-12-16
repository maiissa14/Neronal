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
var VS='attribute float aZone;attribute float aSub;attribute float aShade;uniform vec3 uCol[20];uniform vec3 uGray;uniform float uFocus;uniform float uSize;uniform float uPR;uniform float uZc;uniform float uDark;uniform float uBd;'+
'varying vec3 vC;varying float vA;'+
'void main(){vec4 mv=modelViewMatrix*vec4(position,1.);int z=int(aZone+.5);vec3 c=uCol[0];'+
' for(int q=0;q<20;q++){if(q==z)c=uCol[q];}'+
' c=mix(c,vec3(uDark>.5?0.:1.),uBd>.5?aSub*(uDark>.5?.62:.5):aSub*(uDark>.5?.0:.28));'+
' float k=1.-aShade*.25;c*=uDark>.5?(1.+(-aShade)*.12):k;if(uDark>.5){float m=max(c.r,max(c.g,c.b));if(m>.82)c*=.82/m;}'+
' if(uFocus>=-.5&&abs(aZone-uFocus)>.5)c=uGray;'+
' vC=c;float depth=mv.z-uZc;vA=mix(.2,uDark>.5?.72:1.,smoothstep(-.9,.5,depth));'+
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
 var az0=new Float32Array(az),as0=new Float32Array(as),regions=null,nc=3,cache={};
 function partition(K){if(cache[K])return cache[K];
  var idx=[],i,j,k;for(i=0;i<N;i++)if(zone[i]<=2)idx.push(i);
  var sub=[];for(j=0;j<idx.length;j+=6)sub.push(idx[j]);
  var C=[],bi=0,by=-1e9;for(j=0;j<sub.length;j++){if(p[sub[j]*3+2]*-1>by){by=-p[sub[j]*3+2];bi=sub[j]}}
  C.push([p[bi*3],p[bi*3+1],p[bi*3+2]]);
  function d2(a,i2){var x=a[0]-p[i2*3],y=a[1]-p[i2*3+1],z=a[2]-p[i2*3+2];return x*x+y*y+z*z}
  while(C.length<K){var best=-1,bd=-1;for(j=0;j<sub.length;j++){var m=1e9;for(k=0;k<C.length;k++){var dd=d2(C[k],sub[j]);if(dd<m)m=dd}if(m>bd){bd=m;best=sub[j]}}C.push([p[best*3],p[best*3+1],p[best*3+2]])}
  for(var it=0;it<8;it++){var S=C.map(function(){return[0,0,0,0]});
   for(j=0;j<sub.length;j++){var s=sub[j],bk=0,bm=1e9;for(k=0;k<K;k++){var dd=d2(C[k],s);if(dd<bm){bm=dd;bk=k}}S[bk][0]+=p[s*3];S[bk][1]+=p[s*3+1];S[bk][2]+=p[s*3+2];S[bk][3]++}
   for(k=0;k<K;k++)if(S[k][3])C[k]=[S[k][0]/S[k][3],S[k][1]/S[k][3],S[k][2]/S[k][3]]}
  var order=C.map(function(c,ix){return ix}).sort(function(a,c){return (C[a][2]-C[c][2])||(C[c][1]-C[a][1])});
  var rank=[];order.forEach(function(ix,r){rank[ix]=r});
  var out=new Float32Array(N),bd=new Float32Array(N);
  for(i=0;i<N;i++){if(zone[i]<=2){var bk2=0,bm2=1e9,sm2=1e9;for(k=0;k<K;k++){var dd2=d2(C[k],i);if(dd2<bm2){sm2=bm2;bm2=dd2;bk2=k}else if(dd2<sm2)sm2=dd2}out[i]=rank[bk2];bd[i]=(sm2-bm2)/Math.max(bm2,1e-6)<.16?1:0}else out[i]=K+(zone[i]-3)}
  cache[K]={az:out,bd:bd};return cache[K]}
 var g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('aZone',new THREE.BufferAttribute(az,1));
 g.setAttribute('aSub',new THREE.BufferAttribute(as,1));g.setAttribute('aShade',new THREE.BufferAttribute(ash,1));
 g.computeBoundingSphere();
 var mq=global.matchMedia?global.matchMedia('(prefers-color-scheme: dark)'):null;
 var themeOpt=opt.theme||'auto',theme=themeOpt==='auto'?(mq&&mq.matches?'dark':'light'):themeOpt;
 var userColors=opt.colors||{};
 var uCol=[];for(var k=0;k<20;k++)uCol.push(new THREE.Color());
 var uGray=new THREE.Color();
 var mat=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,
  uniforms:{uCol:{value:uCol},uGray:{value:uGray},uFocus:{value:-1},uSize:{value:opt.pointSize||1.75},uPR:{value:1},uZc:{value:-6.4},uDark:{value:0},uBd:{value:0}}});
 function applyTheme(){var pal=PAL[theme];
  if(regions){var K=regions.length;for(var k=0;k<20;k++)uCol[k].set(k<K?regions[k].color:k===K?(userColors.centre||pal.centre):k===K+1?(userColors.hypophyse||pal.hypophyse):pal.gray)}
  else for(var k=0;k<5;k++)uCol[k].set(userColors[KEYS[k]]||pal[KEYS[k]]);
  uGray.set(pal.gray);mat.uniforms.uDark.value=theme==='dark'?1:0;
  mat.blending=THREE.NormalBlending;mat.needsUpdate=true;}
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
  var tn=Math.tan(17*Math.PI/180),dz=w<h?9.6:6.4;root.position.y=0;
  if(opt.fit){var f=fitDist(tn,cam.aspect);dz=f.d;root.position.y=-f.cy}
  cam.position.set(0,0,dz*(opt.zoom||1));mat.uniforms.uZc.value=-cam.position.z;mat.uniforms.uPR.value=pr*Math.min(1,Math.max(.6,Math.min(w,h)/700));
  cam.updateProjectionMatrix();draw();}
 var sm=null;
 function fitDist(tn,asp){
  if(!sm){var st=Math.max(1,Math.floor(N/9000)),a=[];for(var i=0;i<N;i+=st)a.push(p[i*3],p[i*3+1],p[i*3+2]);sm=a}
  var tilt=.18,cx=Math.cos(tilt),sx=Math.sin(tilt),NA=36,ymin=1e9,ymax=-1e9,i,k;
  for(k=0;k<NA;k++){var an=k*2*Math.PI/NA,ca=Math.cos(an),sa=Math.sin(an);
   for(i=0;i<sm.length;i+=3){var z1=-sm[i]*sa+sm[i+2]*ca,y1=sm[i+1]*cx-z1*sx;if(y1<ymin)ymin=y1;if(y1>ymax)ymax=y1}}
  var cy=(ymin+ymax)/2,m=opt.fitMargin||.9,d=0;
  for(k=0;k<NA;k++){var an2=k*2*Math.PI/NA,ca2=Math.cos(an2),sa2=Math.sin(an2);
   for(i=0;i<sm.length;i+=3){var x1=sm[i]*ca2+sm[i+2]*sa2,z2=-sm[i]*sa2+sm[i+2]*ca2,y2=sm[i+1]*cx-z2*sx,zz=sm[i+1]*sx+z2*cx;
    var dd=Math.max(zz+Math.abs(y2-cy)/(tn*m),zz+Math.abs(x1)/(tn*asp*m));if(dd>d)d=dd}}
  return{d:d,cy:cy}}
 function draw(){renderer.render(scene,cam)}
 function loop(t){raf=0;if(destroyed||!visible||document.hidden){last=0;return}
  if(auto){if(last)root.rotation.y+=speed*Math.min(.05,(t-last)/1000);last=t;draw();raf=requestAnimationFrame(loop)}else{last=0}}
 function start(){if(!raf&&auto&&visible&&!destroyed)raf=requestAnimationFrame(loop)}
 var ro=global.ResizeObserver?new ResizeObserver(size):null;if(ro)ro.observe(el);else global.addEventListener('resize',size);
 var io=global.IntersectionObserver?new IntersectionObserver(function(e){visible=e[0].isIntersecting;if(visible){last=0;start();draw()}}):null;if(io)io.observe(el);
 function vis(){if(!document.hidden){last=0;start()}}document.addEventListener('visibilitychange',vis);
 // clic : on prend le point le plus proche du pointeur parmi les points de l'avant du cerveau
 var ray=new THREE.Raycaster();ray.params.Points={threshold:.035};
 function nm(i){return regions?regions[i].name:NAMES[i]}
 function setFocus(f){focus=f;mat.uniforms.uFocus.value=f;draw()}
 function onClick(ev){
  var r=cv.getBoundingClientRect(),m=new THREE.Vector2(((ev.clientX-r.left)/r.width)*2-1,-((ev.clientY-r.top)/r.height)*2+1);
  root.updateMatrixWorld(true);cam.updateMatrixWorld(true);ray.setFromCamera(m,cam);
  var hits=ray.intersectObject(pts),z=-1;
  for(var i=0;i<hits.length;i++){var zz=az[hits[i].index];if(zz<nc){z=zz;break}}
  if(z>=0&&opt.highlightOnClick!==false)setFocus(focus===z?-1:z);else if(z<0&&opt.highlightOnClick!==false)setFocus(-1);
  if(typeof opt.onZone==='function')opt.onZone(focus>=0&&focus<nc?nm(focus):(opt.highlightOnClick===false&&z>=0?nm(z):null));
 }
 cv.addEventListener('click',onClick);cv.style.cursor='pointer';
 size();start();
 if(opt.regions&&opt.regions.length>1){regions=opt.regions.slice(0,16);nc=regions.length;{var pp0=partition(nc);az.set(pp0.az);as.set(pp0.bd);mat.uniforms.uBd.value=1;g.attributes.aZone.needsUpdate=true;g.attributes.aSub.needsUpdate=true}applyTheme();draw()}
 var inst={
  setTheme:function(t){themeOpt=t;theme=t==='auto'?(mq&&mq.matches?'dark':'light'):t;applyTheme();draw()},
  setAngle:function(a){root.rotation.y=a;draw()},snapshot:function(){draw();return cv.toDataURL('image/png')},
  setColors:function(c){userColors=c||{};applyTheme();draw()},
  setFocus:function(n){var f=-1;if(n!=null){if(regions){for(var i=0;i<regions.length;i++)if(regions[i].name===n)f=i}else f=NAMES.indexOf(n)}setFocus(f)},
  setRegions:function(list){var ok=list&&list.length>1;var want=ok?list.slice(0,16):null;var same=JSON.stringify(want)===JSON.stringify(regions);if(same)return;regions=want;nc=ok?want.length:3;{var pp=ok?partition(nc):null;az.set(ok?pp.az:az0);as.set(ok?pp.bd:as0);mat.uniforms.uBd.value=ok?1:0;g.attributes.aZone.needsUpdate=true;g.attributes.aSub.needsUpdate=true}focus=-1;mat.uniforms.uFocus.value=-1;applyTheme();draw()},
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
