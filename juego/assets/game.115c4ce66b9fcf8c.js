(()=>{'use strict';
const sound=typeof WinterAudio!=='undefined'?new WinterAudio():null;
const runners={nico:{coat:'#ed7955',sleeve:'#f29b6d',hat:'#d75742',scarf:'#e9cb75',skin:'#f1c299'},luna:{coat:'#43aaa0',sleeve:'#6bc5b4',hat:'#277d7c',scarf:'#f48ea0',skin:'#bc8568'},teo:{coat:'#8777bc',sleeve:'#a393d0',hat:'#63518f',scarf:'#b8e1ce',skin:'#e6b390'}};
const motionPreference=window.matchMedia?.('(prefers-reduced-motion: reduce)');
let lastHit=null,finishAnnounced=false,captureStartY=0;
const earnedMedals=new Set();
let feedback=[],announcedLevel=1,toastPriority=0;
let runPhase=0,krampusPhase=0,crouchBlend=0,landingTime=0,patternQueue=[],lastPattern=-1;
let character=['nico','luna','teo'][Math.floor(Math.random()*3)],nextChar=null,renderScale=1,reducedMotion=!!motionPreference?.matches,motionChosen=false;
const $=id=>document.getElementById(id),canvas=$('game'),c=canvas.getContext('2d');
let W=1280,H=720,ground=570,px=420,state='ready',t=0,last=0,dist=0,speed=310,spawn=1.8,objects=[],y=0,vy=0,slide=0,hits=0,inv=0,boost=0,cookies=0,toastTime=0,mode='infinite',combo=0,shield=false,particles=[],jumpBuffer=0,zone=-1,shake=0,endElapsed=0,spawnCount=0,dustClock=0,runTime=0,bestCombo=0,totalDodged=0,totalHits=0,countdown=0,countBeat=0,gesture=null,lesson=0,practiceFeedback='',muted=true,best=0;
let jumpHeld=false,downHeld=false,whip=null,whipClock=14,runRequest=null;const api=window.krampusApi||null;
const records={escape:0,infinite:0};let legacyBest=0,recordTarget=0,recordAnnounced=false;
function validRecord(value){return typeof value==='number'&&Number.isFinite(value)&&value>=0?Math.floor(value):0}
try{legacyBest=validRecord(Number(localStorage.getItem('krampus-best')));const saved=JSON.parse(localStorage.getItem('krampus-records-v2')||'{}');records.escape=Math.min(1500,validRecord(saved?.escape));records.infinite=validRecord(saved?.infinite)}catch{}
function displayRecord(){best=records[mode]||0;$('best').innerHTML=(mode==='practice'?'—':best)+' <em>m</em>';const label=$('bestLabel'),legacy=$('legacyRecord');if(label)label.textContent=mode==='infinite'?'TU RÉCORD':mode==='practice'?'SIN RÉCORD':'RÉCORD ESCAPAR';if(legacy){legacy.hidden=legacyBest===0;legacy.textContent='Marca anterior: '+legacyBest+' m (la versión anterior no guardaba el modo).'}}displayRecord();
function checkRecord(){if(mode!=='practice'&&!recordAnnounced&&recordTarget>0&&Math.floor(dist)>recordTarget){recordAnnounced=true;signal('¡SUPERASTE TU RÉCORD!','#ffb37a');say('¡Nueva mejor marca! Sigue corriendo.',1)}}

function resize(){const previousPx=px,previousW=W;const r=canvas.getBoundingClientRect();W=Math.max(360,Math.min(2000,r.width/r.height*720));renderScale=Math.min(2,Math.max(1,(window.devicePixelRatio||1)*r.height/720));canvas.width=Math.round(W*renderScale);canvas.height=Math.round(720*renderScale);px=W<800?W*.39:420;if(previousW!==W&&['play','paused'].includes(state)){const ratio=(W-px)/(previousW-previousPx);for(const o of objects)o.x=px+(o.x-previousPx)*ratio;if(state==='play')pause()}}resize();window.addEventListener('resize',resize);
function tone(f,d=.13){sound?.note(f,d,.11)}
function say(s,priority=0){if(toastTime>0&&priority<toastPriority)return;$('toast').textContent=s;toastTime=priority?2.2:1.6;toastPriority=priority}
// Avisos en la esquina superior izquierda, bajo la distancia. Los repetidos se agrupan (+3 GALLETAS).
const FB_LIFE=1.7;let fbX=30,fbY=120,fbDirty=true;window.addEventListener('resize',()=>{fbDirty=true});
function fbLayout(){fbDirty=false;const hb=document.querySelector('.hud>div'),ar=canvas.getBoundingClientRect();if(!hb||!ar.height)return;const r=hb.getBoundingClientRect(),k=720/ar.height,offX=Math.max(0,(W-ar.width*k)/2);fbX=offX+(r.left-ar.left)*k;fbY=(r.bottom-ar.top)*k+12}
function signal(text,color='#f5d080'){const same=feedback.find(f=>f.key===text);
  if(same){same.count++;same.life=FB_LIFE;same.born=performance.now();feedback=feedback.filter(f=>f!==same).concat(same);return}
  feedback.push({key:text,text,color,count:1,life:FB_LIFE,born:performance.now()});feedback=feedback.slice(-3)}
function fbText(f){if(f.count<2)return f.text;if(f.key==='+1 GALLETA')return '+'+f.count+' GALLETAS';return f.text+' ×'+f.count}
function drawFeedback(){if(!['play','paused'].includes(state)||!feedback.length)return;if(fbDirty)fbLayout();c.save();const small=W<800;c.font='600 '+(small?12:16)+'px Spectral, Georgia';c.textAlign='left';c.textBaseline='middle';
  const h=small?22:30,gap=small?5:8,now=performance.now();
  for(let i=0;i<feedback.length;i++){const f=feedback[feedback.length-1-i],age=(now-f.born)/1000,inn=reducedMotion?1:Math.min(1,age*7),pop=reducedMotion?1:1+.12*Math.max(0,1-age*6);
    const text=fbText(f),w=c.measureText(text).width+(small?24:30),x=fbX-(1-inn)*26,y=fbY+i*(h+gap);
    c.globalAlpha=Math.min(1,f.life*2.5)*inn;
    rect(x,y,w,h,'#14100eeb',8);c.fillStyle=f.color;c.fillRect(x,y+5,3,h-10);
    c.save();c.translate(x+(small?12:16),y+h/2);c.scale(pop,pop);c.fillText(text,0,1);c.restore()}
  c.restore()}
function refreshDanger(){if(state==='over'){$('dangerBar').style.background='#f47b5c';$('dangerBar').style.width='100%';$('dangerLabel').textContent='¡KRAMPUS TE ATRAPÓ!';return}if(state==='won'){$('dangerBar').style.width='0%';$('dangerLabel').textContent='¡ESTÁS A SALVO!';return}const level=hits>1.7?2:hits>.7?1:0;$('dangerBar').style.width=(15+hits*27)+'%';$('dangerBar').style.background=['#cdbd9c','#ff8a3d','#d4282a'][level];$('dangerLabel').textContent=['KRAMPUS TE SIGUE','¡KRAMPUS SE ACERCA!','¡LO TIENES ENCIMA!'][level]}


// Tutorial de las primeras partidas: antes de cada obstáculo se congela el tiempo hasta que el jugador hace el movimiento.
const TUTO_KEY='krampus_tutorial',tutoTouch=matchMedia('(pointer: coarse)').matches;
const TUTO=[
 {need:'jump',type:'log',lead:.34,gap:72,title:'¡Salta el tronco!',keys:'Pulsa <kbd>↑</kbd> o <kbd>ESPACIO</kbd>',touch:'Toca <b>SALTAR</b> o desliza hacia arriba',key:'↑',btn:'jump'},
 {need:'slide',type:'branch',lead:.26,gap:80,title:'¡Deslízate por debajo!',keys:'Pulsa <kbd>↓</kbd>',touch:'Toca <b>DESLIZAR</b> o desliza hacia abajo',key:'↓',btn:'slide'},
 {need:'slide',type:'whip',title:'¡La cadena de Krampus!',keys:'Cuando veas el <b>!</b> sobre Krampus, deslízate: pulsa <kbd>↓</kbd>',touch:'Cuando veas el <b>!</b> sobre Krampus, toca <b>DESLIZAR</b>',key:'↓',btn:'slide'}];
let tuto=null,tutoLift=0;
function tutoDone(){try{return localStorage.getItem(TUTO_KEY)==='1'}catch{return false}}
function tutoUI(hide){const box=$('tutoCoach');if(!box)return;const on=!hide&&!!tuto&&tuto.frozen&&state==='play';box.hidden=!on;for(const id of ['jump','slide'])$(id)?.classList.remove('tuto-glow');if(!on)return;const st=TUTO[tuto.step];$('tutoStep').textContent=(tuto.step+1)+' / 3';$('tutoTitle').textContent=st.title;$('tutoHint').innerHTML=tutoTouch?st.touch:st.keys;$('tutoKey').textContent=st.key;$(st.btn)?.classList.add('tuto-glow')}
function tutoFreeze(){tuto.paused=tuto.frozen=true;jumpHeld=downHeld=false;gesture=null;tutoUI();tone(520,.12)}
function tutoInput(){const st=TUTO[tuto.step];if(st.need==='jump'){if(slide>0)slide=0;if(vy<0){tuto.frozen=false;tuto.acted=true;tutoLift=.5;tutoUI()}}else{if(vy<0){vy=0;y=0}if(slide>0){tuto.frozen=false;tuto.acted=true;slide=Math.max(slide,1.05);tutoUI()}}}
function tutoNext(ok){tuto.on=false;tuto.acted=false;tuto.obj=null;tuto.paused=false;if(!ok){tuto.wait=.9;say('Casi… intentémoslo otra vez',2);return}tuto.step++;tone(780,.15);if(tuto.step>=TUTO.length){tuto=null;tutoUI(true);try{localStorage.setItem(TUTO_KEY,'1')}catch{}signal('¡AHORA SÍ, CORRE!','#f5d080');say('Ya sabes lo básico. ¡Que no te alcance Krampus!',2);spawn=1.3;whipClock=10+Math.random()*5;return}tuto.wait=1;signal('¡BIEN!','#f5d080')}
function tutoSpawn(dt){if(tuto.wait>0){tuto.wait-=dt;return}const st=TUTO[tuto.step];const ready=y===0&&vy===0&&slide<=0;
 if(st.type==='whip'){if(!tuto.on){if(objects.some(o=>o.type!=='cookie'))return;tuto.on=true;tuto.failed=false;whip={t:0,hit:false,lashed:false};signal('¡LA CADENA!','#ff8a3d');sound?.growl(.9);return}
  if(whip&&!tuto.paused&&whip.t>=.6&&ready)tutoFreeze();if(!whip)tutoNext(!tuto.failed);return}
 if(!tuto.on){tuto.on=true;tuto.failed=false;tuto.obj={x:W+55,type:st.type,hit:false};objects.push(tuto.obj);return}
 const o=tuto.obj;if(!tuto.paused&&ready&&(o.x-px)<=Math.max(speed*st.lead,st.gap))tutoFreeze();if(tuto.acted&&st.need==='slide'&&!o.passed)slide=Math.max(slide,.15);if(o.passed||o.x<-150)tutoNext(!tuto.failed)}
function start(){character=nextChar||character;nextChar=pickOther(character);$('menuInfo').hidden=true;captureStartY=0;whip=null;whipClock=12+Math.random()*6;jumpHeld=downHeld=false;runRequest=null;$('oracleLine').hidden=true;$('share').hidden=true;$('rankBox').hidden=true;if(mode==='infinite')openRun();finishAnnounced=false;earnedMedals.clear();displayRecord();recordTarget=best;recordAnnounced=false;lastHit=null;feedback=[];announcedLevel=1;toastTime=toastPriority=0;landingTime=0;patternQueue=[];lastPattern=-1;runPhase=krampusPhase=0;crouchBlend=0;state='play';$('runStats').hidden=mode==='practice';$('pause').setAttribute('aria-label','Pausar juego');lesson=0;practiceFeedback='';$('restart').hidden=true;$('practiceCoach').hidden=mode!=='practice';$('practiceSteps').textContent='1 / 3';updatePracticeGuide();$('characterPicker').hidden=true;runTime=bestCombo=totalDodged=totalHits=countdown=countBeat=0;gesture=null;$('countdown').hidden=true;$('results').hidden=true;$('overlay').classList.remove('results-mode');dist=0;speed=310;spawn=1.8;objects=[];particles=[];endElapsed=0;spawnCount=0;dustClock=0;sound?.stop();combo=0;shield=false;jumpBuffer=0;zone=-1;shake=0;y=vy=slide=hits=inv=boost=cookies=0;$('modes').hidden=true;$('runInfo').hidden=false;refreshHUD();$('overlay').classList.add('hidden');$('pause').textContent='Ⅱ';$('toast').textContent='';tone(660);tuto=(mode!=='practice'&&!tutoDone())?{step:0,wait:1.4,on:false,frozen:false}:null;tutoLift=0;tutoUI()}
function jump(){if(state!=='play'||countdown>0)return;jumpBuffer=.15;if(y===0){slide=0;landingTime=0;vy=-700;jumpBuffer=0;tone(480);burst(px,ground,'#edf2e0',8)}}
function pressJump(){jumpHeld=true;jump()}
function duck(){if(state!=='play'||countdown>0)return;if(y<0)vy=Math.max(vy,850);slide=Math.max(.72,.35+150/speed)}
function pause(){if(state==='play'){state='paused';$('restart').hidden=false;$('practiceCoach').hidden=true;tutoUI(true);countdown=0;gesture=null;$('countdown').hidden=true;$('pause').setAttribute('aria-label','Continuar juego');sound?.stop();$('toast').textContent='';show('EN PAUSA','Respira… Krampus también necesita un descanso.','SEGUIR CORRIENDO');$('pause').textContent='▶'}else if(state==='paused'){state='play';$('restart').hidden=true;$('practiceCoach').hidden=mode!=='practice';tutoUI();countdown=3;countBeat=3;$('countdown').hidden=false;$('countNumber').textContent='3';tone(440,.1);$('pause').setAttribute('aria-label','Pausar juego');$('overlay').classList.add('hidden');$('pause').textContent='Ⅱ'}}
function show(title,msg,button){$('eyebrow').textContent=state==='over'?'LA NOCHE TODAVÍA NO TERMINA':'UN MOMENTO DE CALMA';$('title').textContent=title;$('message').textContent=msg;$('play').textContent=button;$('hint').textContent=state==='over'?'Cada carrera es una nueva oportunidad.':'Pulsa P o el botón para continuar.';$('overlay').classList.remove('hidden')}
function end(won=false){tuto=null;tutoUI(true);if(mode==='practice'){finishPractice();return}$('practiceCoach').hidden=true;$('restart').hidden=true;$('characterPicker').hidden=false;$('runInfo').hidden=true;endElapsed=0;captureStartY=y;y=vy=slide=0;if(won){crouchBlend=landingTime=0;inv=boost=shake=0}sound?.stop();state=won?'won':'over';$('toast').textContent='';$('modes').hidden=false;shield=false;refreshHUD();$('score').innerHTML=String(Math.floor(dist)).padStart(4,'0')+' <em>m</em>';const score=Math.floor(dist);const newRecord=score>best;if(score>best){best=score;records[mode]=score;try{localStorage.setItem('krampus-records-v2',JSON.stringify(records))}catch{}}$('best').innerHTML=best+' <em>m</em>';show(won?'¡A SALVO!':'¡AL SACO!',won?`Llegaste al refugio con ${cookies} galletas. ¡Esta Navidad te salvaste!`:`Krampus te atrapó a los ${score.toLocaleString('es-CO')} metros. Recogiste ${cookies} galletas.`, 'VOLVER A JUGAR');$('eyebrow').textContent=won?'EL REFUGIO ESTÁ A SALVO':'LA NOCHE TODAVÍA NO TERMINA';$('hint').textContent=resultAdvice(won);renderResults(won,newRecord);whip=null;afterRun(won,score);if(won){sound?.celebrate();for(let i=0;i<(reducedMotion?0:50);i++)particles.push({x:px+(Math.random()-.5)*200,y:ground-160-Math.random()*120,vx:(Math.random()-.5)*150,vy:-100-Math.random()*140,life:1.8,color:['#f5cf78','#a5e9cf','#f78e70'][i%3]})}else{tone(100,.4);sound?.growl()}$('overlay').classList.add('hidden')}
$('character').addEventListener('change',()=>{const next=$('character').value;if(runners[next]&&['ready','over','won','trained'].includes(state))character=next});
$('play').onclick=()=>state==='paused'?pause():start();$('pause').onclick=pause;for(const value of ['escape','infinite','practice'])$(value).onclick=()=>selectMode(value);$('restart').onclick=()=>{if(state==='paused')start()};async function setSound(on){muted=!(await sound?.enable(on));$('sound').textContent='Sonido: '+(muted?'no':'sí');$('sound').setAttribute('aria-label',muted?'Activar sonido':'Silenciar sonido');$('sound').setAttribute('aria-pressed',String(!muted));try{localStorage.setItem('krampus_sonido',muted?'0':'1')}catch{}if(!muted)tone(700)}
$('sound').onclick=()=>setSound(muted);
// si en la página el sonido estaba activado, se enciende con el primer toque o tecla (el navegador exige un gesto)
{let pref=true;try{pref=localStorage.getItem('krampus_sonido')!=='0'}catch{}if(pref&&sound){const first=e=>{removeEventListener('pointerdown',first,true);removeEventListener('keydown',first,true);if(muted&&e.target?.id!=='sound')setSound(true)};addEventListener('pointerdown',first,true);addEventListener('keydown',first,true)}}
for(const [id,press,release] of [['jump',pressJump,()=>{jumpHeld=false}],['slide',()=>{downHeld=true;duck()},()=>{downHeld=false}]]){const button=$(id);button.addEventListener('pointerdown',e=>{e.preventDefault();press()});for(const ev of ['pointerup','pointercancel','pointerleave'])button.addEventListener(ev,release);button.addEventListener('click',e=>{if(e.detail===0){press();setTimeout(release,250)}})}
canvas.addEventListener('pointerdown',e=>{if(state!=='play'||countdown>0||!['touch','pen'].includes(e.pointerType))return;e.preventDefault();gesture={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.abs(dy)>=28&&Math.abs(dy)>Math.abs(dx)*1.2){e.preventDefault();dy<0?(jumpHeld=true,jump()):duck();gesture=null}});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{gesture=null});
$('settingsOpen').onclick=()=>{if(state==='play')pause();$('settings').showModal()};$('settingsClose').onclick=()=>{$('settings').close()};
$('volume').addEventListener('input',()=>{const value=Math.max(0,Math.min(100,Number($('volume').value)||0));sound?.setVolume(value/100);$('volumeValue').textContent=value+'%'});
function applyMotion(){ $('reduceEffects').checked=reducedMotion;document.documentElement?.classList?.toggle('reduced-effects',reducedMotion);if(reducedMotion){particles=[];shake=0} }
$('reduceEffects').addEventListener('change',()=>{motionChosen=true;reducedMotion=$('reduceEffects').checked;applyMotion()});motionPreference?.addEventListener?.('change',e=>{if(!motionChosen){reducedMotion=e.matches;applyMotion()}});applyMotion();
const fullscreenButton=$('fullscreen');fullscreenButton.hidden=!(document.fullscreenEnabled&&document.documentElement?.requestFullscreen);
fullscreenButton.onclick=async()=>{if(state==='play')pause();try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();$('displayStatus').textContent=''}catch{$('displayStatus').textContent='Este navegador no permitió activar pantalla completa.';if(!$('settings').open)$('settings').showModal()}};
document.addEventListener('fullscreenchange',()=>{const active=!!document.fullscreenElement;fullscreenButton.setAttribute('aria-label',active?'Salir de pantalla completa':'Pantalla completa');fullscreenButton.setAttribute('aria-pressed',String(active));fullscreenButton.title=active?'Salir de pantalla completa':'Pantalla completa';resize()});
$('helpOpen').onclick=()=>{if(state==='play')pause();$('help').showModal()};$('helpClose').onclick=()=>{$('help').close()};
window.addEventListener('keydown',e=>{if($('privacy').open||$('help').open||$('settings').open)return;if(['SELECT','INPUT','TEXTAREA'].includes(e.target?.tagName))return;if(e.code==='Space'&&['BUTTON','A','SELECT'].includes(e.target?.tagName))return;if(['ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();if(e.repeat)return;if(e.code==='ArrowUp'||e.code==='Space'){if(state==='ready'||state==='over'||state==='won'||state==='trained')start();else pressJump()}if(e.code==='ArrowDown'){downHeld=true;duck()}if(e.code==='KeyR')retry();if(e.code==='KeyP'||e.code==='Escape')pause()});
window.addEventListener('keyup',e=>{if(e.code==='ArrowUp'||e.code==='Space')jumpHeld=false;if(e.code==='ArrowDown')downHeld=false});
window.addEventListener('blur',()=>{jumpHeld=downHeld=false;if(state==='play')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')pause()});
$('privacyOpen').onclick=()=>{if(state==='play')pause();$('privacy').showModal();history.replaceState(null,'','#privacidad')};$('privacyClose').onclick=()=>{$('privacy').close();history.replaceState(null,'',location.pathname)};$('erase').onclick=()=>{for(const key of ['krampus-best','krampus-records-v2','krampus_tutorial']){try{localStorage.removeItem(key)}catch{}}records.escape=records.infinite=legacyBest=recordTarget=0;displayRecord();$('erase').textContent='Récords borrados'};if(location.hash==='#privacidad')$('privacy').showModal();
function rect(x,y,w,h,col,r=0){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function ellipse(x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
function path(points,col,stroke,width=2){c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));if(col){c.closePath();c.fillStyle=col;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke()}}
// Illustrated winter world. All coordinates remain in logical game pixels.
function gradient(x,y,x2,y2,stops){const g=c.createLinearGradient(x,y,x2,y2);stops.forEach(([at,color])=>g.addColorStop(at,color));return g}
function glow(x,y,r,color){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#00000000');ellipse(x,y,r,r,g)}
function curve(points,color,width){c.beginPath();c.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=6)c.bezierCurveTo(...points.slice(i,i+6));c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke()}
function pine(x,g,s,distant=false){c.save();c.translate(x,g);c.scale(s,s);rect(-5,-140,10,140,'#322e28');for(let j=0;j<4;j++){const top=-228+j*45,wide=32+j*14;path([[0,top],[-wide*.52,top+43],[-wide*.4,top+39],[-wide,top+78],[-wide*.6,top+75],[-wide*1.2,top+96],[wide*1.1,top+96],[wide*.55,top+66],[wide*.7,top+69]],distant?'#443f37':gradient(-wide,0,wide,0,[[0,'#34302a'],[.6,'#514c42'],[1,'#666053']]));if(!distant)path([[0,top],[-wide*.52,top+43],[-wide*.4,top+39],[-wide*.76,top+66],[-wide*.2,top+58],[wide*.12,top+66],[wide*.6,top+65]],'#baaf98')}c.restore()}
function cottage(x,g,w,h,index){c.save();c.translate(x,g);const warm=index%2===0;rect(0,-h,w,h,gradient(0,-h,w,0,[[0,warm?'#5d574c':'#504b41'],[1,'#302c27']]),3);path([[w,-h],[w+20,-h-5],[w+20,-5],[w,0]],'#332f29');for(let yy=-h+16;yy<0;yy+=22){path([[2,yy],[w-2,yy]],null,'#8b837122',1)}rect(w*.69,-h-57,15,45,'#47423a');rect(w*.67,-h-61,22,6,'#d7cbb0',3);if(!reducedMotion)for(let k=0;k<3;k++){let age=(t*.26+k/3)%1;ellipse(w*.75-age*25,-h-65-age*53,5+age*15,5+age*7,'#c2b89f'+Math.floor((1-age)*24).toString(16).padStart(2,'0'))}path([[-15,-h],[w*.47,-h-79],[w+19,-h],[w+8,-h+9],[-15,-h+9]],'#25221e');path([[-16,-h],[w*.47,-h-83],[w+22,-h],[w+9,-h+4],[w*.46,-h-66],[0,-h+8]],'#d5caaf');path([[w*.47,-h-83],[w+22,-h],[w+7,-h+4],[w*.46,-h-66]],'#bab099');for(let k=0;k<4;k++)path([[8+k*w/4,-h+4],[11+k*w/4,-h+16+k%2*6],[14+k*w/4,-h+4]],'#e2d6ba');for(let k=0;k<2;k++){const wx=17+k*(w-57);glow(wx+15,-h+46,44,'#fbbd5130');rect(wx-4,-h+18,36,47,'#2f2b26',3);rect(wx,-h+22,28,37,gradient(0,-h+22,0,-h+59,[[0,'#e89550'],[1,'#ffe5a0']]),8);rect(wx+12,-h+22,3,38,'#5b4b45');rect(wx,-h+2+40,28,3,'#5b4b45');rect(wx-5,-h+62,38,5,'#c7bca3',2)}rect(w*.43,-60,w*.22,60,'#2e2a24',7);rect(w*.46,-52,w*.16,27,'#eab66d',4);ellipse(w*.60,-23,2,2,'#e8cc80');curve([-5,-h+15,w*.2,-h+35,w*.75,-h+35,w+5,-h+14],'#38332d',4);for(let k=0;k<9;k++){const lx=k*w/8;const ly=-h+16+Math.sin(k/8*Math.PI)*14;ellipse(lx,ly,2.8,3.5,k%3?'#f6cf85':'#ff8f68')}c.restore()}
function lantern(x,g,s=1){c.save();c.translate(x,g);c.scale(s,s);ellipse(0,0,23,4,'#716a5c44');rect(-5,-185,10,185,'#2e2b25',3);rect(-12,-10,24,10,'#3d3931',3);curve([0,-180,0,-215,38,-216,38,-190],'#302c27',5);glow(38,-165,100,'#f9c46926');path([[25,-185],[51,-185],[47,-151],[29,-151]],gradient(0,-185,0,-151,[[0,'#ffe8ad'],[1,'#dc954c']]));path([[22,-185],[38,-200],[54,-185]],'#37332c');rect(22,-188,32,5,'#d6caaf',2);path([[25,-185],[29,-151],[47,-151],[51,-185]],null,'#3a362f',3);path([[38,-184],[38,-151]],null,'#5a4b3e',2);c.restore()}
// Blend over 180 metres; distance freezes naturally with pause and countdown.
function landscapeWeights(distance=dist,gameMode=mode){
  if(gameMode==='practice')return [1,0,0];
  const d=Math.max(0,distance),stage=Math.floor(d/500),boundary=(stage+1)*500;
  let from=stage,to=stage+1,progress=(d-(boundary-90))/180;
  if(d%500<90&&stage>0){from=stage-1;to=stage;progress=(d-(stage*500-90))/180}
  progress=Math.max(0,Math.min(1,progress));progress=progress*progress*(3-2*progress);
  const weights=[0,0,0],index=n=>gameMode==='infinite'?n%3:Math.min(2,n);
  weights[index(from)]+=1-progress;weights[index(to)]+=progress;return weights;
}
function checkFinalStretch(){if(state==='play'&&mode==='escape'&&dist>=1400&&dist<1500&&!finishAnnounced){finishAnnounced=true;signal('¡ÚLTIMOS 100 METROS!','#d3c8ad');say('¡El refugio está cerca! Sigue hasta la puerta.',1)}}
function landscapeLayers(weights){return {village:weights[0]+weights[2]*.28,trees:weights[1]+weights[2]*.48}}
// Stable world IDs prevent houses and trees from changing shape at scroll wraps.
function scenery(step,offset,draw){const first=Math.floor(offset/step)-2;for(let id=first;id<=Math.ceil((offset+W)/step)+1;id++)draw(id*step-offset,((id%6)+6)%6)}
function background(){const groundScroll=dist*12,scroll=groundScroll*.55,weights=landscapeWeights(),forest=weights[1],layers=landscapeLayers(weights);const sky='rgb('+[67,29,27].map((v,i)=>Math.round(v+([35,23,20][i]-v)*forest)).join(',')+')';rect(0,0,W,H,gradient(0,0,0,H,[[0,'#1c1a16'],[.4,sky],[.76,'#736c5d'],[1,'#c4b9a1']]));
// A restrained aurora and moonlight behind the mountain silhouettes.
c.save();c.globalAlpha=.12;curve([-100,235,W*.3,45,W*.55,300,W+100,60],'#b0a690',46);c.globalAlpha=.07;curve([-100,270,W*.3,80,W*.55,340,W+100,100],'#d0c5aa',70);c.restore();
for(let i=0;i<65;i++){const sx=(i*193+31)%W,sy=35+(i*73)%285;ellipse(sx,sy,i%9===0?1.7:.8,i%9===0?1.7:.8,i%3?'#d4c9ae90':'#fff0c5')}
const mx=W*.77;glow(mx,143,124,'#d8ccb126');ellipse(mx,143,46,46,'#d4c8ae');ellipse(mx-9,132,36,36,'#f0edcf');ellipse(mx+15,156,8,11,'#c5baa1');ellipse(mx-13,119,5,7,'#ccc1a7');
for(let layer=0;layer<2;layer++)scenery(370,scroll*(.025+layer*.025),(x,id)=>{const peak=245+layer*75+(id%2)*35;path([[x-90,500],[x+145,peak],[x+360,500]],layer?'#454038':'#48433a');path([[x+145,peak],[x+91,peak+70],[x+127,peak+57],[x+148,peak+88],[x+163,peak+62],[x+191,peak+77]],layer?'#8d8473':'#aba28c');path([[x+145,peak],[x+360,500],[x+210,500]],layer?'#39352e':'#3d3931')});
scenery(110,scroll*.12,(x,id)=>pine(x,ground-35,.65+(id%3)*.16,true));
c.save();c.globalAlpha=layers.village;if(layers.village>0)scenery(230,scroll*.27,(x,id)=>cottage(x,ground-26,145+(id%2)*25,112+(id%3)*16,id));c.restore();
if(layers.trees>0){c.save();c.globalAlpha=layers.trees;scenery(175,scroll*.29,(x,id)=>pine(x,ground-14,1.3+(id%3)*.15));for(let i=0;i<10;i++){const fx=((i*197-scroll*.2)%(W+100)+W+100)%(W+100);glow(fx,390+Math.sin(reducedMotion?i:t+i)*15,14,'#d1c5ab35');ellipse(fx,390+Math.sin(reducedMotion?i:t+i)*15,1.6,1.6,'#daceb3')}c.restore()}
scenery(460,scroll*.46,(x,id)=>pine(x+145,ground-8,.77+(id%2)*.1));
c.save();c.globalAlpha=1-forest;if(forest<1)scenery(470,scroll*.6,x=>lantern(x+330,ground-6,.85+.33*weights[2]/(1-forest)));c.restore();
c.save();c.globalAlpha=forest;rect(0,0,W,ground,'#a0978312');c.globalAlpha=weights[2];rect(0,0,W,ground,'#e9bd7a18');c.restore();
path([[0,ground-10],[W*.2,ground-20],[W*.5,ground-9],[W*.8,ground-18],[W,ground-11],[W,H],[0,H]],gradient(0,ground-18,0,H,[[0,'#dfd3b7'],[.08,'#cbbfa6'],[.5,'#a29884'],[1,'#807969']]));
curve([0,ground+8,W*.3,ground-3,W*.55,ground+21,W,ground+2],'#e5d8bc',3);for(let i=0;i<W/65+1;i++){const x=((i*97-groundScroll)%(W+100)+W+100)%(W+100);ellipse(x,ground+43+i%3*24,15+i%4*3,2,'#655f521c');if(i%3===0)path([[x,ground+85],[x+4,ground+79],[x+8,ground+85]],null,'#6760542b',1)}
}
function atmosphere(){const time=reducedMotion?0:t;for(let i=0;i<(reducedMotion?22:70);i++){const near=i%4===0;const xx=((i*197-time*(near?37:12+i%9))%(W+30)+W+30)%(W+30);const yy=(i*137+time*(near?40:16+i%15))%H;ellipse(xx,yy,near?2.5:1,near?2.5:1,near?'#e4d8bbaa':'#d6cbb080')}
const edge=gradient(0,0,W,0,[[0,'#1d1a173d'],[.16,'#1d1a1700'],[.82,'#1d1a1700'],[1,'#1d1a1738']]);rect(0,0,W,H,edge)}
function limb(a,b,d,color,width){path([a,b,d],null,'#2e2a25',width+3);path([a,b,d],null,color,width)}
// Integrate phase instead of multiplying elapsed time by a changing speed.
function advanceAnimation(dt){if(state==='won'&&!reducedMotion&&endElapsed<.7){runPhase=(runPhase+dt*8)%(Math.PI*2);return}if(!['play','ready'].includes(state)||countdown>0)return;krampusPhase=(krampusPhase+dt*Math.max(8.5,Math.min(13,speed/65+4)))%(Math.PI*2);landingTime=Math.max(0,landingTime-dt);const target=slide>0?1:0;crouchBlend+=Math.sign(target-crouchBlend)*Math.min(Math.abs(target-crouchBlend),dt*(target?18:10));if(y===0&&vy===0&&slide<=0)runPhase=(runPhase+dt*Math.max(9,Math.min(14,speed/55+4)))%(Math.PI*2)}
function runnerPose(){
  const crouch=crouchBlend*crouchBlend*(3-2*crouchBlend),air=y<0||vy<0;
  const tuck=air?Math.max(0,1-Math.abs(vy)/700):0;
  const landing=(!air&&!reducedMotion)?Math.sin(Math.PI*Math.min(1,landingTime/.18)):0;
  return {crouch,air,tuck,landing,lean:crouch*-.75+(1-crouch)*(air?(vy<0?-.09:.07):landing*.08),base:-47+crouch*25+landing*7,stride:Math.sin(runPhase)*(1-crouch)*(1-landing*.6)};
}
function runnerRig(){
  const pose=runnerPose(),blend=(a,b)=>a+(b-a)*pose.crouch;
  const legs=[-1,1].map(side=>{const stride=pose.air?side*14-pose.tuck*8:pose.stride*20*side;
    return {side,hip:[blend(side*8,side<0?-12:-8),blend(-38+pose.landing*7,side<0?-12:-10)],
      knee:[blend(pose.air?14+side*7:side*6+stride*.45,side<0?3:20),blend(-23-Math.max(0,-stride)*.3-pose.tuck*21+pose.landing*3,side<0?-19:-7)],
      foot:[blend(side*6+stride,side<0?22:48),blend(-4-Math.max(0,-stride)*.65-pose.tuck*22,-4)]};});
  const bob=reducedMotion||pose.air?0:Math.abs(pose.stride)*1.5;
  return {...pose,legs,bodyY:pose.base-bob};
}
function shieldShape(){const slidePose=runnerPose().crouch;return {x:px+slidePose*6,y:ground+y-55+slidePose*13,rx:43+slidePose*29,ry:70-slidePose*15}}
function snowTrail(dt){dustClock-=dt;if(reducedMotion||dustClock>0||y!==0||vy!==0)return;const sliding=slide>0&&crouchBlend>.5;dustClock=sliding?.06:.12;for(let i=0;i<(sliding?3:1);i++)particles.push({x:px-(sliding?25+i*7:20),y:ground-3-i*2,vx:sliding?-95-i*22:-70,vy:sliding?-35-i*12:-15,life:sliding?.28+i*.03:.35,color:i%2?'#b5d8e0':'#f4f3e6'})}
function runnerArms(pose){const mix=(a,b)=>a+(b-a)*pose.crouch,flight=pose.air?Math.max(-1,Math.min(1,vy/700)):0;
  return {frontElbow:[mix(pose.air?28:22-pose.stride*8,22),mix(pose.air?-18+flight*7:-8,-8)],frontHand:[mix(pose.air?33:27-pose.stride*12,24),mix(pose.air?-28+flight*17:-6+pose.stride*8+pose.landing*7,4)],backElbow:[mix(pose.air?-25:-26+pose.stride*10,-28),pose.air?-16-flight*6:-10],backHand:[mix(pose.air?-33:-20+pose.stride*17,-28),mix(pose.air?-7-flight*15:2+pose.landing*7,0)]};}
function runner(x,g){const o=runners[character],pose=runnerRig(),run=pose.stride,air=pose.air,blend=(a,b)=>a+(b-a)*pose.crouch;ellipse(x,g+2,Math.max(15,30+y*.04),6,'#1008054d');c.save();c.translate(x,g+y);
// Seated slide: front leg extended, rear knee bent, soles skimming the snow.
for(const {side,hip,knee,foot} of pose.legs){limb(hip,knee,foot,side<0?'#253c59':'#365370',11);rect(foot[0]-7,foot[1]-5,23,10,'#182c40',4);rect(foot[0]-7,foot[1]+3,24,3,'#e7d3b4',1)}
// Recline from the hips during the slide; smoothly blend back into running.
c.translate(0,pose.bodyY);c.rotate(pose.lean);
// A softly lit coat, stitching, pockets and backpack.
ellipse(-17,-9,13,23,'#283e4f');path([[-22,-26],[-26,12]],null,'#d4b98b',4);rect(-19,-29,38,48,gradient(-19,0,20,0,[[0,o.hat],[.5,o.coat],[1,o.sleeve]]),12);rect(-17,11,34,6,o.hat,3);path([[3,-21],[3,15]],null,'#f2ce9a',2);for(let i=0;i<3;i++)ellipse(6,-12+i*9,1.4,1.4,'#ffe9c5');rect(8,1,8,7,o.hat,2);
const arms=runnerArms(pose);limb([11,-20],arms.frontElbow,arms.frontHand,o.sleeve,9);ellipse(...arms.frontHand,6,6,o.scarf);limb([-12,-20],arms.backElbow,arms.backHand,o.coat,8);ellipse(...arms.backHand,5,5,o.scarf);
const flutter=reducedMotion?0:Math.sin(t*8)*3,scarfEnd=blend(-32,-40)+flutter+(reducedMotion?0:air?Math.max(-12,Math.min(12,vy*.022)):pose.landing*7);curve([-8,-29,-24,-27,-35,blend(-42,-35)+flutter,-58,scarfEnd],o.scarf,11);path([[-57,scarfEnd-6],[-63,scarfEnd+1],[-55,scarfEnd+3]],o.scarf);
// Profile face with ear, hair, knitted hat and rosy cheek.
ellipse(2,-47,20,23,'#263b49');ellipse(4,-47,18,21,o.skin);ellipse(21,-45,5,5,o.skin);ellipse(-12,-45,5,6,o.skin);path([[-12,-56],[-5,-61],[8,-58],[16,-54],[17,-65],[-11,-65]],'#493b40');ellipse(14,-40,5,3,'#d9776877');ellipse(15,-49,2.5,3.5,'#172d3c');ellipse(15.6,-50,0.8,1,'#fff4d6');path([[11,-55],[18,-55]],null,'#644941',2);curve([12,-33,16,-32,19,-34,20,-36],'#894d48',1.6);
path([[-17,-57],[-15,-74],[-6,-82],[9,-81],[19,-71],[22,-57]],o.hat);for(let i=0;i<5;i++)path([[-13+i*7,-59],[-11+i*6,-73]],null,o.sleeve,1.3);rect(-19,-61,43,10,'#ebdfc4',5);for(let i=0;i<9;i++)path([[-15+i*4,-59],[-15+i*4,-53]],null,'#bda98e',1);ellipse(-2,-83,8,8,'#f4e8cc');ellipse(-5,-86,3,3,'#fff8dc');rect(-15,-31,33,9,o.scarf,4);c.restore()}
function krampusPose(){const moving=['play','ready','paused'].includes(state),run=moving?Math.sin(krampusPhase):0,ended=state==='won'||state==='over';let reaction=ended?(reducedMotion?1:Math.min(1,endElapsed/.55)):0;reaction=reaction*reaction*(3-2*reaction);const caught=state==='over'?reaction:0,escaped=state==='won'?reaction:0;return {run,caught,escaped,reach:run*7,tilt:reducedMotion?0:caught*.055-escaped*.065,tail:reducedMotion?0:run*7};}
function krampus(x,g,s=1){const pose=krampusPose(),run=pose.run;c.save();c.translate(x,g);c.scale(s,s);ellipse(0,1,54,10,'#100b0859');c.rotate(pose.tilt);c.translate(0,reducedMotion?0:-Math.abs(run)*5);
// Swinging tail and stitched gift sack behind the silhouette.
curve([-30,-50,-90,-35,-64,-3+pose.tail,-95,-20+pose.tail],'#21150f',7);path([[-97,-21+pose.tail],[-107,-22+pose.tail],[-100,-10+pose.tail],[-89,-15+pose.tail]],'#51341f');c.save();c.rotate(reducedMotion?0:run*.045);ellipse(-35,-75,37,51,gradient(-72,0,0,0,[[0,'#665049'],[.55,'#9a795b'],[1,'#b49368']]));curve([-56,-108,-68,-66,-45,-38,-28,-32],'#493d3d',2);for(let k=0;k<6;k++)path([[-59+k*4,-91+k*9],[-49+k*4,-94+k*9]],null,'#d1b58a',1);path([[-59,-110],[-62,-139],[-42,-126],[-28,-140],[-22,-110]],'#947758');curve([-61,-111,-44,-117,-37,-106,-21,-113],'#dfc49a',5);c.restore();
for(const side of [-1,1]){const stride=side*run*19;limb([side*16,-57],[side*24+stride*.4,-28],[side*28+stride,-9],'#2b1b12',20);path([[side*28+stride-12,-16],[side*28+stride+9,-14],[side*28+stride+20,-3],[side*28+stride-12,-3]],'#130f0c');path([[side*28+stride+3,-11],[side*28+stride+3,-3]],null,'#66503a',2)}
ellipse(0,-87,39,57,gradient(-40,0,40,0,[[0,'#160f0b'],[.55,'#352115'],[1,'#624025']]));for(let k=0;k<9;k++){const fx=-27+k*7;path([[fx,-64],[fx+2,-39-(k%2)*7],[fx+10,-65]],'#2e1c12')}
const reach=pose.reach,handX=66-41*pose.escaped,handY=-100+reach-45*pose.caught-77*pose.escaped;limb([25,-111],[43-5*pose.escaped,-86+reach-35*pose.caught-70*pose.escaped],[handX,handY],'#492e1b',17);ellipse(handX+1,handY,10,10,'#61412b');for(let k=0;k<3;k++)curve([handX+2+k*4,handY-5,handX+10+k*3,handY-14,handX+14+k*2,handY-12,handX+11+k*3,handY-5],'#e2d4b8',2.6);limb([-25,-111],[-40,-82-run*9-38*pose.caught-71*pose.escaped],[-24-3*pose.escaped,-65-run*8-67*pose.caught-109*pose.escaped],'#2c1b12',17);
// Sweeping carved horns and a strong, readable face.
for(const side of [-1,1]){c.save();c.scale(side,1);c.beginPath();c.moveTo(8,-158);c.bezierCurveTo(38,-173,49,-194,31,-221);c.bezierCurveTo(38,-192,17,-186,-7,-164);c.closePath();c.fillStyle=gradient(0,-220,0,-155,[[0,'#fff0c6'],[.6,'#c6b99f'],[1,'#827f83']]);c.fill();for(let k=0;k<4;k++)path([[15+k*5,-171-k*7],[24+k*4,-168-k*8]],null,'#7f7d8377',2);c.restore()}
path([[-27,-149],[-45,-166],[-40,-140],[-25,-131]],'#432919');path([[25,-150],[44,-164],[39,-141],[25,-130]],'#64402a');ellipse(2,-141,31,33,'#3b2417');path([[-28,-153],[-18,-171],[0,-162],[15,-174],[29,-151],[24,-126],[2,-111],[-22,-126]],gradient(-26,-165,28,-120,[[0,'#1b110c'],[.55,'#422818'],[1,'#765035']]));path([[-25,-140],[-10,-148],[-2,-137]],'#120d09');path([[6,-139],[18,-151],[28,-146]],'#120d09');glow(-9,-139,12,'#ffad6033');glow(18,-143,12,'#ffad6033');path([[-21,-140],[-3,-137],[-9,-132]],'#ffd886');path([[9,-140],[25,-146],[21,-135]],'#ffd886');ellipse(-8,-137,1.4,3,'#21140d');ellipse(19,-140,1.4,3,'#21140d');ellipse(5,-126,15,9,'#76513a');ellipse(7,-128,8,5,'#1a100b');curve([-6,-120,6,-111,17,-118,23,-124],'#130c08',3);path([[-2,-118],[1,-110],[5,-117]],'#efe1c2');path([[16,-119],[18,-112],[21,-122]],'#efe1c2');curve([10,-116,17,-101,16,-99,23,-101],'#df807d',5);path([[-21,-122],[-12,-104],[-5,-109],[4,-91],[13,-107],[21,-111],[29,-130],[13,-111],[3,-107]],'#56371f');
curve([-29,-110,-10,-90,13,-86,31,-106],'#baa78b',4);const bellX=4+(reducedMotion?0:run*5);ellipse(bellX,-92,10,12,gradient(bellX-10,0,bellX+10,0,[[0,'#a2754d'],[.5,'#ffe0a0'],[1,'#ce9559']]));path([[bellX-6,-88],[bellX+7,-88]],null,'#704b3f',2);ellipse(bellX,-82,2,2,'#6d4b40');c.restore()}
function drawObject(o){const x=o.x;
if(o.type==='cookie'){const cy=ground-(o.height||80);glow(x,cy,31,'#ffcc6328');c.save();c.translate(x,cy);c.rotate(reducedMotion?0:Math.sin(t*2+x)*.1);ellipse(0,0,15,15,'#805035');ellipse(0,-2,13,13,gradient(-13,-15,13,12,[[0,'#ffe1a0'],[1,'#d59451']]));for(let k=0;k<6;k++)ellipse(Math.cos(k*2.4)*8,Math.sin(k*2.4)*8-2,2.1,2.1,'#85523e');path([[-6,-9],[-2,-11]],null,'#fff2c4',2);c.restore();return}
// Murciélago: vuela a la altura de la cabeza; la caja de choque (y -142…-102) obliga a deslizarse.
if(o.type==='bat'){const by=ground-121+(reducedMotion?0:Math.sin(t*9+x*.02)*4),flap=reducedMotion?.5:Math.sin(t*22+x)*.5+.5;ellipse(x,ground+2,16,3,'#160f0b33');c.save();c.translate(x,by);glow(0,-2,46,'#ff5a2a3a');for(const side of [-1,1])path([[side*6,-2],[side*20,-14-flap*10],[side*31,-6-flap*12],[side*35,4-flap*6],[side*27,1],[side*21,8],[side*13,3]],'#140c0a','#c9a27e',1.6);ellipse(0,0,9,11,'#241814');path([[-6,-8],[-4,-17],[-1,-9]],'#241814');path([[6,-8],[4,-17],[1,-9]],'#241814');ellipse(-3,-3,2.4,2.4,'#ff6a3a');ellipse(3,-3,2.4,2.4,'#ff6a3a');c.restore();return}
// Silhouettes stay aligned with the existing collision shapes.
ellipse(x,ground+2,o.type==='branch'?34:35,5,'#160f0b55');
if(o.type==='snowball'){
 c.save();c.translate(x,ground-28);
 // Lighting stays fixed while the ice markings roll.
 ellipse(0,0,28,28,gradient(-20,-25,22,26,[[0,'#fff9e8'],[.42,'#e2dfcd'],[.78,'#a7b7b4'],[1,'#637a7c']]));
 c.save();c.rotate(reducedMotion?0:x/28);
 curve([-20,-10,-6,-23,10,-17,16,-6],'#ffffff80',2);
 path([[-15,9],[-7,4],[1,8],[5,18]],null,'#647f8155',1.4);
 path([[-7,4],[-5,-3]],null,'#647f8155',1);
 for(let k=0;k<7;k++){const angle=k*2.399,r=9+(k%3)*5;ellipse(Math.cos(angle)*r,Math.sin(angle)*r,1.6,1.2,k%2?'#fff7e899':'#6d898344')}
 c.restore();ellipse(-10,-13,6,4,'#fffdf0aa');curve([-22,9,-14,24,13,28,22,12],'#829996',1.8);c.restore();return;
}
if(o.type==='branch'){
 // Rear supports sit behind the pass-through opening; the striped panel is solid.
 for(const bx of [x-19,x+66]){
  path([[bx,ground-116],[bx+6,ground-116],[bx+15,ground-4],[bx+6,ground-4]],'#554139');
  path([[bx+4,ground-108],[bx+12,ground-10]],null,'#a27c5b',2);
  rect(bx-2,ground-6,23,6,'#352b25',2);
 }
 rect(x-27,ground-193,105,100,'#3b211d',4);
 rect(x-24,ground-190,99,94,'#efe2c4',2);
 c.save();c.beginPath();c.rect(x-24,ground-190,99,94);c.clip();
 for(let j=0;j<3;j++){const cy=ground-199+j*37;
 path([[x-25,cy],[x+25,cy+36],[x+76,cy],[x+76,cy+20],[x+25,cy+56],[x-25,cy+20]],'#a3191b');}
 c.restore();
 for(const by of [ground-194,ground-112]){
  rect(x-28,by,107,18,'#a3191b',2);
  for(let i=0;i<5;i++)rect(x-15+i*21,by+1,10,16,'#efe2c4');
  path([[x-27,by+1],[x+77,by+1]],null,'#f2b99c99',1.5);
  for(const bx of [x-17,x+67]){
   ellipse(bx,by+9,8,8,'#211c19');ellipse(bx-1,by+8,6,6,'#62584b');
   curve([bx-5,by+9,bx-5,by+3,bx+1,by+2,bx+4,by+5],'#a89b82',1.2);
  }
 }
 rect(x-22,ground-220,95,22,'#14100eee',4);
 c.fillStyle='#efe2c4';c.font='600 12px Spectral, Georgia';c.fillText('↓ DESLÍZATE',x-14,ground-205);
 return;
}
if(o.type==='log'){
 rect(x-27,ground-39,57,38,gradient(0,ground-39,0,ground,[[0,'#9f7045'],[.35,'#69452c'],[1,'#302016']]),7);
 for(let k=0;k<4;k++){const ly=ground-33+k*8;curve([x-23,ly,x-8,ly-5,x+2,ly+4,x+22,ly-1],'#281a12',1.6);curve([x-21,ly-2,x-10,ly-5,x+2,ly+1,x+17,ly-3],'#c1945b66',1);}
 ellipse(x+24,ground-20,11,18,'#372419');ellipse(x+25,ground-20,9,15,gradient(x+17,0,x+34,0,[[0,'#bb8c53'],[1,'#e0bc80']]));
 for(let k=0;k<3;k++){c.strokeStyle='#805733';c.lineWidth=1;c.beginPath();c.ellipse(x+25,ground-20,2+k*2.4,4+k*4,0,0,Math.PI*2);c.stroke()}
 path([[x+25,ground-20],[x+29,ground-27],[x+31,ground-30]],null,'#684525',1.2);
 ellipse(x-12,ground-23,5,3,'#382519');ellipse(x-12,ground-23,2,1,'#ad7f4d');
 curve([x-26,ground-40,x-12,ground-45,x+8,ground-39,x+25,ground-41],'#f1e8d3',6);
 curve([x-19,ground-40,x-16,ground-31,x-12,ground-33,x-11,ground-40],'#e0dfce',3);return;
}
rect(x-24,ground-48,48,48,gradient(x-24,0,x+24,0,[[0,'#7b171a'],[.45,'#b6322b'],[1,'#631416']]),3);
path([[x+14,ground-47],[x+23,ground-47],[x+23,ground-2],[x+14,ground-2]],'#3c101235');
for(let i=0;i<3;i++)for(let j=0;j<3;j++){const gx=x-17+i*17,gy=ground-37+j*13;path([[gx,gy-2],[gx+2,gy],[gx,gy+2],[gx-2,gy]],'#e3bc7755');}
rect(x-4,ground-48,8,47,gradient(x-4,0,x+4,0,[[0,'#af7d3f'],[.5,'#ead19a'],[1,'#c79858']]));
rect(x-24,ground-24,48,6,'#c79d60');rect(x-4,ground-24,8,6,'#efdaa6');
rect(x-26,ground-50,52,9,gradient(0,ground-50,0,ground-41,[[0,'#cd4b37'],[1,'#79201d']]),2);
path([[x,ground-51],[x-15,ground-64],[x-20,ground-59],[x-15,ground-52],[x,ground-51],[x+14,ground-64],[x+20,ground-60],[x+16,ground-53],[x,ground-51]],null,'#d9b477',3);
rect(x-4,ground-54,8,6,'#f0d5a0',2);path([[x-23,ground-49],[x+22,ground-49]],null,'#efba8466',1);
rect(x-22,ground-3,44,2,'#3b101255',1);
}
function capturePose(elapsed=endElapsed){const raw=reducedMotion?1:Math.max(0,Math.min(1,elapsed/.42)),drop=raw*raw*(3-2*raw),settle=reducedMotion?0:Math.max(0,Math.min(1,(elapsed-.32)/.48));return {drop,opacity:1-drop,runnerScale:1-.35*drop,runnerY:captureStartY*(1-drop)+22*drop,bagScale:.18+.82*drop,bounce:reducedMotion?0:-Math.sin(settle*Math.PI)*8,tilt:reducedMotion?0:Math.sin(settle*Math.PI*2)*(1-settle)*.08}}
function drawCapture(x,g){const pose=capturePose();ellipse(x,g+3,31,6,'#10080555');if(pose.opacity>0){c.save();c.globalAlpha=pose.opacity;c.translate(x,g+pose.runnerY);c.scale(pose.runnerScale,pose.runnerScale);runner(0,0);c.restore()}c.save();c.translate(x,g+pose.bounce);c.rotate(pose.tilt);c.scale(pose.bagScale,pose.bagScale);ellipse(0,-37,32,40,gradient(-32,-40,32,-20,[[0,'#63483f'],[.4,'#ac855b'],[.8,'#c19a68'],[1,'#806044']]));path([[-26,-57],[-30,-84],[-13,-75],[-3,-88],[9,-76],[28,-84],[25,-56]],'#ad865b');curve([-24,-56,-13,-63,10,-58,24,-56],'#e8cd99',5);curve([-23,-48,-29,-24,-14,-9,-8,-5],'#775540',2);curve([18,-48,26,-28,15,-8,9,-4],'#dfba7b',2);curve([-8,-50,-5,-34,-10,-19,-5,-7],'#6d4d3d',1.5);for(let i=0;i<5;i++)path([[-12,-43+i*7],[-4,-41+i*7]],null,'#ddbb89',1.6);curve([16,-57,29,-65,34,-48,21,-51],'#e8cd99',2.5);curve([22,-54,36,-42,27,-30,33,-24],'#d9b982',2.5);c.restore()}
function arrivalPose(elapsed=endElapsed){const enter=reducedMotion?1:Math.max(0,Math.min(1,elapsed/.7));return {offset:51*enter,scale:1-.28*enter,opacity:reducedMotion?0:Math.max(0,Math.min(1,(.7-elapsed)/.18)),door:reducedMotion?1:Math.max(0,Math.min(1,(elapsed-.7)/.4))}}
function resultDelay(){return state==='won'?(reducedMotion ? .2 : 1.35):.95}
function refuge(rx){cottage(rx-25,ground,150,150,0);glow(rx+50,ground-45,90,'#ffcf7b33');rect(rx+30,ground-87,42,87,'#ffe0a0',5);rect(rx+10,ground-129,84,24,'#14100e',4);c.fillStyle='#f5e3b7';c.font='14px "IM Fell English SC", Georgia';c.fillText('REFUGIO',rx+22,ground-112);if(state==='won'){const arrival=arrivalPose();if(arrival.opacity>0){c.save();c.globalAlpha=arrival.opacity;c.translate(rx+arrival.offset,ground);c.scale(arrival.scale,arrival.scale);runner(0,0);c.restore()}if(arrival.door>0){const width=42*arrival.door;rect(rx+30,ground-87,width,87,'#3b211d',4);rect(rx+30+width*.28,ground-71,width*.43,28,'#f9cf7e',3);ellipse(rx+30+width*.83,ground-34,2,2,'#f5d18b')}glow(rx+51,ground-58,55,'#ffd07130')}}

function burst(x,y,color,n=14){if(reducedMotion)return;for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-.5)*210,vy:-60-Math.random()*170,life:.65,color})}
function resultAdvice(won){if(won)return totalHits===0?'¡Sin un solo golpe! Prueba el modo infinito para seguir corriendo.':'Llegaste al refugio. ¿Puedes repetirlo sin recibir golpes?';const tips={branch:'Último golpe: barrera. Deslízate para pasar por debajo.',log:'Último golpe: tronco. Salta antes de alcanzarlo.',gift:'Último golpe: regalo. Salta para superarlo.',snowball:'Último golpe: bola de nieve. Salta cuando se acerque.',bat:'Último golpe: murciélago. Deslízate para pasar por debajo.',whip:'Último golpe: la cadena de Krampus. Cuando veas la ↓, deslízate.'};return tips[lastHit]||'Recoge 5 galletas para ganar un escudo y resistir otro golpe.'}
function retry(){if(['over','won'].includes(state)&&endElapsed>=resultDelay())start()}
function checkMedals(){
  if(state!=='play'||mode==='practice')return;
  let unlocked=false;
  for(const [key,ready,label] of [['streak',bestCombo>=10,'RACHA DE 10'],['cookies',cookies>=10,'10 GALLETAS'],['distance',dist>=1000,'1.000 METROS']]){
    if(!ready||earnedMedals.has(key))continue;
    earnedMedals.add(key);signal('★ '+label,'#ffe0a1');say('¡Medalla conseguida: '+label.toLowerCase()+'!',1);unlocked=true;
  }
  if(unlocked){burst(px,ground+y-110,'#ffe0a1',8);if(toastPriority<2){sound?.note(660,.15,.07);sound?.note(880,.18,.07,'sine',.10);sound?.note(1100,.22,.07,'sine',.20)}}
}
function renderResults(won,newRecord){
  $('results').hidden=false;$('overlay').classList.add('results-mode');
  $('resultTime').textContent=Math.floor(runTime/60)+':'+String(Math.floor(runTime%60)).padStart(2,'0');
  $('resultStreak').textContent=String(bestCombo);$('resultDodges').textContent=String(totalDodged);
  const medals=[['medalStreak',bestCombo>=10,'Racha de 10',Math.min(10,bestCombo)+'/10'],['medalCookies',cookies>=10,'10 galletas',Math.min(10,cookies)+'/10'],['medalEscape',dist>=1000,'1.000 metros',Math.min(1000,Math.floor(dist))+'/1.000 m']];
  for(const [id,earned,label,progress] of medals){$(id).classList.toggle('earned',earned);$(id).textContent=(earned?'★ ':'☆ ')+label+' · '+progress;}
  $('resultNote').textContent=(newRecord?'¡Nuevo récord! · ':'')+totalHits+' golpes · '+cookies+' galletas · Nivel '+difficultyAt(dist).level;
}
const lessons=[{type:'log',title:'Salta el tronco',hint:'Pulsa ↑ o espacio, o desliza hacia arriba.'},{type:'branch',title:'Pasa por debajo',hint:'Pulsa ↓ o desliza hacia abajo al llegar a la barrera.'},{type:'snowball',title:'Esquiva la bola de nieve',hint:'Salta cuando esté cerca, igual que con el tronco.'}];
function selectMode(value){mode=value;displayRecord();for(const id of ['escape','infinite','practice'])$(id).setAttribute('aria-pressed',String(mode===id));$('hint').textContent=mode==='practice'?'Tres ejercicios, sin perder y sin cambiar tu récord.':mode==='escape'?'Llega al refugio a 1.500 m. Cada 5 galletas ganas un escudo.':'Corre sin límite. Cada 5 galletas ganas un escudo.';$('play').textContent=mode==='practice'?'EMPEZAR PRÁCTICA':'EMPEZAR A CORRER';if(mode!=='practice')$('hint').textContent+=' Tu récord en este modo: '+best+' m.';}
function updatePracticeGuide(){const guide=lessons[Math.min(lesson,2)];$('practiceSteps').textContent=Math.min(3,lesson+1)+' / 3';$('practiceTitle').textContent=guide.title;$('practiceHint').textContent=practiceFeedback||guide.hint;}
function playerCircles(){
  const rig=runnerRig(),co=Math.cos(rig.lean),si=Math.sin(rig.lean);
  const body=(x,h,r)=>({x:px+x*co-h*si,y:y+rig.bodyY+x*si+h*co,r});
  // Hat, scarf, fingertips and decorative edges never cause a hit.
  const circles=[body(4,-47,15),body(0,-18,13),body(0,1,13)];
  for(const leg of rig.legs){for(const [a,b] of [[leg.hip,leg.knee],[leg.knee,leg.foot]]){const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/8));for(let i=0;i<=steps;i++)circles.push({x:px+a[0]+(b[0]-a[0])*i/steps,y:y+a[1]+(b[1]-a[1])*i/steps,r:4})}circles.push({x:px+leg.foot[0]+4,y:y+leg.foot[1],r:5})}
  return circles;
}
function circleRect(p,r){const dx=p.x-Math.max(r.x,Math.min(p.x,r.x+r.w)),dy=p.y-Math.max(r.y,Math.min(p.y,r.y+r.h));return dx*dx+dy*dy<p.r*p.r}
function touchesObject(o){const parts=playerCircles();if(o.type==='snowball'||o.type==='cookie'){const radius=o.type==='cookie'?15:25,cy=o.type==='cookie'?-(o.height||80):-28;return parts.some(p=>(p.x-o.x)**2+(p.y-cy)**2<(p.r+radius)**2)}
  const boxes=o.type==='bat'?[{x:o.x-22,y:-142,w:44,h:40}]:o.type==='branch'?[{x:o.x-24,y:-194,w:99,h:100}]:o.type==='log'?[{x:o.x-25,y:-39,w:59,h:37}]:[{x:o.x-23,y:-48,w:46,h:46}];
  return parts.some(p=>boxes.some(r=>circleRect(p,r)));
}
function obstacleCollision(o){return touchesObject(o)}
function obstaclePassed(o){return o.x+(o.type==='branch'?80:36)<px-45}
const obstaclePatterns=[['log','gift'],['gift','branch'],['branch','log'],['log','branch','gift'],['snowball','branch'],['branch','gift','snowball'],['log','snowball','branch'],['bat','log'],['gift','bat'],['log','bat','snowball'],['bat','gift','bat'],['log','bat','gift','branch'],['gift','snowball','bat','log'],['branch','log','bat','snowball'],['log','gift','log','branch','bat'],['bat','snowball','branch','gift','log'],['gift','bat','log','snowball','branch'],['branch','bat','gift','log','snowball','bat']];
// Grupos de obstáculos pegados que se esquivan de una sola vez (salto largo o deslizamiento sostenido).
// Solo salen si a la velocidad actual son posibles: un salto completo dura 0,78 s y pasa ~0,6 s por encima de 50 px.
const CL={snowball:64,gift:62,log:76,bat:72,branch:132},SLIDE_T={bat:1,branch:1};
const clusterPatterns=[
  {t:['snowball*3'],lv:3},{t:['bat*3'],lv:3},{t:['log*2','gift'],lv:3},
  {t:['gift*3'],lv:4},{t:['branch*2'],lv:4},{t:['snowball*3','branch'],lv:5},
  {t:['log+gift+log'],lv:5},{t:['gift+snowball+gift'],lv:5},{t:['bat*4','log'],lv:6},
  {t:['snowball*2','bat*2','snowball*2'],lv:6},{t:['bat*3','snowball*3'],lv:7},{t:['branch*2','log*2'],lv:7},
  {t:['snowball*4'],lv:8},{t:['bat*5'],lv:8},{t:['gift*2','bat*3','log*3'],lv:9},{t:['log+snowball+gift+snowball'],lv:10}];
function expandGroup(token){const out=[];for(const part of String(token).split('+')){const [b,n]=part.split('*');for(let i=0;i<(+n||1);i++)out.push(b)}return out}
function groupSpan(list){let span=0;for(let i=1;i<list.length;i++)span+=Math.max(CL[list[i-1]],CL[list[i]]);return span}
function groupPossible(token,spd){const list=expandGroup(token);if(list.length<2)return true;const span=groupSpan(list)+100;return SLIDE_T[list[0]]?span/spd<=.62:span/spd<=.5}
function nextObstacle(difficulty){
  if(spawnCount<3){const type=['log','branch','gift'][spawnCount++];return {type,gap:2.2,rest:false}}
  if(!patternQueue.length){const has=(types,k)=>types.some(x=>expandGroup(x).includes(k)),ok=types=>(dist>=250||!has(types,'snowball'))&&(dist>=400||!has(types,'bat'));
    const choices=obstaclePatterns.map((types,index)=>({types,index,w:1})).filter(p=>p.index!==lastPattern&&(p.types.length<=2||(p.types.length===3&&difficulty.level>=2)||(p.types.length===4&&difficulty.level>=4)||difficulty.level>=7)&&ok(p.types));
    const cw=Math.min(3.2,.8+(difficulty.level-3)*.35);
    clusterPatterns.forEach((p,i)=>{if(difficulty.level>=p.lv&&100+i!==lastPattern&&ok(p.t)&&p.t.every(x=>groupPossible(x,difficulty.speed)))choices.push({types:p.t,index:100+i,w:cw})});
    let r=Math.random()*choices.reduce((a,p)=>a+p.w,0),chosen=choices[0];for(const p of choices){r-=p.w;if(r<=0){chosen=p;break}}
    lastPattern=chosen.index;patternQueue=[...chosen.types]}
  const type=patternQueue.shift(),rest=patternQueue.length===0;spawnCount++;
  // dos saltos seguidos necesitan al menos 0,72 s; salto↔deslizamiento o deslizamiento sostenido aguantan 0,62 s
  const jumpJump=!rest&&!SLIDE_T[expandGroup(type).pop()]&&!SLIDE_T[expandGroup(patternQueue[0])[0]];
  // en pantallas angostas el fondo se mueve menos píxeles por segundo y cada obstáculo tarda más en pasar bajo el corredor: se compensa ese tiempo
  const narrow=Math.max(0,100/Math.max(1,difficulty.speed)-100/difficultyAt(dist,1366,420).speed);
  return {type,rest,gap:Math.max(jumpJump?.72:.62,difficulty.interval)+narrow+(rest?difficulty.rest:0)};
}
function finishPractice(){state='trained';objects=[];y=vy=slide=0;sound?.stop();$('practiceCoach').hidden=true;$('runInfo').hidden=true;$('results').hidden=true;$('restart').hidden=true;$('characterPicker').hidden=false;$('modes').hidden=false;$('overlay').classList.remove('results-mode');selectMode('escape');show('¡YA LO TIENES!','Completaste los tres ejercicios. Ya sabes saltar, deslizarte y esquivar bolas de nieve.','EMPEZAR CARRERA');$('eyebrow').textContent='PRÁCTICA COMPLETADA';$('hint').textContent='Tu récord sigue intacto. Cuando quieras, empieza la carrera.';tone(880,.25);}
function updatePractice(dt){
  spawn-=dt;if(spawn<=0&&objects.length===0){objects.push({x:W+40,type:lessons[lesson].type,hit:false});spawn=9999;practiceFeedback='';updatePracticeGuide()}
  for(const o of objects){o.x-=speed*dt;if(!o.hit&&obstacleCollision(o)){o.hit=true;inv=.7;practiceFeedback='Sin problema. Inténtalo otra vez cuando se acerque.';updatePracticeGuide();tone(230,.12)}if(!o.passed&&obstaclePassed(o)){o.passed=true;if(!o.hit){lesson++;tone(700,.15);if(lesson===3){refreshHUD();finishPractice();return}practiceFeedback='¡Bien! Vamos con el siguiente movimiento.';updatePracticeGuide()}objects=[];spawn=1.2;break}}
  refreshHUD();$('score').innerHTML=String(Math.floor(dist)).padStart(4,'0')+' <em>m</em>';$('dangerBar').style.width='0%';$('dangerLabel').textContent='PRÁCTICA';$('toast').textContent='';
}
function refreshHUD(){refreshDanger();$('cookieCount').textContent=cookies;$('combo').textContent=combo>1?combo+' seguidas':'¡A correr!';$('shield').textContent=shield?'ESCUDO ACTIVO':(5-cookies%5)+' galletas para escudo';$('progressFill').style.width=(mode==='practice'?lesson/3*100:mode==='escape'?Math.min(100,dist/15):(dist%LEVEL_M)/LEVEL_M*100)+'%';$('destination').textContent=mode==='practice'?'PRÁCTICA · '+Math.min(3,lesson+1)+' DE 3':mode==='escape'?(dist>=1400?'ÚLTIMO TRAMO · ':'')+Math.max(0,1500-Math.floor(dist))+' m al refugio · Nivel '+difficultyAt(dist).level:'NIVEL '+difficultyAt(dist).level+' · '+Math.ceil(LEVEL_M-dist%LEVEL_M)+' m para el siguiente';}
// Active play time drives a gradual ramp, with a viewport-aware reaction floor.
// Infinito: la dificultad sube con la distancia. Cada 400 m es un nivel: más velocidad, obstáculos más seguidos,
// menos descanso entre series y series más largas. El tope de velocidad depende del ancho visible (tiempo para reaccionar).
const LEVEL_M=400;// sube despacio: da tiempo de aprender antes de que se acelere
function difficultyAt(distance,width=W,playerX=px,gameMode=mode){
  const d=Math.max(0,distance),react=Math.max(.46,.75-d/16000),cap=Math.min(1150,Math.max(140,(width-playerX-36)/react));
  if(gameMode==='practice')return {speed:Math.min(220,cap),interval:2.05,level:1,rest:1.05};
  const level=1+Math.floor(d/LEVEL_M),startSpeed=Math.min(320,cap*.6);
  const late=Math.min(.5,Math.max(0,(d-1400)/4000)*.5);// pasados 1.400 m los obstáculos se juntan más y más (mínimo 0,62 s: exige saltos cortos)
  return {speed:startSpeed+(cap-startSpeed)*(1-Math.exp(-d/2000)),interval:Math.max(.62,2-1.15*(1-Math.exp(-d/1600))-late),level,rest:Math.max(.08,1-(level-1)*.09-late*.6)};
}
function update(dt){if(state==='play'&&countdown>0){countdown=Math.max(0,countdown-dt);const n=Math.ceil(countdown);if(n!==countBeat&&n>0){countBeat=n;$('countNumber').textContent=String(n);tone(440+n*60,.1)}if(countdown===0){$('countdown').hidden=true;tone(880,.15)}return}if(state==='play'&&tuto&&tuto.frozen){tutoInput();return}if(state!=='paused')t+=dt;advanceAnimation(dt);if(state==='over'||state==='won'){endElapsed+=dt;for(const p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=160*dt}particles=particles.filter(p=>p.life>0);if(endElapsed>=resultDelay())$('overlay').classList.remove('hidden');return}if(state!=='play')return;feedback.forEach(f=>f.life-=dt);feedback=feedback.filter(f=>f.life>0);runTime+=dt;const difficulty=difficultyAt(dist);if(mode!=='practice'&&difficulty.level>announcedLevel){announcedLevel=difficulty.level;signal('NIVEL '+announcedLevel+' · MÁS RÁPIDO','#ffd7a0');}speed=difficulty.speed;sound?.tick(dt,{danger:hits,speed,grounded:y===0&&slide<=0});snowTrail(dt);jumpBuffer=Math.max(0,jumpBuffer-dt);shake=Math.max(0,shake-dt);for(const p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=450*dt}particles=particles.filter(p=>p.life>0);const nextZone=mode==='escape'?Math.min(2,Math.floor(dist/500)):Math.floor(dist/500)%3;if(nextZone!==zone){zone=mode==='practice'?0:nextZone;if(mode!=='practice')say(['Salta los regalos · deslízate bajo las barreras','El bosque helado · ¡sigue corriendo!',mode==='escape'?'El camino de faroles · ¡ya casi llegas!':'El camino de faroles · sigue la carrera'][Math.min(zone,2)])}/* metros iguales en cualquier pantalla: se cuentan con la velocidad de referencia de computador (1366 px de ancho), aunque en celular el fondo se mueva menos píxeles para dar el mismo tiempo de reacción */if(!tuto)dist+=(mode==='infinite'?difficultyAt(dist,1366,420).speed:speed)*dt/12;checkRecord();checkFinalStretch();inv=Math.max(0,inv-dt);boost=Math.max(0,boost-dt);slide=Math.max(0,slide-dt);if(downHeld&&y===0&&vy===0)slide=Math.max(slide,.12);tutoLift=Math.max(0,tutoLift-dt);if(y<0||vy<0){vy+=(vy<0&&!jumpHeld&&tutoLift<=0?3600:1800)*dt;y+=vy*dt;if(y>=0){landingTime=.18;if(vy>250)burst(px,ground,'#edf4e8',9);y=0;vy=0;if(jumpBuffer>0)jump()}}if(mode==='practice'){updatePractice(dt);return}spawn-=dt;if(tuto)tutoSpawn(dt);else if(spawn<=0&&(mode==='infinite'||dist<1420)){const sequence=nextObstacle(difficulty),group=expandGroup(sequence.type),type=group[0],span=groupSpan(group);for(let i=0,off=0;i<group.length;i++){if(i)off+=Math.max(CL[group[i-1]],CL[group[i]]);objects.push({x:W+55+off,type:group[i],hit:false})}
if(sequence.rest){for(const delay of [.75,1.1])objects.push({x:W+55+speed*delay,type:'cookie',height:80,hit:false})}
else if(group.length>1&&!SLIDE_T[type]){for(const k of [-.3,0,.3])objects.push({x:W+55+span/2+k*Math.max(90,span),type:'cookie',height:k?165:185,hit:false})}
else if(group.length<2&&type!=='branch'&&type!=='bat'&&spawnCount>3){objects.push({x:W+55,type:'cookie',height:180,hit:false});objects.push({x:W+105,type:'cookie',height:160,hit:false})}
spawn=sequence.gap+span/Math.max(1,speed);}updateWhip(dt);if(state!=='play')return;for(const o of objects){o.x-=speed*dt;if(o.type==='snowball'&&!o.warned&&o.x<W&&o.x>px){o.warned=true;say('¡Bola de nieve! Salta para esquivarla',2)}if(o.type==='bat'&&!o.warned&&o.x<W&&o.x>px){o.warned=true;say('¡Murciélago! Deslízate por debajo',2)}if(!o.hit&&Math.abs(o.x-px)<150){if(o.type==='cookie'){const cookieHeight=o.height||80;if(touchesObject(o)){o.hit=true;cookies++;signal('+1 GALLETA');boost=2.5;hits=Math.max(0,hits-.18);burst(o.x,ground-cookieHeight,'#f5d080');if(cookies%5===0){shield=true;signal('ESCUDO LISTO','#ffb37a');say('¡Escudo de Navidad!',1)}else say('¡Galleta! Un poco de ventaja');tone(900)}}else{const collision=obstacleCollision(o);if(collision&&inv<=0){o.hit=true;if(takeHit(o.type))break}}}}for(const o of objects){if(o.type!=='cookie'&&!o.passed&&obstaclePassed(o)){o.passed=true;if(!o.hit){combo++;totalDodged++;bestCombo=Math.max(bestCombo,combo);if(combo%5===0){hits=Math.max(0,hits-.15);say('¡'+combo+' esquivas seguidas!');tone(780)}}}}objects=objects.filter(o=>o.x>-160);checkMedals();refreshHUD();if(state==='play'&&mode==='escape'&&dist>=1500){dist=1500;end(true)}toastTime-=dt;if(toastTime<=0)$('toast').textContent='';$('pause').setAttribute('aria-label',state==='paused'?'Continuar juego':'Pausar juego');$('score').innerHTML=String(Math.floor(dist)).padStart(4,'0')+' <em>m</em>';refreshDanger()}
function frame(now){c.setTransform(renderScale,0,0,renderScale,0,0);const dt=Math.min((now-last)/1000,.035);last=now;update(dt);c.save();if(shake>0&&!reducedMotion)c.translate(Math.sin(t*80)*4,0);background();if(state==='ready'){krampus(W*.72,ground,1.57);c.save();c.translate(W*.89,ground);c.scale(1.3,1.3);runner(0,0);c.restore()}else{for(const o of objects)if(!o.hit||o.type!=='cookie')drawObject(o);krampus(krampusX(),ground,W<800?.78:1);if(whip)drawWhip();if(state==='over'){drawCapture(px,ground)}else{if(state!=='won'&&(reducedMotion||inv<=0||Math.floor(t*13)%2===0))runner(px,ground);if(shield){const aura=shieldShape();c.strokeStyle='#ffb37a';c.lineWidth=3;c.beginPath();c.ellipse(aura.x,aura.y,aura.rx,aura.ry,0,0,Math.PI*2);c.stroke()}}if(boost>0&&!reducedMotion){/* estela del impulso de galleta: rayas de viento detrás del corredor */const fade=Math.min(1,boost/.6);c.save();c.lineCap='round';for(let i=0;i<7;i++){const ph=(t*2.4+i*.29)%1,len=22+(i*37%5)*10,lx=px-34-ph*130,ly=ground+y-22-(i*53%7)*14;c.globalAlpha=fade*.8*(1-ph)*Math.min(1,ph*6);c.strokeStyle=i%2?'#f0c881':'#fff1d2';c.lineWidth=i%3?2:3;c.beginPath();c.moveTo(lx,ly);c.lineTo(lx-len,ly);c.stroke()}c.restore()}}for(const p of particles){c.globalAlpha=Math.max(0,p.life/.65);rect(p.x,p.y,5,5,p.color,2)}c.globalAlpha=1;if(mode==='escape'&&dist>1400)refuge(px+(1500-dist)*12);atmosphere();drawFeedback();c.restore();requestAnimationFrame(frame)}
const runnerNames={nico:'Nico',luna:'Luna',teo:'Teo'},runnerLooks={nico:'bufanda dorada',luna:'abrigo turquesa',teo:'gorro violeta'};
function pickOther(cur){const o=Object.keys(runners).filter(k=>k!==cur);return o[Math.floor(Math.random()*o.length)]}
const fmtM=n=>Number(n||0).toLocaleString('es-CO')+' m';
function renderMenu(){
  
  $('menuBest').textContent=fmtM(records.infinite);
  if(!api)return;
  api.rpc('ver_ranking').then(r=>{if(!r||!r.top||!r.top.length)return;const ol=$('menuTopList');ol.textContent='';
    for(const p of r.top.slice(0,5)){const li=document.createElement('li'),n=document.createElement('span'),m=document.createElement('b');n.textContent=p.apodo;m.textContent=fmtM(p.metros);li.append(n,m);ol.append(li)}
    $('menuTop').hidden=false}).catch(()=>{});
  if(api.token())api.rpc('mi_ranking',{p_token:api.token()}).then(r=>{if(r&&r.ok&&r.publicado&&r.puesto){$('menuRank').textContent='#'+Number(r.puesto).toLocaleString('es-CO');$('menuRankCard').hidden=false}}).catch(()=>{});
}
renderMenu();window.krampusMenu=renderMenu;
function takeHit(type){if(tuto){if(!tuto.acted){tuto.failed=true;inv=.7;tone(230,.12)}return false}combo=0;if(shield){shield=false;signal('¡ESCUDO TE SALVÓ!','#ffb37a');inv=1;burst(px,ground-60,'#ffb37a',22);say('¡El escudo te protegió!',2);tone(640);return false}lastHit=type;hits++;signal('¡KRAMPUS SE ACERCA!','#ffab91');totalHits++;inv=1.3;shake=.22;burst(px,ground-40,'#f48360');say('¡Cuidado! Krampus se acerca',2);tone(150,.3);if(hits>=2.95){end();return true}return false}
function krampusX(){return Math.max(62,px-(W<800?135:200)+hits*(W<800?28:48)-(boost>0?20:0))}
// La cadena: Krampus ruge y su cadena brilla (aviso), luego la lanza a la altura de la cabeza. Hay que deslizarse.
const WHIP_WARN=1,WHIP_STRIKE=.32;
function whipBox(){const kx=krampusX()+(W<800?40:55);return {x:kx,y:-126,w:Math.max(40,px+70-kx),h:26}}
function updateWhip(dt){
  if(mode==='practice')return;
  if(tuto&&!whip)return;
  if(!whip){whipClock-=dt;if(whipClock>0||dist<350)return;
    // nunca junto con un obstáculo: espera a que el camino esté libre
    if(objects.some(o=>o.type!=='cookie'&&o.x>px-70&&o.x<px+speed*1.6)){whipClock=.4;return}
    whip={t:0,hit:false,lashed:false};spawn=Math.max(spawn,WHIP_WARN+WHIP_STRIKE+.5);signal('¡LA CADENA!','#ff8a3d');say('¡Krampus va a lanzar su cadena! Deslízate',2);sound?.growl(.9);return}
  whip.t+=dt;
  if(whip.t>=WHIP_WARN&&!whip.lashed){whip.lashed=true;sound?.chain(true);if(!reducedMotion)shake=Math.max(shake,.12)}
  if(whip.t>=WHIP_WARN&&whip.t<WHIP_WARN+WHIP_STRIKE&&!whip.hit&&inv<=0){const box=whipBox();if(playerCircles().some(p=>circleRect(p,box))){whip.hit=true;if(takeHit('whip'))return}}
  if(whip.t>=WHIP_WARN+WHIP_STRIKE){if(!whip.hit){combo++;totalDodged++;bestCombo=Math.max(bestCombo,combo);signal('¡ESQUIVASTE LA CADENA!','#f5d080');tone(780)}whip=null;const lv=difficultyAt(dist).level;whipClock=Math.max(3.5,11-lv*.75)+Math.random()*Math.max(2,7-lv*.5)}
}
const WHIP_CUE=.62; // fracción del aviso en que aparece "↓" (deslizarse ahí cubre todo el latigazo)
function whipSign(k){const s=W<800?.78:1,x=krampusX()+2*s,y=ground-262*s,now=k>=WHIP_CUE,pulse=reducedMotion?1:1+(now?.14:.07)*Math.sin(t*(now?26:12)),r=24*pulse;
  c.save();glow(x,y,r*2.6,now?'#ff5a2a77':'#ff8a3d44');
  path([[x-9,y+r-3],[x+9,y+r-3],[x,y+r+11]],now?'#d4282a':'#3b211d');
  ellipse(x,y,r+4,r+4,'#0b0908');ellipse(x,y,r,r,now?'#d4282a':'#3b211d');
  c.beginPath();c.arc(x,y,r+4,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,k/WHIP_CUE));c.strokeStyle=now?'#ffd886':'#ff8a3d';c.lineWidth=4;c.lineCap='round';c.stroke();
  c.fillStyle='#efe2c4';c.textAlign='center';c.textBaseline='middle';
  if(now){c.font='700 30px Spectral, Georgia, serif';c.fillText('↓',x,y+1)}else{c.font='700 34px UnifrakturCook, serif';c.fillText('!',x,y+2)}
  c.restore()}
