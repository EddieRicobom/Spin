// Presentation only. Physics and collision samples use the unmodified body angle.
(() => {
  const clamp = x => Math.max(0,Math.min(1,x));

  Spin.startReplay = match => {
    const start=match.history.find(frame=>frame.time>=match.time-.6)?.time ?? match.time;
    const lead=Math.min(1.05,(match.time-start)*1.8);
    const tail=match.result.reason==='Desmonte'?.96:match.result.reason==='Fim de giro'?.45:.32;
    return {start,lead,tail,landing:lead+tail*.75,elapsed:0,duration:lead+tail,result:match.result};
  };

  Spin.replayView = match => {
    const {history,cinematic:clip}=match;
    const progress=clip.lead?clamp(clip.elapsed/clip.lead):1;
    const target=progress===1?match.time:clip.start+(match.time-clip.start)*progress;
    let i=history.length-2;
    while(i>0&&history[i].time>target)i--;
    const a=history[i],b=history[i+1];
    const blend=clamp((target-a.time)/(b.time-a.time||1));
    const interpolate=name=>{
      const top={...match[name]};
      for(const key of ['x','y','vx','vy','spin','lock','angle','guard','dodgeTime','radius','z','leanX','leanY'])
        top[key]=a[name][key]+(b[name][key]-a[name][key])*blend;
      return top;
    };
    return {...match,viewTime:target+Math.max(0,clip.elapsed-clip.lead)*.62,
      player:interpolate('player'),cpu:interpolate('cpu')};
  };

  Spin.visualSpin = (match,top,eliminated) => {
    const clip=match.cinematic;
    const time=clip ? clip.start+clip.elapsed : match.time;
    const energy=clamp(top.spin/top.launchSpin);
    const after=clip ? Math.max(0,clip.elapsed-clip.lead) : 0;
    const braking=eliminated&&(top.spin<=0||top.lock<=0);
    // Integrate a short brake instead of scaling the accumulated angle, which
    // would make a hit or a sudden loss of energy reverse the rotation.
    const stop=top.lock<=0?.09:.19;
    const u=braking?clamp(after/stop):0;
    const running=braking&&after>0 ? clip.start+clip.lead+stop*u*(1-u*.5) : time;
    const strength=match.result&&!clip?0:(1-u)*(.62+.38*energy);
    return {yaw:running*56+top.angle*1.42,strength,phase:running*16+top.angle*.24};
  };
})();
