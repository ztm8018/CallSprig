// A full benchmark always uses original automatic grades, never human overrides.
const suiteKey=id=>['huifang.eval',buildMeta.version,buildMeta.prompt,buildMeta.rubric,buildMeta.bank,id].join('.')
const historyKey=['huifang.history',benchmarkId,buildMeta.bank,buildMeta.rubric,buildMeta.model].join('.')
function benchmarkStats(results){
 const done=challenge.filter(c=>results[c.id]?.out&&!results[c.id].error)
 const passIds=done.filter(c=>grade(c,results[c.id].out).every(t=>t.ok)).map(c=>c.id)
 const pairs=new Map()
 for(const c of challenge)if(c.pair){
  if(!pairs.has(c.pair))pairs.set(c.pair,[])
  pairs.get(c.pair).push(c.id)
 }
 const complete=done.length===challenge.length
 const pairPassed=[...pairs.values()].filter(ids=>ids.every(id=>passIds.includes(id))).length
 const pairDone=[...pairs.values()].filter(ids=>ids.every(id=>results[id]?.out&&!results[id].error)).length
 return {id:benchmarkId,complete,done:done.length,autoPassed:passIds.length,passIds,pairPassed,pairDone,pairTotal:pairs.size}
}
function differences(previous,current){
 if(!current.complete||!previous?.complete||!Array.isArray(previous.passIds))return null
 const fixed=current.passIds.filter(id=>!previous.passIds.includes(id))
 const lost=previous.passIds.filter(id=>!current.passIds.includes(id))
 return {previous:previous.version,fixed,lost}
}