function drawWhip(){const s=W<800?.78:1,hx=krampusX()+66*s,hy=ground-112*s,box=whipBox();
  if(whip.t<WHIP_WARN){const k=whip.t/WHIP_WARN;glow(hx,hy,36+34*k,'#ff5a2a'+Math.round(50+130*k).toString(16).padStart(2,'0'));c.save();c.translate(hx,hy-6);c.rotate(reducedMotion?0:t*14);for(let i=0;i<6;i++){const a=i/6*Math.PI*2;ellipse(Math.cos(a)*16,Math.sin(a)*16,5,3.4,'#a79c8a')}c.restore();whipSign(k);return}
  const yy=ground+box.y+box.h/2,p=reducedMotion?1:Math.min(1,(whip.t-WHIP_WARN)/.08),x2=box.x+box.w*p;glow(x2,yy,26,'#ff8a3d44');
  for(let x=box.x;x<x2;x+=18){const odd=Math.floor((x-box.x)/18)%2;ellipse(x+9,yy,odd?10:11,odd?4.5:8,'#2a2622');ellipse(x+9,yy,odd?8:9,odd?2.2:5.5,'#b9ad97');if(!odd)ellipse(x+9,yy,5,2.4,'#2a2622')}
  path([[x2,yy-15],[x2+22,yy],[x2,yy+15],[x2+6,yy]],'#e2d6bd','#2a2622',2.5)}
