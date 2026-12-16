/* Ouverture du site : le cerveau en points se rassemble (comme dans la vidéo de présentation), puis laisse place à l'appli.
   Une seule fois par session, environ 2,5 s, un appui (ou une touche) le passe, rien si « réduire les animations »,
   désactivable dans Paramètres > Apparence. Il ne retarde jamais l'appli : si le cerveau n'est pas prêt vite, on n'affiche rien. */
(function(){
'use strict';
var KEY_OFF='espace_intro_off',KEY_SEEN='espace_intro_seen';
try{
  if(localStorage.getItem(KEY_OFF)==='1'||sessionStorage.getItem(KEY_SEEN))return;
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  if(!window.THREE||!window.fetch)return;
  sessionStorage.setItem(KEY_SEEN,'1');
}catch(e){return}
var THREE=window.THREE,t0=performance.now(),gone=false,raf=0,renderer=null;
var sysLight=window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches;var bg=sysLight?'#f5f5f3':'#000',fg=sysLight?'#1c1c1e':'#fff';
try{var st=JSON.parse(localStorage.getItem('espace_v1')||'{}').set||{};if(/^#[0-9a-f]{6}$/i.test(st.bg||'')){bg=st.bg;var n=parseInt(bg.slice(1),16),L=(.299*(n>>16)+.587*(n>>8&255)+.114*(n&255))/255;fg=L>.55?'#1a1a1a':'#f2f2f2'}else if(st.theme==='light'){bg='#f6f5f1';fg='#1a1a1a'}}catch(e){}
var ov=document.createElement('div');ov.id='brainintro';ov.setAttribute('role','presentation');
ov.style.cssText='position:fixed;inset:0;z-index:10050;background:'+bg+';display:grid;place-items:center;transition:opacity .45s ease;cursor:pointer';
ov.innerHTML='<div style="position:absolute;bottom:calc(22px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font:13px system-ui,sans-serif;color:'+fg+';opacity:.45">Touche pour passer</div>';
document.body.appendChild(ov);
var handed=false;
function handoff(){if(handed||gone)return;var host=document.querySelector('#ob.intro .ibrain');if(!host||!renderer){end();return}handed=true;window.__introLive=true;
  var hint=ov.lastElementChild;if(hint&&hint.tagName==='DIV')hint.style.opacity='0';
  ov.style.transition='background-color .7s ease';ov.style.backgroundColor='transparent';ov.style.pointerEvents='none';
  var cv=renderer.domElement,r=host.getBoundingClientRect(),W=innerWidth,H=innerHeight,sc=Math.min(r.width/W,r.height/H)/0.78;sc=Math.max(.35,Math.min(1,sc));
  cv.style.transition='transform .7s cubic-bezier(.22,1,.36,1)';cv.style.transformOrigin='50% 50%';cv.style.transform='translate('+((r.left+r.width/2)-W/2)+'px,'+((r.top+r.height/2)-H/2)+'px) scale('+sc+')';
  (function watch(){if(gone)return;if(!document.querySelector('#ob.intro .ibrain'))return end();setTimeout(watch,150)})()}
function end(){if(gone)return;window.__introLive=false;gone=true;ov.style.opacity='0';setTimeout(function(){cancelAnimationFrame(raf);try{renderer&&renderer.dispose();renderer&&renderer.forceContextLoss()}catch(e){}ov.remove()},460)}
ov.addEventListener('pointerdown',function(){if(!handed)end()});addEventListener('keydown',function(){if(!handed)end()},{once:true});
var slow=setTimeout(function(){if(!renderer)end()},5000);   // cerveau pas prêt : on n'attend pas
fetch('lib/points.bin').then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}).then(function(buf){
  if(gone)return;clearTimeout(slow);
  var dv=new DataView(buf);if(String.fromCharCode(dv.getUint8(0),dv.getUint8(1),dv.getUint8(2),dv.getUint8(3))!=='BRN1')throw 0;
  var N=dv.getUint32(4,true),pos16=new Int16Array(buf.slice(8,8+N*6)),SC=0.019,CEN=[0,-19,5],step=N>90000?2:1,M=Math.floor(N/step);
  var p=new Float32Array(M*3),s=new Float32Array(M*3),d=new Float32Array(M);
  for(var i=0,j=0;j<M;i+=step,j++){var x=pos16[i*3]/100,y=pos16[i*3+1]/100,z=pos16[i*3+2]/100;
    p[j*3]=(x-CEN[0])*SC;p[j*3+1]=(z-CEN[2])*SC;p[j*3+2]=-(y-CEN[1])*SC;
    var u=Math.random()*2-1,a=Math.random()*6.2832,r=3+Math.random()*5,q=Math.sqrt(1-u*u);
    s[j*3]=r*q*Math.cos(a)*1.6;s[j*3+1]=r*q*Math.sin(a);s[j*3+2]=r*u;d[j]=Math.random()*.45}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('aStart',new THREE.BufferAttribute(s,3));g.setAttribute('aDel',new THREE.BufferAttribute(d,1));
  var mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:{value:0},uPR:{value:1},uCol:{value:new THREE.Color(fg)},uA:{value:1}},
    vertexShader:'attribute vec3 aStart;attribute float aDel;uniform float uT;uniform float uPR;varying float vA;'+
      'void main(){float k=clamp((uT-aDel)/.55,0.,1.);k=1.-pow(1.-k,3.);vec3 q=mix(aStart,position,k);vec4 mv=modelViewMatrix*vec4(q,1.);'+
      'vA=mix(.35,.85,k);gl_PointSize=max(1.,1.6*uPR*(6.4/-mv.z));gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform vec3 uCol;uniform float uA;varying float vA;void main(){vec2 c=gl_PointCoord-.5;if(dot(c,c)>.25)discard;gl_FragColor=vec4(uCol,vA*uA);}'});
  renderer=new THREE.WebGLRenderer({antialias:false,alpha:true,powerPreference:'low-power'});renderer.setClearColor(0x000000,0);
  var pr=Math.min(window.devicePixelRatio||1,2),W=innerWidth,H=innerHeight;renderer.setPixelRatio(pr);renderer.setSize(W,H);
  mat.uniforms.uPR.value=pr*Math.min(1,Math.max(.6,Math.min(W,H)/700));
  var cv=renderer.domElement;cv.style.cssText='position:absolute;inset:0;width:100%;height:100%';ov.insertBefore(cv,ov.firstChild);
  var scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(34,W/H,.1,60),pts=new THREE.Points(g,mat);pts.frustumCulled=false;
  var root=new THREE.Group();root.add(pts);root.rotation.set(.18,1.35,0);scene.add(root);cam.position.set(0,0,W<H?9.6:6.4);
  var start=performance.now();setTimeout(function(){document.querySelector('#ob.intro .ibrain')?handoff():end()},2900);
  (function loop(now){if(gone&&ov.style.opacity==='0')return;raf=requestAnimationFrame(loop);
    var t=(now-start)/1000;mat.uniforms.uT.value=t/1.5;root.rotation.y=1.35+t*.22;renderer.render(scene,cam);
    if(t>2.3&&!handed){document.querySelector('#ob.intro .ibrain')?handoff():end()}})(start);
}).catch(function(){end()});
})();
