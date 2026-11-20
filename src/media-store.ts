import {db,read} from './local'
import {readLook} from './appearance-store'
import {silent,type AudioSettings} from './sound'
import {defaults,type Mode} from './timer'
import {validate,type Setup} from './sharing'
import type {Look} from './appearance'

export const readAudio=async()=>(await db.audio.get('guest'))?.value??silent
export const editAudio=(edit:(old:AudioSettings)=>AudioSettings)=>db.transaction('rw',db.audio,async()=>{
  await db.audio.put({id:'guest',value:edit(await readAudio())})
})
export async function applySetup(input:Setup){
  const {groups:g}=validate(input)
  await db.transaction('rw',[db.audio,db.workspace,db.look],async()=>{
    const w=await read(),look=await readLook(),audio=await readAudio()
    if(g.timer){
      const {mode,auto,renderer,digits,progress,tally}=g.timer
      w.config={...w.config,mode:mode as Mode,auto:auto as boolean,minutes:Object.fromEntries(Object.keys(defaults[mode as Mode]).map(p=>[p,g.timer![p] as number]))}
      Object.assign(look,{renderer,digits,progress,tally})
    }
    if(g.theme)look.scene={...look.scene,...g.theme} as Look['scene']
    if(g.clock)Object.assign(look,g.clock as Partial<Look>)
    if(g.quotes){
      w.showQuote=g.quotes.home as boolean
      look.quoteGroup=g.quotes.quoteGroup as string;look.quoteFocus=g.quotes.quoteFocus as boolean
    }
    if(g.music||g.sounds)await db.audio.put({id:'guest',value:{...audio,levels:g.sounds?g.sounds as AudioSettings['levels']:audio.levels,track:g.music?String(g.music.track):audio.track}})
    if(g.theme||g.clock||g.quotes||g.timer)await db.look.put({id:'guest',value:look})
    if(g.quotes||g.timer){w.revision++;await db.workspace.put(w)}
  })
}
