'use strict';
// Adjudicate Pearl's legacy counterexample in a real page. Both possible
// baselines carry identical A. B and selection are the only remote changes.
const {main}=require('../v2/judge/browser.cjs');
const key='mudlight.v2',old='mudlight-run.attempt.v1';
const legacy=JSON.stringify({version:1,mode:'neap',actions:'E'});
const slot=(mode,route,cursor=route.length)=>({mode,route,cursor});
main(async(page,check,assert)=>{
  const evaluate=expr=>page.cdp.evaluate(expr);
  const read=()=>evaluate(`localStorage.getItem('${key}')`);
  const change=async visitor=>{
    await evaluate(`(() => {const el=document.getElementById('visitor'); el.value='${visitor}';
      el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await page.settle();
  };
  for(const fail of [false,true]){
    await check(fail?'unconfirmed initialization':'confirmed initialization',async()=>{
      await evaluate(`localStorage.clear();localStorage.setItem('${old}',${JSON.stringify(legacy)})`);
      let hook;
      if(fail) hook=await page.cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
        let wrote=false;
        const read=Storage.prototype.getItem, write=Storage.prototype.setItem;
        Storage.prototype.getItem=function(k){
          if(wrote&&k==='${key}') throw new DOMException('Unavailable','SecurityError');
          return read.call(this,k);
        };
        Storage.prototype.setItem=function(k,v){write.call(this,k,v); if(k==='${key}') wrote=true;};
        window.releaseReads=()=>{Storage.prototype.getItem=read;Storage.prototype.setItem=write;};
      })()`});
      try { await page.reload(); }
      finally { if(hook) await page.cdp.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:hook.identifier}); }
      const init=await page.state();
      if(!fail) {
        const token=await read();
        // Isolate confirmation timing. Both arms lose reads on the next local action.
        assert(JSON.parse(token).rev===1,'Expected initialization',token);
        await evaluate(`(()=>{const r=Storage.prototype.getItem;Storage.prototype.getItem=function(k){
          if(k==='${key}') throw new DOMException('Unavailable','SecurityError');return r.call(this,k);
        };window.releaseReads=()=>{Storage.prototype.getItem=r;};})()`);
      }
      const local=await page.click('wait');
      await evaluate('window.releaseReads()');
      const before=JSON.parse(await read());
      assert(init.turn===1 && local.turn===2 && before.rev===1 && before.slots.a.route==='E','Fixture failed',{init,local,before});
      const remote={version:2,rev:4,active:'b',slots:{a:slot('neap','E'),b:slot('spring','N',0)}};
      await evaluate(`localStorage.setItem('${key}',${JSON.stringify(JSON.stringify(remote))})`);
      await change('b');
      const b=await page.state();
      const after=JSON.parse(await read());
      const notice=await evaluate("document.getElementById('save-notice').innerText");
      const redo=await evaluate("!document.getElementById('redo').disabled");
      await change('a');
      const a=await page.state();
      const evidence={before,remote,after,notice,redo,localA:a.turn,localB:b.turn};
      assert(a.turn===2 && b.turn===0 && redo && after.rev===5 && after.active==='b' &&
        after.slots.a.route==='E.' && after.slots.a.cursor===2 && after.slots.b.route==='N' &&
        after.slots.b.cursor===0,'Did not merge the independent edit',evidence);
      return evidence;
    });
  }
});
