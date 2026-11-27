import {onAuthStateChanged,deleteUser,reauthenticateWithCredential,reauthenticateWithPopup,GoogleAuthProvider,EmailAuthProvider} from 'firebase/auth'
import {emulator,removalMarker,workspaceName} from './config'
import {doc,collection,query,getDocsFromServer,limit,runTransaction,writeBatch} from 'firebase/firestore'
import {db,openAccount} from '../local'
import {firebase,googleTestCredential} from './firebase'
import {PersonalSync} from './engine'
import Dexie from 'dexie'

export let sync:PersonalSync|undefined
export const eraseCounts={headReads:0,dataReads:0,queries:0,writes:0,deletes:0}
let finishingErasure=false
export async function initializeAccount(){
  const {auth}=firebase()
  await auth.authStateReady()
  const uid=auth.currentUser?.uid
  const cleanup=localStorage.getItem(removalMarker)
  if(cleanup&&cleanup!==uid){
    await Dexie.delete(workspaceName(cleanup))
    localStorage.removeItem(removalMarker)
  }
  if(uid){openAccount(uid);sync=new PersonalSync(db);await sync.start()}
  onAuthStateChanged(auth,user=>{
    if(user?.uid!==uid&&!finishingErasure){
      document.getElementById('root')?.replaceChildren()
      void sync?.stop()
      location.reload()
    }
  })
}
export async function eraseAccount(password:string,progress:(message:string)=>void){
  const {auth,cloud}=firebase(),user=auth.currentUser
  if(!user||user.uid!==db.uid)throw Error('Sign in again to erase this account.')
  if(user.providerData.some(p=>p.providerId==='password'))await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email!,password))
  else if(emulator)await reauthenticateWithCredential(user,googleTestCredential(user.email!))
  else await reauthenticateWithPopup(user,new GoogleAuthProvider())
  const head=doc(cloud,'users',user.uid,'sync','head')
  const frozen=await runTransaction(cloud,async tx=>{
    eraseCounts.headReads++
    const h=await tx.get(head)
    if(!h.data()?.erasing)tx.set(head,{revision:(h.data()?.revision??0)+1,writer:'erasure',sequence:0,erasing:true})
    return !h.data()?.erasing
  })
  if(frozen)eraseCounts.writes++
  progress('Private writes frozen')
  for(const name of ['data','receipts','handoffs','chunks']){
    let count=0
    while(true){
      const page=await getDocsFromServer(query(collection(cloud,'users',user.uid,name),limit(100)))
      eraseCounts.queries++;eraseCounts.dataReads+=Math.max(1,page.size)
      if(page.empty)break
      const batch=writeBatch(cloud);for(const record of page.docs)batch.delete(record.ref)
      await batch.commit();eraseCounts.deletes+=page.size;count+=page.size;progress('Removed '+count+' '+name+' records')
    }
  }
  const {owned,removeRoom}=await import('../rooms/service')
  const roomClient={auth,cloud,user}
  const roomId=await owned(roomClient)
  eraseCounts.dataReads++
  if(roomId){await removeRoom(roomClient,roomId);eraseCounts.deletes+=2;progress('Removed hosted room')}
  // Keep the content-free freeze marker: another offline device may still
  // hold an unexpired ID token. Identity deletion is the final remote step.
  await sync?.stop()
  finishingErasure=true
  localStorage.setItem(removalMarker,user.uid)
  try{await deleteUser(user)}finally{finishingErasure=false}
  sessionStorage.setItem('procus.last-erasure-counts',JSON.stringify(eraseCounts))
  location.reload()
}
