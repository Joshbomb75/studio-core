'use strict';
const {main, Game} = require('../v2/judge/browser.cjs');
const {isDeepStrictEqual: same} = require('node:util');
const [name] = process.argv.splice(2,1);
if (!['choir','duel'].includes(name)) throw Error('Expected choir or duel then path to play/');
const judge = require('./'+name+'/judge.cjs');
const {win,loss} = judge.run(judge);
const specials = name==='choir' ? ['left','hold','rest','echo'] : ['seal','mirror','first'];

class Venue extends Game {
  async ready() {
    for (let i=0;i<60;i++) {
      if (await this.cdp.evaluate("document.readyState==='complete' && location.protocol==='file:'")) return;
      await this.settle();
    }
    throw Error('Game did not open');
  }
  async state() {
    return this.cdp.evaluate(`(() => {
      const shown = node => node && node.getClientRects().length > 0 &&
        getComputedStyle(node).visibility !== 'hidden' && getComputedStyle(node).opacity !== '0';
      const get = id => document.getElementById(id);
      const state = JSON.parse(get('game').dataset.state);
      const fields = Object.fromEntries(Object.keys(state).map(k=>[k,shown(get(k)) ? get(k).textContent.trim() : null]));
      const buttons = Object.fromEntries(${JSON.stringify([...judge.commands,'restart'])}.map(k=>{
        const b=get(k);return [k,b?.tagName==='BUTTON' && shown(b) ? b.disabled : null];
      }));
      return {state,fields,buttons,overflow:document.documentElement.scrollWidth>innerWidth+1};
    })()`);
  }
}

main(async (game,check,assert)=>{
  for (const [title,width,route,goal] of [
    ['Desktop win',1280,win,'won'],['Narrow loss',375,loss,'lost'],
    ['Narrow special actions',375,specials,null]]) {
    await check(title,async()=>{
      await game.dimensions(width,width===375?760:900);
      let s=judge.initial();
      function verify(observed, trace) {
        const evidence={trace,observed,expected:s};
        assert(same(observed.state,s),'Displayed state diverges',evidence);
        assert(!observed.overflow,'Page overflows horizontally',evidence);
        for (const key of Object.keys(s)) {
          assert(observed.fields[key]===String(s[key]),'Field '+key+' hidden or wrong',evidence);
        }
        for (const cmd of judge.commands) {
          assert(observed.buttons[cmd]===same(judge.step(s,cmd),s),'Button '+cmd+' legality',evidence);
        }
        assert(observed.buttons.restart===false,'Restart unavailable',evidence);
      }
      if (title==='Desktop win') verify(await game.state(),[]);
      verify(await game.click('restart'),[]);
      let trace=[];
      for(const action of route) {
        const next=judge.step(s,action);
        assert(!same(next,s),'Invalid judge route',{trace,action});
        trace.push(action);
        s=next;
        verify(await game.click(action),trace.slice());
      }
      if(goal) assert(s.status===goal,'Wrong outcome',s);
      const outcome=s.status;
      s=judge.initial();
      verify(await game.click('restart'),['restart']);
      return {width,route,outcome};
    });
  }
}, Venue);
