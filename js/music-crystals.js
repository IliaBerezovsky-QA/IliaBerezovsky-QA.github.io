const track=new Audio(new URL('../assets/audio/crystals.mp3?v=51',import.meta.url).href);
track.loop=true;
track.preload='none';
track.volume=.50;

export function syncMusic(enabled){
  if(!enabled){
    track.pause();
    return;
  }
  if(track.paused)track.play().catch(()=>{});
}
