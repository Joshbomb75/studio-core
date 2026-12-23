'use strict';
function initial() {
  return {turn:0,deck:[1,2,3,2,1,3],hp:8,foe:18,guard:0,rage:0,status:'live'};
}
function step(state, command) {
  const index = ['first','second','third'].indexOf(command);
  if (state.status !== 'live' || index < 0) return state;
  const s = {...state,deck:[...state.deck]};
  const card = s.deck.splice(index,1)[0];
  s.deck.push(card);
  if (card === 1) s.foe -= 4;
  if (card === 2) s.guard += 4;
  if (card === 3) {s.foe--; s.guard+=2;}
  s.foe = Math.max(0,s.foe);
  const damage = [2,3,5][s.turn%3] + s.rage;
  s.turn++;
  if (s.foe) {
    s.hp = Math.max(0,s.hp-Math.max(0,damage-s.guard));
    s.rage = s.guard >= damage ? Math.min(3,s.rage+1) : 0;
    s.guard = Math.min(5,Math.max(0,s.guard-damage));
  }
  s.status = !s.hp ? 'lost' : !s.foe ? 'won' : s.turn >= 9 ? 'lost' : 'live';
  return s;
}
if (typeof module !== 'undefined') module.exports = {initial,step};
else window.game = {initial,step};
