import {initializeApp} from 'firebase/app'
import {browserLocalPersistence,browserPopupRedirectResolver,connectAuthEmulator,GoogleAuthProvider,initializeAuth} from 'firebase/auth'
import {accountsEnabled,emulator,firebaseOptions} from './config'
import {connectFirestoreEmulator,initializeFirestore,memoryLocalCache} from 'firebase/firestore'

function connect(name?:string){
  if(!accountsEnabled)throw Error('Accounts are unavailable on this deployment.')
  const app=initializeApp(firebaseOptions,name)
  const auth=initializeAuth(app,{persistence:browserLocalPersistence,...(emulator?{}:{popupRedirectResolver:browserPopupRedirectResolver})})
  if(emulator)connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true})
  const cloud=initializeFirestore(app,{localCache:memoryLocalCache()})
  if(emulator)connectFirestoreEmulator(cloud,'127.0.0.1',8080)
  return {auth,cloud}
}
let client:ReturnType<typeof connect>|undefined
export const firebase=()=>client??=connect()
let guest:ReturnType<typeof connect>|undefined
export const roomGuest=()=>guest??=connect('procus-room-guest')
// Official Auth emulator manual-credential flow. It issues a google.com
// provider identity without loading Google's hosted OAuth or iframe scripts.
export function googleTestCredential(input:string){
  const email=input.trim().toLowerCase()
  if(!emulator||!/^\S+@\S+\.\S+$/.test(email))throw Error('Enter an email for the local Google test identity.')
  return GoogleAuthProvider.credential(JSON.stringify({sub:email,email,email_verified:true}))
}
