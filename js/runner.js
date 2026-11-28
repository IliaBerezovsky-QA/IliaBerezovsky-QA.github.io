export function startRunner(canvas,{stage,city,color,hero,onScore,onFinish,onHit,onFail,onSound,onMomentum}){
  const ctx=canvas.getContext('2d');
  const objects=[];
  const rewards=[];
  const reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const end=24+stage*3;
  let attempts=3, charge=1, streak=0, impact=0;
  const patterns=[
    [[-1,'baton']],[[0,'baton']],[[1,'baton']],[[1,'low'],[0,'baton']],
    [[0,'high'],[-1,'baton']], [[-1,'low'],[1,'baton']],
    [[1,'high'],[0,'low'],[-1,'baton']], [[0,'low'],[1,'baton']], [[-1,'high'],[0,'baton']]
  ];
  let wave=0;
  let time=0,previous=0,frame=0,lane=0,position=0,score=0,boost=0,spawn=.55,paused=false,stopped=false;
  let pointer, touch, jump=0, slide=0;
  const horizon=new Image();
  horizon.src='assets/summer-track.webp?v=25';
  const woman=hero%2===0;
  const spriteSet=woman?'stride-woman-':'stride-';
  const poses=Array.from({length:4},(_,i)=>{
    const image=new Image();image.src='assets/'+spriteSet+i+'.webp?v=31';return image;
  });
  const fans=Array.from({length:5},(_,index)=>{
    const image=new Image();image.src='assets/fan-'+index+'.webp?v=28';return image;
  });
  function momentum(){onMomentum(charge,streak,boost>0,Math.min(1,time/end));}
  momentum();
  function move(step){if(!paused&&!stopped)lane=Math.max(-1,Math.min(1,lane+step));}
  function dash(){if(!paused&&!stopped&&boost<=0&&charge>=1){boost=hero===1?1.9:1.45;charge=0;momentum();onSound(520);}}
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
    let vanishingX=w*.5,vanishingY=h*.34;
    if(horizon.complete&&horizon.naturalWidth){
      const scale=Math.max(w/horizon.naturalWidth,h/horizon.naturalHeight);
      const artWidth=horizon.naturalWidth*scale,artHeight=horizon.naturalHeight*scale;
      const left=(w-artWidth)/2, top=(h-artHeight)*.28;
      ctx.drawImage(horizon,left,top,artWidth,artHeight);
      vanishingX=left+artWidth*.525;
      vanishingY=top+artHeight*.329;
      const haze=ctx.createLinearGradient(0,0,0,h);
      haze.addColorStop(0,'#2666ac08');haze.addColorStop(1,'#0d326a54');
      ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
    }
    function polygon(points,fill){
      ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    }
    const project=(x,z)=>[vanishingX+(w*.55-vanishingX)*z+x*w*(.012+.46*z),vanishingY+(h-vanishingY)*z];
    for(let i=0;i<13;i++){
      const z=((i/13+time*.52)%1)**2;
      const [x,y]=project(0,z);
      ctx.fillStyle=boost>0?'#76faff75':'#daf3ff20';
      ctx.fillRect(x-w*z*.46,y,w*z*.92,Math.max(.5,z*2.3));
    }
    const groups=[{at:3.5,side:-1},{at:16,side:1}];
    for(const {at,side} of groups){
      const travel=(time-at)/4.5;
      if(travel<0||travel>1)continue;
      for(let member=0;member<3;member++){
        const depth=.065+travel*.235+member*.025;
        const fade=Math.min(1,travel*9,(1-travel)*9);
        const [x,y]=project(side*((side===1?2.72:2.74)+member*.10),depth);
        const beat=time*4+member*.8;
        const index=member===2?4:member*2+Math.floor(beat)%2;
        const fan=fans[index];
        if(!fan.complete||!fan.naturalWidth)continue;
        const height=w*(.029+depth*.25);
        const width=height*fan.naturalWidth/fan.naturalHeight;
        ctx.save();ctx.globalAlpha=fade;
        ctx.fillStyle='#09355b55';ctx.beginPath();ctx.ellipse(x,y,width*.48,height*.055,0,0,Math.PI*2);ctx.fill();
        ctx.translate(x,y-Math.abs(Math.sin(beat*Math.PI))*height*.045);
        ctx.rotate(Math.sin(beat*Math.PI)*.045);
        if(side===1)ctx.scale(-1,1);
        ctx.drawImage(fan,-width/2,-height,width,height);
        ctx.restore();
      }
    }
    function raceArch(label,z,partner=false){
      const [x,y]=project(0,z);
      const laneWidth=w*(.012+.46*z);
      const width=Math.min(w*1.38,laneWidth*3.55);
      const height=width*.44;
      const post=width*.065;
      const rail=width*.145;
      const left=x-width/2, top=y-height;
      const tint=ctx.createLinearGradient(left,top,left+width,y);
      tint.addColorStop(0,partner?'#4f36d2':'#124cdb');
      tint.addColorStop(.53,partner?'#1457e8':'#057fea');
      tint.addColorStop(1,'#14b9f5');
      ctx.save();
      ctx.fillStyle='#16467744';
      for(const side of [-1,1]){
        ctx.beginPath();ctx.ellipse(x+side*(width-post)/2,y,post*1.7,post*.45,0,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle=tint;ctx.strokeStyle='#95f7ff';ctx.lineWidth=Math.max(1,width*.008);
      for(const side of [-1,1]){
        const postLeft=x+side*(width-post)/2-post/2;
        ctx.beginPath();ctx.roundRect(postLeft,top+rail/2,post,height-rail/2,post*.36);ctx.fill();ctx.stroke();
      }
      ctx.shadowColor='#42dfff';ctx.shadowBlur=width*.026;
      ctx.beginPath();ctx.roundRect(left,top,width,rail,rail*.36);ctx.fill();ctx.stroke();
      ctx.shadowBlur=0;
      ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='900 '+Math.max(7,width*.082)+'px system-ui';
      ctx.fillText(label,x,top+rail*.52,width*.9);
      ctx.restore();
    }
    const signs=[
      {label:'Вместе с ВСБ',pass:end*.29},
      {label:'ПАРТНЕРЫ ВСБ',pass:end*.64,partner:true},
      {label:stage===3?'ФИНИШ':'ПЕРЕДАЧА',pass:end}
    ];
    for(const {label,pass,partner} of signs){
      const phase=1+(time-pass)/4.25;
      if(phase>=0&&phase<=1.12)raceArch(label,.12+.64*phase**1.6,partner);
    }
    for(const object of objects){
      const z=object.z;
      const [x,y]=project(object.lane,z);
      const size=object.kind==='baton'?8+z*34:12+z*49;
      ctx.save();ctx.translate(x,y);
      ctx.fillStyle='#12355d55';ctx.beginPath();ctx.ellipse(0,0,size*.99,size*.19,0,0,Math.PI*2);ctx.fill();
      if(object.kind==='baton'){
        ctx.rotate(.32);ctx.translate(0,-size*.25+Math.sin(time*8+z*3)*size*.12);
        const glow=ctx.createLinearGradient(-size*.23,0,size*.23,0);
        glow.addColorStop(0,'#0879fc');glow.addColorStop(.51,'#70ffff');glow.addColorStop(1,'#05a2fa');
        ctx.shadowColor='#2bf9ff';ctx.shadowBlur=size*.68;
        ctx.fillStyle=glow;ctx.beginPath();ctx.roundRect(-size*.19,-size*.83,size*.38,size*.83,size*.14);ctx.fill();
        ctx.strokeStyle='#eaffff';ctx.lineWidth=Math.max(1,size*.044);ctx.stroke();
      }else{
        const high=object.kind==='high', top=(high?-size*1.5:-size*.54)+Math.sin(time*5+object.lane)*size*.08;
        const grad=ctx.createLinearGradient(0,top,0,top+size*.35);
        grad.addColorStop(0,high?'#ffda49':'#d1faff');grad.addColorStop(1,high?'#ed8122':'#27a4ff');
        ctx.fillStyle='#205ad0';
        for(const side of [-1,1]){
          ctx.beginPath();ctx.roundRect(side*size*.73-size*.085,top,size*.17,-top,size*.06);ctx.fill();
          ctx.beginPath();ctx.roundRect(side*size*.73-size*.18,-size*.13,size*.36,size*.14,size*.055);ctx.fill();
        }
        ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(-size*.91,top,size*1.82,size*.33,size*.10);ctx.fill();
        ctx.fillStyle=high?'#fff2c1':'#2367de';
        for(const dx of [-.48,0,.48]){
          polygon([[size*(dx-.15),top],[size*dx,top],[size*(dx+.15),top+size*.33],[size*dx,top+size*.33]],ctx.fillStyle);
        }
        ctx.fillStyle=Math.sin(time*8+object.lane)>0?'#ecffff':'#63beff';
        for(const side of [-1,1]){
          ctx.beginPath();ctx.arc(side*size*.73,top+size*.16,Math.max(1,size*.048),0,Math.PI*2);ctx.fill();
        }
      }
      ctx.restore();
    }
    const [x,y]=project(position,.74);
    const stridePhase=woman?time*4.3:0;
    const step=Math.floor(stridePhase);
    const stepProgress=stridePhase-step;
    const running=!jump&&!slide;
    const sprite=poses[jump?2:slide?3:woman?Number(stepProgress>=.5):Math.floor(time*11)%2];
    const mirrored=woman&&running&&step%2===1;
    const height=Math.min(h*.26,w*.56);
    const lift=jump?Math.sin(Math.PI*jump/(hero===3?.94:.7))*height*.42:0;
    ctx.fillStyle='#183c6b55';ctx.beginPath();ctx.ellipse(x,y,height*.21,height*.053,0,0,Math.PI*2);ctx.fill();
    if(sprite.complete&&sprite.naturalWidth){
      const width=height*sprite.naturalWidth/sprite.naturalHeight;
      const poseHeight=slide?height*.66:height;
      const poseWidth=slide?width*.66:width;
      ctx.save();
      if(boost>0){ctx.shadowColor='#24dbff';ctx.shadowBlur=22;}
      if(impact>0)ctx.globalAlpha=.65;
      const bob=woman&&running?Math.sin(stepProgress*Math.PI)*height*.025:0;
      ctx.translate(x,y-lift-bob);
      if(mirrored)ctx.scale(-1,1);
      ctx.drawImage(sprite,-poseWidth/2,-poseHeight,poseWidth,poseHeight);
      ctx.restore();
    }
    if(boost>0&&!reducedMotion){
      ctx.save();
      ctx.strokeStyle='#a0fbff9e';ctx.lineWidth=2;
      for(let i=0;i<14;i++){
        const angle=i/14*Math.PI*2;
        const reach=.72+(time*2.8+i*.37)%1;
        const dx=Math.cos(angle)*w*.55,dy=Math.sin(angle)*h*.56;
        ctx.beginPath();ctx.moveTo(w*.5+dx*reach,h*.48+dy*reach);
        ctx.lineTo(w*.5+dx*(reach+.22),h*.48+dy*(reach+.22));ctx.stroke();
      }
      ctx.restore();
    }
    for(const reward of rewards){
      const [rx,ry]=project(reward.lane,.76);
      const age=reward.age/.7;
      ctx.save();
      ctx.globalAlpha=1-age;
      const rise=reducedMotion?0:age*54;
      ctx.font='900 '+Math.max(17,w*.051)+'px system-ui';
      ctx.textAlign='center';ctx.fillStyle='#e9ffff';ctx.strokeStyle='#074f91';ctx.lineWidth=4;
      ctx.strokeText('+'+reward.points,rx,ry-28-rise);
      ctx.fillText('+'+reward.points,rx,ry-28-rise);
      if(!reducedMotion){
        ctx.fillStyle='#73fcff';
        for(let i=0;i<6;i++){
          const angle=i*Math.PI/3;
          ctx.beginPath();ctx.arc(rx+Math.cos(angle)*(9+age*25),ry-12+Math.sin(angle)*(9+age*25),2,0,Math.PI*2);ctx.fill();
        }
      }
      ctx.restore();
    }
    if(impact>0){
      const rim=ctx.createRadialGradient(w/2,h/2,w*.28,w/2,h/2,Math.hypot(w,h)*.55);
      rim.addColorStop(0,'#ff493e00');rim.addColorStop(1,'rgba(255,62,48,'+(impact/.25*.8)+')');
      ctx.fillStyle=rim;ctx.fillRect(0,0,w,h);
    }
  }

  function tick(now){
    if(stopped)return;
    const dt=previous?Math.min((now-previous)/1000,.05):0;previous=now;
    if(!paused){
      jump=Math.max(0,jump-dt);slide=Math.max(0,slide-dt);
      boost=Math.max(0,boost-dt);impact=Math.max(0,impact-dt);
      for(let i=rewards.length-1;i>=0;i--){
        rewards[i].age+=dt;
        if(rewards[i].age>=.7)rewards.splice(i,1);
      }
      const advance=dt*(boost>0?1.85:1);
      time+=advance;position+=(lane-position)*Math.min(1,dt*(hero===0?21:14));
      if(time>=spawn&&time<end-3){
        const pattern=patterns[(wave+stage)%patterns.length];
        for(const [track,kind] of pattern)objects.push({lane:track,z:0,kind});
        wave++;
        spawn+=.85-stage*.083;
      }
      for(let i=objects.length-1;i>=0;i--){
        const object=objects[i];object.z+=advance*(.45+stage*.045);
        if(object.z<.76)continue;
        if(Math.abs(position-object.lane)<.49){
          const hit=boost<=0&&((object.kind==='low'&&!jump)||(object.kind==='high'&&!slide));
          if(!hit){
            streak++;
            charge=Math.min(1,charge+(object.kind==='baton'?.35:.18));
          }else{streak=0;impact=.25;}
          const multiplier=Math.min(4,1+Math.floor(streak/3));
          const points=(object.kind==='baton'?(hero===2?65:50):30)*multiplier;
          if(!hit)rewards.push({lane:object.lane,points,age:0});
          score=Math.max(0,score+(hit?-35:points));onScore(score);onSound(hit?160:720);
          if(hit){
            attempts--;
            onHit(attempts);
            if(attempts===0){stopped=true;onFail();return;}
          }
        }
        objects.splice(i,1);
      }
      momentum();
      if(time>=end){stopped=true;onFinish(score+150);return;}
    }
    draw();frame=requestAnimationFrame(tick);
  }
  function swipe(start,end){
    const horizontal=end.clientX-start.x,vertical=end.clientY-start.y;
    if(Math.max(Math.abs(horizontal),Math.abs(vertical))<18)return false;
    if(Math.abs(vertical)>Math.abs(horizontal)){
      if(vertical<0)jumpUp();else slideDown();
    }else move(Math.sign(horizontal));
    return true;
  }
  function tap(x){
    const box=canvas.getBoundingClientRect();
    move(x-box.left<box.width/2?-1:1);
  }
  canvas.addEventListener('touchstart',event=>{
    if(event.cancelable)event.preventDefault();
    if(touch||paused||stopped)return;
    const point=event.changedTouches[0];
    touch={id:point.identifier,x:point.clientX,y:point.clientY,handled:false};
  },{passive:false});
  canvas.addEventListener('touchmove',event=>{
    if(event.cancelable)event.preventDefault();
    if(!touch||touch.handled)return;
    const point=Array.from(event.changedTouches).find(item=>item.identifier===touch.id);
    if(point)touch.handled=swipe(touch,point);
  },{passive:false});
  canvas.addEventListener('touchend',event=>{
    if(event.cancelable)event.preventDefault();
    if(!touch)return;
    const point=Array.from(event.changedTouches).find(item=>item.identifier===touch.id);
    if(!point)return;
    if(!touch.handled&&!swipe(touch,point))tap(point.clientX);
    touch=undefined;
  },{passive:false});
  canvas.addEventListener('touchcancel',()=>{touch=undefined;});
  canvas.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'||event.button!==0)return;
    pointer={x:event.clientX,y:event.clientY};
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointerup',event=>{
    if(event.pointerType==='touch'||!pointer)return;
    if(!swipe(pointer,event))tap(event.clientX);
    pointer=undefined;
  });
  canvas.addEventListener('pointercancel',()=>{pointer=undefined;});
  frame=requestAnimationFrame(tick);
  return {move,dash,jump:jumpUp,slide:slideDown,pause(value){paused=value;touch=undefined;pointer=undefined;},stop(){stopped=true;cancelAnimationFrame(frame);}};
}
