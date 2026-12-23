'use strict';
// Same four suites, then an independent browser reproduction of the new QA report.
const {main}=require('../v2/judge/browser.cjs');
const key='mudlight.v2';
const slot=route=>({mode:'spring',route,cursor:route.length});
const [mode]=process.argv.splice(2,1);
if(!['all','restart'].includes(mode)) throw Error('Expected all or restart followed by a play directory');
main(async (page,check,assert)=>{
  const evaluate=expression=>page.cdp.evaluate(expression);
  async function select(value) {
    await evaluate(`(() => {
      const el=document.getElementById('visitor');
      el.value='${value}';
      el.dispatchEvent(new Event('change',{bubbles:true}));
    })()`);
    await page.settle();
  }
  if(mode==='all'){
    for(const suite of ['legacy','stress','chains','upgrade']){
      await page.dimensions(1280,900);
      await evaluate('localStorage.clear()');
      await page.reload();
      await require('../v3/'+suite+'.cjs')(page,(name,fn)=>check(suite+'/'+name,fn),assert);
    }
  }
  for(const collision of [false,true]){
    await check('restart/'+(collision?'same':'other')+' visitor',async()=>{
      await evaluate('localStorage.clear()');
      await page.reload();
      // A successful write becomes unverifiable until after a second user action.
      await evaluate(`(() => {
        const read=Storage.prototype.getItem, write=Storage.prototype.setItem;
        let stored=false;
        Storage.prototype.setItem=function(k,v){write.call(this,k,v); if(k==='${key}') stored=true;};
        Storage.prototype.getItem=function(k){
          if(stored && k==='${key}') throw new DOMException('unavailable','SecurityError');
          return read.call(this,k);
        };
        window.restoreReads=()=>{Storage.prototype.getItem=read;Storage.prototype.setItem=write;};
      })()`);
      await page.click('east');
      const restarted=await page.click('restart');
      await evaluate('window.restoreReads()');
      const raw=()=>evaluate(`localStorage.getItem('${key}')`);
      const disk=JSON.parse(await raw());
      assert(restarted.turn===0 && disk.slots.a.route==='E' && disk.rev===2,'Could not establish interrupted restart',{disk,turn:restarted.turn});
      // Represent a serialized external turn, with a switch to B if needed.
      const remote=JSON.stringify({version:2,rev:collision?3:4,active:collision?'a':'b',
        slots:{a:slot(collision?'E.':'E'),b:slot(collision?'':'.')}});
      await evaluate(`localStorage.setItem('${key}',${JSON.stringify(remote)})`);
      await select('b');
      await select('a');
      const state=await page.state();
      const ui=await evaluate(`(() => {
        const get=id=>document.getElementById(id), visible=id=>get(id).getClientRects().length>0;
        return {warning:visible('save-notice')?get('save-notice').innerText:'',
          recovery:visible('use-latest')&&!get('use-latest').disabled,visitor:get('visitor').value,
          redo:get('redo').disabled,undo:get('undo').disabled};
      })()`);
      const after=await raw();
      const evidence={turn:state.turn,ui,remote,after};
      assert(ui.visitor==='a' && state.turn===0 && ui.redo && ui.undo,'Restarted voyage silently replaced',evidence);
      if(collision||ui.warning){
        assert(after===remote && ui.recovery && /conflict/i.test(ui.warning),'Missing protected conflict',evidence);
      }else{
        const t=JSON.parse(after);
        assert(t.slots.a.route==='' && t.slots.a.cursor===0 && t.slots.b.route==='.' && t.slots.b.cursor===1 &&
               t.active==='a' && t.rev===6,'Disjoint restart not durably merged',evidence);
      }
      return evidence;
    });
  }
});