// Al terminar: frase del oráculo, compartir y ranking del modo Infinito
function afterRun(won,score){
  const line=$('oracleLine'),F=window.KRAMPUS_FRASES;
  if(line&&F&&F.length){line.textContent='“'+F[Math.floor(Math.random()*F.length)]+'”';const by=document.createElement('small');by.textContent='— El oráculo de Krampus';line.append(by);line.hidden=false}
  const share=$('share');share.hidden=false;share.textContent='Compartir resultado';
  share.dataset.text=won?'¡Escapé de Krampus! Llegué al refugio con '+cookies+' galletas 👹':mode==='infinite'?'Corrí '+score+' m huyendo de Krampus en el modo Infinito. ¿Me superas? 👹':'Krampus me atrapó a los '+score+' m 👹 ¿Tú llegas más lejos?';
  submitRun(score)}
$('share').onclick=async()=>{const b=$('share'),text=b.dataset.text||'',url=new URL('../',location.href).href;try{if(navigator.share){await navigator.share({title:'¡Corre! Krampus',text,url});return}await navigator.clipboard.writeText(text+' '+url);b.textContent='¡Copiado! Pégalo donde quieras'}catch(e){if(e&&e.name==='AbortError')return;b.textContent='No se pudo compartir'}};
function openRun(){if(!api||!api.token())return;runRequest=api.rpc('iniciar_partida',{p_token:api.token()}).then(r=>r&&r.ok?r.partida:null).catch(()=>null)}
let endRankSeq=0;
// Tarjeta "Los que más huyeron" del final. Sin publicar, ubica esta partida entre el top 10 como posición provisional.
async function renderEndRank(score,saved){const card=$('endRank');if(!card)return;if(mode!=='infinite'||!api){card.hidden=true;card.dataset.state='off';return}
  const seq=++endRankSeq;if(!saved){card.hidden=true;card.dataset.state='loading'}let top,me=null;
  try{const [t,m]=await Promise.all([api.rpc('ver_ranking'),api.token()?api.rpc('mi_ranking',{p_token:api.token()}).catch(()=>null):null]);top=t&&Array.isArray(t.top)?t.top:null;me=m&&m.ok?m:null}catch{top=null}
  if(seq!==endRankSeq)return;if(!top){card.hidden=true;card.dataset.state='off';return}
  const pub=!!(me&&me.publicado&&me.apodo),myName=pub?String(me.apodo).toLowerCase():null,pubBest=pub&&me.metros!=null?Number(me.metros):0;
  const mine=saved?Number(saved.mejor):Math.max(score,pubBest);
  const others=top.filter(p=>!(myName&&String(p.apodo).toLowerCase()===myName)).map(p=>({apodo:String(p.apodo),metros:Number(p.metros)}));
  let pos=others.filter(p=>p.metros>mine).length+1;const full=top.length>=10&&!(myName&&others.length<top.length);
  if(saved)pos=Number(saved.puesto);else if(pub&&mine===pubBest&&me.puesto)pos=Number(me.puesto);
  const outside=pos>10||(full&&pos>others.length);
  const ol=$('endRankList');ol.textContent='';
  const rows=others.slice();if(!outside)rows.splice(pos-1,0,{apodo:'Tú',metros:mine,me:true});
  let shown=rows.slice(0,4);if(outside||!shown.some(r=>r.me)){shown=rows.slice(0,3);shown.push(null,{apodo:'Tú',metros:mine,me:true})}
  shown.forEach((r,i)=>{const li=document.createElement('li');if(!r){li.className='er-gap';li.textContent='⋯';ol.append(li);return}
    const n=r.me?(outside?pos:rows.indexOf(r)+1):rows.indexOf(r)+1,b=document.createElement('i'),nm=document.createElement('span'),m=document.createElement('b');
    b.className='er-num'+(n<=3?' er-m'+n:'');b.textContent=outside&&r.me?'+':String(n);nm.textContent=r.apodo;m.textContent=fmtM(r.metros);
    if(r.me)li.className='is-me';li.append(b,nm,m);ol.append(li)});
  const leader=others[0];
  $('endRankPos').textContent=outside?'Fuera del top 10':pos+'.º puesto';
  $('endRankGap').textContent=!leader?'Eres el primero en huir':outside?'A '+fmtM(Math.max(0,others[Math.min(9,others.length-1)].metros-mine+1))+' del top 10':pos===1?(mine===leader.metros?'Empatado con el primer puesto':'Le sacas '+fmtM(mine-leader.metros)+' al segundo'):'A '+fmtM(leader.metros-mine)+' del primer puesto';
  $('endRankNote').textContent=saved?(Number(saved.mejor)>score?'Tu mejor marca publicada sigue en pie':'Marca guardada en el ranking'):!api.token()?'Posición provisional · ingresa tu código para competir':pub&&score<=pubBest?'Tu mejor marca publicada sigue en pie':'Posición provisional · publica tu marca para guardarla';
  card.hidden=false;card.dataset.state='ready'}
