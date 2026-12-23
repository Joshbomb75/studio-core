'use strict';
// All defects apply to disposable CommonJS copies only. Vary one mistake at a time.
// Keep each function self-contained so the harness can append its source verbatim.
module.exports = {
  choir: {
    deadline(s,c,t) {
      if(t.turn>s.turn && t.turn===12 && t.status==='won') t.status='lost';
    },
    holdStreak(s,c,t) {
      if(c==='hold' && t.turn>s.turn) t.streak=s.streak;
    },
    doubleSpend(s,c,t) {
      if(c==='echo' && t.turn>s.turn && t.bank.length>=2) t.echo=s.echo-1;
    },
    busyEcho(s,c,t) {
      if(c==='echo' && t.turn>s.turn && s.bank.every(i=>s.pads[i])) Object.assign(t,s);
    },
    pairBonus(s,c,t) {
      if(t.turn>s.turn && t.score>s.score && t.bank.length===3) t.score-=2;
    }
  },
  duel: {
    guardCap(s,c,t) {
      if(c==='second' && t.turn>s.turn && s.deck[1]===2 && s.guard>=2 && t.foe>0)
        t.guard+=s.guard+4-5;
    },
    reflection(s,c,t) {
      if(c==='mirror' && t.turn>s.turn && t.hp===0 && t.foe===0) t.status='won';
    },
    sealDeadline(s,c,t) {
      if(c==='seal' && t.turn>s.turn && t.turn%3===0 && t.status!=='live') {
        t.exile=[t.deck.pop()]; t.seal=0;
      }
    },
    overflow(s,c,t) {
      if(c==='mirror' && t.turn>s.turn && s.deck[0]===2 && s.guard===0 && t.foe>0) t.foe+=6;
    },
    restore(s,c,t) {
      if(c==='mirror' && t.turn>s.turn && t.mirror===s.mirror && t.rage>=2) t.mirror--;
    }
  }
};
