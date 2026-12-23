'use strict';
function initial() {
  return {turn:0,beds:[1,0,2],water:4,fruit:0,status:'live'};
}
function step(state,command) {
  if(state.status!=='live') return state;
  const s={...state,beds:[...state.beds]};
  const i=['west','center','east'].indexOf(command);
  if(i>=0 && s.water){
    s.water--;
    s.beds[i]=Math.min(3,s.beds[i]+2);
  } else if(command==='rain') s.water=Math.min(5,s.water+2);
  else return state;
  s.turn++;
  if(s.turn%2===0) s.beds=s.beds.map(v=>v?Math.min(3,v+1):0);
  if(s.turn%3===0) s.beds=s.beds.map(v=>Math.max(0,v-1));
  s.beds=s.beds.map(v=>{if(v!==3) return v; s.fruit+=2; return 0});
  s.status=s.fruit>=13?'won':s.turn>=9?'lost':'live';
  return s;
}
if(typeof module!=='undefined') module.exports={initial,step};
else window.game={initial,step};
