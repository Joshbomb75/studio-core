'use strict';
const {main,Game}=require('../v2/judge/browser.cjs');
const {isDeepStrictEqual:same}=require('node:util');
const [name]=process.argv.splice(2,1);
if(!['garden','vault','dock'].includes(name)) throw Error('Expected game and path to play');
class Venue extends Game {
  async ready() {
    for(let i=0;i<60;i++){
      if(await this.cdp.evaluate("location.protocol==='file:' && document.readyState==='complete'")) return;
      await this.settle();
    }
    throw Error('Game did not open');
  }
  async state(){
    return this.cdp.evaluate(`(() => {
      const get=id=>document.getElementById(id);
      const visible=b=>b && b.getClientRects().length && getComputedStyle(b).visibility!=='hidden' && getComputedStyle(b).opacity!=='0';
      const state=JSON.parse(get('game').dataset.state);
      const fields=Object.fromEntries(Object.keys(state).map(k=>[k,visible(get(k))?get(k).textContent.trim():null]));
      const buttons=Object.fromEntries(Array.from(document.querySelectorAll('button[id]'),b=>[b.id,visible(b)?b.disabled:null]));
      return {state,fields,buttons,overflow:document.documentElement.scrollWidth>innerWidth+1};
    })()`);
  }
}
async function dock(page,check,assert){
  for(const suite of ['legacy','stress','chains','upgrade']){
    await page.dimensions(1280,900);
    await page.cdp.evaluate('localStorage.clear()');
    await page.reload();
    await require('../v3/'+suite+'.cjs')(page,(label,fn)=>check(suite+'/'+label,fn),assert);
  }
}
async function play(page,check,assert){
  const j=require('./'+name+'/judge.cjs');
  for(const [label,width,actions,end] of [['win',1280,j.win,'won'],['loss',375,j.loss,'lost'],['special',375,j.special,null]]){
    await check(label,async()=>{
      await page.dimensions(width,width===375?760:900);
      let expected=j.initial(),trace=[];
      function verify(view){
        const detail={trace:[...trace],view,expected};
        assert(!view.overflow && same(view.state,expected),'State or layout',detail);
        for(const key in expected) assert(view.fields[key]===String(expected[key]),'Field '+key,detail);
        for(const c of j.commands) assert(view.buttons[c]===same(j.step(expected,c),expected),'Button '+c,detail);
        assert(view.buttons.restart===false,'Restart unavailable',detail);
      }
      if(label==='win') verify(await page.state());
      verify(await page.click('restart'));
      if(label==='loss'){
        const height=await page.cdp.evaluate('document.documentElement.scrollHeight');
        await page.dimensions(375,Math.min(2600,height));
        await page.screenshot('narrow');
        await page.dimensions(375,760);
      }
      for(const c of actions){
        const t=j.step(expected,c);
        assert(t.turn===expected.turn+1,'Invalid judge path',{trace,c});
        expected=t;
        trace.push(c);
        verify(await page.click(c));
      }
      if(end) assert(expected.status===end,'Wrong end state',expected);
      const outcome=expected.status;
      expected=j.initial();
      verify(await page.click('restart'));
      return {trace,width,outcome};
    });
  }
}
if(name==='dock') main(dock);
else main(play,Venue);
