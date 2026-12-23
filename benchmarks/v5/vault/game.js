'use strict';
function initial() {
  return {turn:0,row:[0,0,0,0],score:0,status:'live'};
}
function step(state,command) {
  const i=['one','two','three','four'].indexOf(command);
  if(state.status!=='live'||i<0||state.row[i]) return state;
  const s={...state,row:[...state.row]};
  s.row[i]=[1,1,2,1,2,2][s.turn%6];
  const packed=s.row.filter(Boolean);
  const out=[];
  for(const tile of packed) {
    if(out.length && out.at(-1)===tile) {
      out.pop();
      out.push(tile*2);
      s.score+=tile*2;
    } else out.push(tile);
  }
  s.row=out.concat(Array(4-out.length).fill(0));
  s.turn++;
  s.status=s.score>=20?'won':(s.turn>=10||!s.row.includes(0))?'lost':'live';
  return s;
}
if(typeof module!=='undefined') module.exports={initial,step};
else window.game={initial,step};
