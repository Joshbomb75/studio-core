// Offline compatibility tests only. Review and pin source before executing.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compareTrack} from './track.mjs'
const vectors=JSON.parse(readFileSync(new URL('./vectors.json',import.meta.url),'utf8'))
assert.equal(vectors.length,28)
assert.equal(new Set(vectors.map(v=>v.name)).size,vectors.length)
for(const v of vectors)assert.deepEqual(compareTrack(v.plan,v.report),v.expect,v.name)
const s=JSON.stringify
const range=n=>Array.from({length:n},(_,i)=>i+1)
const raw=(p,r)=>compareTrack(s(p),s(r))
const quiet=['track-1',1,[]], empty=['track-1',[1],[],[]]
const trap=new Proxy({},{get(){throw Error('object access')},ownKeys(){throw Error('enumeration')}})
for(const x of [trap,null,false,1,Symbol('x'),{},['track-1',1,[]],'['.repeat(2049)]){
  assert.equal(compareTrack(x,trap).status,'invalid-plan')
  assert.equal(compareTrack(s(quiet),x).status,'invalid-report')
}
assert.equal(compareTrack(s(quiet),s(empty),true).status,'invalid-report')
for(const reason of ['','X','a\n','a/','test_1','1ab','a'.repeat(49),'β','a-']){
  assert.equal(raw(['track-1',1,[[reason,1,0,0]]],empty).status,'invalid-plan')
}
for(const token of ['1.0','1e0','+1','01','null','true','{}','1 ','1\n']){
  assert.equal(compareTrack('["track-1",'+token+',[]]',s(empty)).status,'invalid-plan')
}
const all=range(64)
const windows=range(16).map(i=>['a'.repeat(46)+String(i).padStart(2,'0'),64,63,0])
const plan=['track-1',64,windows]
const report=['track-1',all,windows.map(w=>w.slice(0,2)),all]
assert.equal(raw(plan,report).status,'aligned')
assert.equal(raw(['track-1',65,windows],report).status,'invalid-plan')
assert.equal(raw(['track-1',64,[...windows,['f',1,0,0]]],report).status,'invalid-plan')
for(const k of [1,2,3]){
  const r=structuredClone(report)
  r[k].push(r[k][0])
  assert.equal(raw(plan,r).status,'invalid-report')
}
let exercises=0
// Independent mask oracle. Include empty, overlapping and disjoint windows,
// every start/end pair on eight positions, and every one-row deletion.
const indices=range(8)
const slots=[null]
for(const left of indices)for(const right of indices)if(left<=right)slots.push([left,right])
for(const a of slots)for(const b of slots){
  const active=[a,b].filter(Boolean)
  const keep=indices.filter(i=>active.some(([lo,hi])=>lo<=i&&i<=hi))
  const rules=active.map(([lo,hi],j)=>['mark'+j,hi,hi-lo,0])
  const target=['track-1',8,rules], seen=rules.map(w=>w.slice(0,2))
  for(const drop of [0,...indices]){
    const got=raw(target,['track-1',indices.filter(i=>i!==drop),seen,keep])
    assert.equal(got.status,drop?'mismatch':'aligned')
    assert.deepEqual(got.rows.missing,drop?[drop]:[])
    assert.deepEqual(got.unbacked,keep.includes(drop)?[drop]:[])
    assert.equal(got.retained.first,null)
    exercises++
  }
}
assert.equal(exercises,12321)
console.log({vectors:vectors.length,intervalAndDeletionCases:exercises})
