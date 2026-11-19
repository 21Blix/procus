import {db} from './local'
import {defaultLook,pickScene,type Look,type View} from './appearance'
export type LocalScene={id:string,name:string,category:'Uploads',kind:'image'|'video',width:number,height:number,poster:Blob}
export type MediaFile={id:string,file:Blob}
export const readLook=async():Promise<Look>=>({...defaultLook,...(await db.look.get('guest'))?.value})
export function editLook(update:(old:Look)=>Partial<Look>){
  return db.transaction('rw',db.look,async()=>{
    const old=await readLook()
    await db.look.put({id:'guest',value:{...old,...update(old)}})
  })
}
export const setLook=<K extends keyof Look>(key:K,value:Look[K])=>editLook(()=>({[key]:value}))
export const applyScene=(view:View,id:string,all=false)=>editLook(p=>({scene:all?{Home:id,Focus:id,Ambient:id}:{...p.scene,[view]:id}}))
export const favorite=(id:string)=>editLook(p=>({favorites:p.favorites.includes(id)?p.favorites.filter(x=>x!==id):[...p.favorites,id]}))
export function shuffleScene(view:View){
  return db.transaction('rw',db.look,async()=>{
    const p=await readLook(),id=pickScene(p.category,p.scene[view])
    await db.look.put({id:'guest',value:{...p,scene:{...p.scene,[view]:id}}})
    return id
  })
}
