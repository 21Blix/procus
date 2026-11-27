// F22 operator rehearsal. Fixed demo project and loopback endpoint.
const base='projects/demo-procus/databases/(default)/documents'
const url='http://127.0.0.1:8080/v1/'
const headers={Authorization:'Bearer owner','Content-Type':'application/json'}
const tokenPattern=/^[a-f0-9]{32}$/
let after=process.argv[2]
if(after&&!tokenPattern.test(after))throw Error('Pass the last completed 32-character room ID, or omit it to start a sweep.')
const counts={roomsRead:0,pointersRead:0,deletes:0}
async function post(path,body){
  const r=await fetch(url+base+path,{method:'POST',headers,body:JSON.stringify(body)})
  if(!r.ok)throw Error('Emulator returned '+r.status+'; retry from the last completed cursor.')
  return r.json()
}
while(true){
  const q={from:[{collectionId:'rooms'}],orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit:50}
  if(after)q.startAt={values:[{referenceValue:base+'/rooms/'+after}],before:false}
  const page=await post(':runQuery',{structuredQuery:q})
  const rows=page.filter(r=>r.document)
  counts.roomsRead+=Math.max(1,rows.length)
  for(const {document,readTime} of rows){
    const id=document.name.split('/').at(-1),f=document.fields
    const end=Date.parse(f.created.timestampValue)+Number(f.lifetime.integerValue)
    if(!Number.isFinite(end)||!Number.isFinite(Date.parse(readTime)))throw Error('Invalid timestamp. Inspect this room before resuming.')
    if(end<=Date.parse(readTime)){
      const pointer=base+'/roomOwners/'+encodeURIComponent(f.hostUid.stringValue)
      const r=await fetch(url+pointer,{headers});counts.pointersRead++
      const writes=[{delete:document.name,currentDocument:{updateTime:document.updateTime}}]
      if(r.ok){
        const p=await r.json()
        if(p.fields.roomId.stringValue===id)writes.push({delete:p.name,currentDocument:{updateTime:p.updateTime}})
      }else if(r.status!==404)throw Error('Owner lookup failed; retry from the last cursor.')
      await post(':commit',{writes});counts.deletes+=writes.length
    }
    after=id
  }
  if(after)console.log('Completed cursor',after)
  if(rows.length<50)break
}
console.log('Emulator expired-room sweep',counts)
