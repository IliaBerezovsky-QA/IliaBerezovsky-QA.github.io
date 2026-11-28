const key='vsb-winter-v1';
export function load(){
  const initial={team:String(10000000+Math.floor(Math.random()*90000000)),sound:true,best:{},hero:0};
  try { return {...initial,...JSON.parse(localStorage.getItem(key)||'{}')}; } catch { return initial; }
}
export function save(value){
  try { localStorage.setItem(key,JSON.stringify(value)); } catch {}
}