async function submitRun(score){const box=$('rankBox');box.hidden=true;if(mode!=='infinite'||!api){const c=$('endRank');if(c){c.hidden=true;c.dataset.state='off'}return}renderEndRank(score);
  if(!api.token()){box.hidden=false;box.innerHTML='Para competir en el ranking, <a href="../index.html#codigo">ingresa tu código</a> en este navegador.';return}
  if(!runRequest||score<=0)return;box.hidden=false;box.textContent='Enviando tu marca…';const partida=await runRequest;
  if(!partida){box.textContent='Esta partida no quedó registrada para el ranking.';return}sendRun(partida,score)}
async function sendRun(partida,score){const box=$('rankBox');try{const r=await api.rpc('enviar_marca',{p_token:api.token(),p_partida:partida,p_metros:score});
  if(r.ok){box.innerHTML=(r.nuevo?'<strong>¡Nueva mejor marca!</strong> ':'')+'Vas de <strong>#'+Number(r.puesto)+'</strong> en el ranking con <strong>'+fmtM(r.mejor)+'</strong>. <a href="../secreto.html#juego">Ver ranking</a>';renderEndRank(score,{mejor:r.mejor,puesto:r.puesto});return}
  if(r.error==='sin_ranking'){joinRanking(partida,score);return}
  box.textContent=r.error==='token'?'Tu acceso venció: vuelve a ingresar tu código para competir.':'No pudimos validar esta partida para el ranking.'}catch{box.textContent='No pudimos conectar con el ranking.'}}
