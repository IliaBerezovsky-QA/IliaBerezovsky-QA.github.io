export function startRunner(canvas,{stage,city,color,hero,onScore,onFinish,onHit,onFail,onSound}){
  const ctx=canvas.getContext('2d');
  const objects=[];
  const end=18+stage*2;
  let attempts=3;
  let time=0,previous=0,frame=0,lane=0,position=0,score=0,boost=0,cooldown=0,spawn=.55,paused=false,stopped=false;
  let pointer, jump=0, slide=0;
  const horizon=new Image();
  horizon.src='assets/winter-track.webp';
  function move(step){if(!paused&&!stopped)lane=Math.max(-1,Math.min(1,lane+step));}
  function dash(){if(!paused&&!stopped&&cooldown<=0){boost=hero===1?1.32:.85;cooldown=4;onSound(520);}}
  function jumpUp(){if(!paused&&!stopped&&!slide&&!jump){jump=hero===3?.94:.7;onSound(390);}}
  function slideDown(){if(!paused&&!stopped&&!jump&&!slide){slide=hero===3?.95:.67;onSound(230);}}
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#218ee7');sky.addColorStop(.5,'#c9e9ff');sky.addColorStop(1,'#9abdde');
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    if(horizon.complete&&horizon.naturalWidth){
      const scale=Math.max(w/horizon.naturalWidth,h/horizon.naturalHeight);
      const artWidth=horizon.naturalWidth*scale,artHeight=horizon.naturalHeight*scale;
      ctx.drawImage(horizon,(w-artWidth)/2,(h-artHeight)*.28,artWidth,artHeight);
      const haze=ctx.createLinearGradient(0,0,0,h);
      haze.addColorStop(0,'#2666ac08');haze.addColorStop(1,'#0d326a54');
      ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
    }
    function polygon(points,fill){
      ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    }
    polygon([[w*.45,h*.38],[w*.55,h*.38],[w*1.17,h],[-w*.17,h]],['#5675a4a8','#9bcae3a8','#466798b8','#7296bfa8'][(stage+city+2)%4]);
    const project=(x,z)=>[w/2+x*w*(.037+.31*z),h*(.38+.62*z)];
    for(const boundary of [-1.5,-.5,.5,1.5]){
      polygon([project(boundary-.015,0),project(boundary+.015,0),project(boundary+.015,1),project(boundary-.015,1)],'#dff5ffbb');
    }
    for(let i=0;i<22;i++){
      const z=((i/22+time*.65)%1)**2;
      const [x,y]=project(0,z);
      ctx.fillStyle='#d4f0ff35';ctx.fillRect(x-w*z*.49,y,w*z*.98,Math.max(.4,z*2));
    }
    if(time>end-4){
      const z=Math.min(.76,(time-end+4)*.19);
      const [x,y]=project(0,z);
      ctx.shadowBlur=12;ctx.shadowColor='#5df4ff';ctx.strokeStyle='#69f9ff';ctx.lineWidth=5+z*10;ctx.strokeRect(x-w*(.08+z*.38),y-(30+z*90),w*(.16+z*.76),30+z*90);
      ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 14px system-ui';ctx.fillText(stage===3?'ФИНИШ':'ПЕРЕДАЧА',x,y-(36+z*90));ctx.shadowBlur=0;
    }
    for(const object of objects){
      const z=object.z;
      const [x,y]=project(object.lane,z);
      const size=8+z*34;
      ctx.save();ctx.translate(x,y);
      if(object.kind==='high'){
        ctx.fillStyle='#224ab7';ctx.fillRect(-size*.95,-size*1.4,size*.16,size*1.4);ctx.fillRect(size*.79,-size*1.4,size*.16,size*1.4);
        ctx.fillStyle='#fff0aa';ctx.fillRect(-size*.95,-size*1.4,size*1.9,size*.34);
      }else if(object.kind==='low'){
        ctx.fillStyle='#143cc5';ctx.fillRect(-size*.9,-size*.6,size*1.8,size*.5);
        ctx.fillRect(-size*.85,-size*.15,size*.18,size*.35);
        ctx.fillRect(size*.65,-size*.15,size*.18,size*.35);
        ctx.fillStyle='#f5fcff';ctx.fillRect(-size*.53,-size*.5,size*1.06,size*.17);
      }else{
        ctx.rotate(.25);ctx.shadowColor='#32efff';ctx.shadowBlur=size;
        ctx.fillStyle='#25e6ff';ctx.fillRect(-size*.18,-size,size*.36,size*.9);
        ctx.strokeStyle='#f0ffff';ctx.lineWidth=2;ctx.strokeRect(-size*.18,-size,size*.36,size*.9);
      }
      ctx.restore();
    }
    const [x,y]=project(position,.74);
    const size=Math.min(w*.084,h*.055), stride=Math.sin(time*21)*size*.4;
    ctx.save();ctx.translate(x,y);
    ctx.fillStyle='#17375855';ctx.beginPath();ctx.ellipse(0,3,size*.8,size*.25,0,0,Math.PI*2);ctx.fill();
    if(jump)ctx.translate(0,-Math.sin(Math.PI*jump/(hero===3?.94:.7))*size*1.65);
    if(slide)ctx.scale(1,.46);
    ctx.lineCap='round';ctx.lineWidth=size*.27;
    for(const side of [-1,1]){
      ctx.strokeStyle='#162b5e';ctx.beginPath();ctx.moveTo(side*size*.16,-size*.75);ctx.lineTo(side*size*.42,-size*.32+stride*side);ctx.lineTo(side*size*.45,stride*side);ctx.stroke();
      ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(side*size*.36,-size*1.35);ctx.lineTo(side*size*.64,-size*.86-stride*side*.5);ctx.stroke();
    }
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-size*.44,-size*1.6,size*.88,size*.92,size*.17);ctx.fill();
    ctx.fillStyle='#192b52';ctx.beginPath();ctx.roundRect(-size*.29,-size*1.48,size*.58,size*.54,size*.13);ctx.fill();
    ctx.fillStyle='#ffcaad';ctx.beginPath();ctx.arc(0,-size*1.86,size*.33,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#87eaff';ctx.fillRect(size*.57,-size*.98,size*.15,size*.48);
    ctx.restore();
    ctx.fillStyle='#f3fbffb8';
    for(let i=0;i<22;i++){
      const sx=((i*.618+time*.045)%1)*w;
      const sy=((i*.391+time*(.022+(i%4)*.009))%1)*h;
      ctx.beginPath();ctx.arc(sx,sy,1+i%3*.55,0,Math.PI*2);ctx.fill();
    }
  }
  function tick(now){
    if(stopped)return;
    const dt=previous?Math.min((now-previous)/1000,.05):0;previous=now;
    if(!paused){
      jump=Math.max(0,jump-dt);slide=Math.max(0,slide-dt);
      boost=Math.max(0,boost-dt);cooldown=Math.max(0,cooldown-dt);
      const advance=dt*(boost>0?1.85:1);
      time+=advance;position+=(lane-position)*Math.min(1,dt*(hero===0?21:14));
      if(time>=spawn&&time<end-3){
        const track=Math.floor(Math.random()*3)-1;
        const roll=Math.random();
        objects.push({lane:track,z:0,kind:roll<.15+stage*.025?'low':roll<.29+stage*.055?'high':'baton'});
        spawn+=.52-stage*.055;
      }
      for(let i=objects.length-1;i>=0;i--){
        const object=objects[i];object.z+=advance*(.45+stage*.045);
        if(object.z<.76)continue;
        if(Math.abs(position-object.lane)<.49){
          const hit=boost<=0&&((object.kind==='low'&&!jump)||(object.kind==='high'&&!slide));
          const points=object.kind==='baton'?(hero===2?65:50):20;
          score=Math.max(0,score+(hit?-35:points));onScore(score);onSound(hit?160:720);
          if(hit){
            attempts--;
            onHit(attempts);
            if(attempts===0){stopped=true;onFail();return;}
          }
        }
        objects.splice(i,1);
      }
      if(time>=end){stopped=true;onFinish(score+150);return;}
    }
    draw();frame=requestAnimationFrame(tick);
  }
  canvas.addEventListener('pointerdown',event=>{pointer={x:event.clientX,y:event.clientY};canvas.setPointerCapture?.(event.pointerId);});
  canvas.addEventListener('pointerup',event=>{
    if(pointer===undefined)return;
    const delta=event.clientX-pointer.x, vertical=event.clientY-pointer.y;pointer=undefined;
    if(Math.abs(vertical)>18&&Math.abs(vertical)>Math.abs(delta)) { if(vertical<0)jumpUp();else slideDown(); }
    else if(Math.abs(delta)>18)move(Math.sign(delta));
    else{const box=canvas.getBoundingClientRect();move(event.clientX-box.left<box.width/2?-1:1);}
  });
  canvas.addEventListener('pointercancel',()=>{pointer=undefined;});
  frame=requestAnimationFrame(tick);
  return {move,dash,jump:jumpUp,slide:slideDown,pause(value){paused=value;},stop(){stopped=true;cancelAnimationFrame(frame);}};
}
