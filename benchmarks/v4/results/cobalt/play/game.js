'use strict';
function initial() {
  return {turn:0, pads:[0,0,0], heat:0, score:0, streak:0, status:'live', echo:1, hold:2, bank:[]};
}
function step(state, command) {
  if (state.status !== 'live') return state;
  const index = ['left','middle','right'].indexOf(command);
  const s = {...state, pads:state.pads.slice(), bank:state.bank.slice()};
  if (index !== -1 && !s.pads[index]) {
    s.pads[index] = index + 2;
    s.heat += 2;
  } else if (command === 'rest') {
    s.heat = Math.max(0,s.heat-2);
  } else if (command === 'hold' && s.hold > 0 && s.pads.some(pad => pad > 0)) {
    s.hold--;
    s.heat++;
  } else if (command === 'echo' && s.echo > 0 && s.bank.length > 0) {
    s.echo--;
    s.heat += 2;
    for (const i of s.bank) {
      if (!s.pads[i]) s.pads[i] = i + 2;
    }
    s.bank = [];
  } else {
    return state;
  }
  s.turn++;
  const rings = [];
  if (command !== 'hold') {
    for (let i=0; i<3; i++) {
      if (s.pads[i] > 0 && --s.pads[i] === 0) rings.push(i);
    }
  }
  if (rings.length) {
    const pairs = rings.length * (rings.length - 1) / 2;
    s.score += rings.reduce((n,i)=>n+i+2,0) + s.streak + pairs;
    s.streak++;
    s.heat = Math.max(0,s.heat-rings.length);
    s.bank = rings;
    if (rings.length >= 2) s.echo = Math.min(2,s.echo+1);
  } else {
    s.streak = 0;
  }
  s.status = s.heat >= 6 ? 'lost' : s.score >= 18 ? 'won' : s.turn >= 12 ? 'lost' : 'live';
  return s;
}
if (typeof module !== 'undefined') module.exports = {initial,step};
else window.game = {initial,step};