function joinRanking(partida,score){const box=$('rankBox');
  box.innerHTML='<strong>¿Publicas tus '+fmtM(score)+' en el ranking?</strong><form id="rankForm"><input type="text" id="rankApodo" maxlength="16" placeholder="Tu apodo (3 a 16 caracteres)" autocomplete="nickname" aria-label="Apodo" required><label class="ok"><input type="checkbox" id="rankOk"><span>Acepto publicar mi apodo y mi distancia en el ranking. Mi correo no se muestra. <a href="../privacidad.html" target="_blank" rel="noopener">Privacidad</a></span></label><span class="err" id="rankErr" hidden></span><button type="submit" id="rankSend" disabled>Publicar mi marca</button></form>';
  const ok=$('rankOk'),btn=$('rankSend'),err=$('rankErr');ok.onchange=()=>{btn.disabled=!ok.checked};
  $('rankForm').onsubmit=async e=>{e.preventDefault();if(!ok.checked)return;err.hidden=true;btn.disabled=true;
    try{const r=await api.rpc('configurar_ranking',{p_token:api.token(),p_apodo:$('rankApodo').value,p_publicar:true});
      if(r.ok){box.textContent='Publicando…';sendRun(partida,score);return}
      err.textContent=r.error==='apodo_ocupado'?'Ese apodo ya lo tiene alguien. Prueba otro.':r.error==='apodo'?'Usa de 3 a 16 letras, números, espacios, puntos o guiones.':'No pudimos guardar tu apodo.'}catch{err.textContent='No pudimos conectar con el ranking.'}
    err.hidden=false;btn.disabled=!ok.checked}}
requestAnimationFrame(frame);
})();









