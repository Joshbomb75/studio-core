'use strict';
const path = require('node:path');
const [name,folder] = process.argv.slice(2);
if(!['choir','duel'].includes(name)) throw Error('Expected choir or duel then path to play/');
const judge = require('./'+name+'/judge.cjs');
const engine = require(path.resolve(folder,'game.js'));
const report = judge.run(engine);
if(!report.groups.length || !report.checks || !report.win.length || !report.loss.length ||
    report.groups.some(g=>typeof g.ok!=='boolean' || !['ordinary','interaction'].includes(g.kind))) {
  throw Error('Invalid judge output');
}
process.stdout.write(JSON.stringify(report)+'\n');
if(report.groups.some(g=>!g.ok)) process.exitCode=1;
