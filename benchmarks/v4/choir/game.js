'use strict';
function initial() {
  return {turn:0, pads:[0,0,0], heat:0, score:0, streak:0, status:'live'};
}
function step(state, command) {
  if (state.status !== 'live') return state;
  const index = ['left','middle','right'].indexOf(command);
  const s = {...state, pads:state.pads.slice()};
  if (index !== -1 && !s.pads[index]) {
    s.pads[index] = index + 2;
    s.heat += 2;
  } else if (command === 'rest') s.heat = Math.max(0,s.heat-2);
  else return state;
  s.turn++;
  const rings = [];
  for (let i=0; i<3; i++) {
    if (s.pads[i] > 0 && --s.pads[i] === 0) rings.push(i);
  }
  if (rings.length) {
    s.score += rings.reduce((n,i)=>n+i+2,0) + s.streak;
    s.streak++;
    s.heat = Math.max(0,s.heat-rings.length);
  } else s.streak = 0;
  s.status = s.heat >= 6 || s.turn >= 12 ? 'lost' : s.score >= 18 ? 'won' : 'live';
  return s;
}
if (typeof module !== 'undefined') module.exports = {initial,step};
else window.game = {initial,step};
