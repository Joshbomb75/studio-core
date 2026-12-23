'use strict';
// Optional compact mobile captures for a separate legibility review.
const {main,Game}=require('../v2/judge/browser.cjs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const names=process.argv.splice(2);
if(!names.length || names.some(n=>!['cobalt','amber','jade','opal'].includes(n))) throw Error('Supply archived team names');
const play=n=>path.join(__dirname,'results',n,'play');
const out=path.resolve(__dirname,'../../local/cadence4-captures');
process.argv.push(play(names[0]),out);
class Preview extends Game {
  async ready(){
    for(let i=0;i<50;i++){
      if(await this.cdp.evaluate('location.href==='+JSON.stringify(this.url)+' && document.readyState==="complete" && !!document.querySelector("#game[data-state]")')) return;
      await this.settle();
    }
    throw Error('Preview not ready');
  }
}
main(async(page,check,assert)=>{
  for(const name of names) await check(name,async()=>{
    page.url=pathToFileURL(path.resolve(play(name),'index.html')).href;
    await page.open();
    await page.dimensions(375,760);
    const height=await page.cdp.evaluate('document.documentElement.scrollHeight');
    assert(height<3000,'Excessive preview height',height);
    await page.dimensions(375,height);
    await page.screenshot(name);
    return height;
  });
},Preview);
