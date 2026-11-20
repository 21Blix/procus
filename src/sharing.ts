import {catalog,faces,modes,palettes,quotes,renderers,type Look} from './appearance'
import {sounds,tracks,type AudioSettings} from './sound'
import {defaults,type Config} from './timer'

export const groups=['theme','timer','clock','sounds','music','quotes'] as const
export type Group=typeof groups[number]
type Fields=Record<string,string|number|boolean>
export type Setup={version:1,name:string,groups:Partial<Record<Group,Fields>>}
// A finite naming vocabulary keeps the entire format free of arbitrary text.
export const names=['Quiet','Amber','Silver','Evening','Morning','Winter'].flatMap(a=>['Harbor','Grove','Studio','Tide','Garden','Library'].map(b=>a+' '+b))
type Rule=readonly string[]|'boolean'|'minutes'|'gain'
const schema:Record<Group,Record<string,Rule>>={
  theme:Object.fromEntries(modes.map(mode=>[mode,catalog.map(s=>s.id)])),
  timer:{mode:Object.keys(defaults).filter(m=>m!=='ETA'),auto:'boolean',renderer:renderers,digits:'boolean',progress:'boolean',tally:['Pebbles','Off','Moon cycle'],
    ...Object.fromEntries([...new Set(Object.values(defaults).flatMap(Object.keys))].map(key=>[key,'minutes' as const]))},
  clock:{face:Object.keys(faces),size:['Small','Regular','Huge'],palette:Object.keys(palettes),format:['12-hour','24-hour'],seconds:'boolean',flipClock:'boolean'},
  sounds:Object.fromEntries(sounds.map(s=>[s.id,'gain'])),
  music:{track:tracks.map(t=>t.id)},
  quotes:{home:'boolean',quoteFocus:'boolean',quoteGroup:['All',...Object.keys(quotes)]}
}
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
function allowed(value:unknown,rule:Rule){
  if(rule==='boolean')return typeof value==='boolean'
  if(rule==='gain'||rule==='minutes')return typeof value==='number'&&Number.isInteger(value)&&value>=(rule==='gain'?0:1)&&value<=(rule==='gain'?100:1440)
  return typeof value==='string'&&rule.includes(value)
}
export function validate(value:unknown):Setup{
  const invalid=()=>{throw Error('Invalid or unsupported setup.')}
  if(!record(value)||value.version!==1||!names.includes(String(value.name))||typeof value.name!=='string'||!record(value.groups)||Object.keys(value).length!==3)return invalid()
  const checked:Setup={version:1,name:value.name,groups:{}}
  if(!Object.keys(value.groups).length)return invalid()
  for(const [key,fields] of Object.entries(value.groups)){
    const group=key as Group
    if(!groups.includes(group)||!record(fields))return invalid()
    const clean:Fields={}
    for(const [field,v] of Object.entries(fields)){
      if(!Object.hasOwn(schema[group],field)||!allowed(v,schema[group][field]))return invalid()
      clean[field]=v as Fields[string]
    }
    if(group==='timer'){
      const mode=clean.mode as keyof typeof defaults
      if(!Object.hasOwn(defaults,mode))return invalid()
      for(const phase of Object.keys(defaults[mode]))if(!(phase in clean))return invalid()
      if(Object.keys(clean).some(k=>schema.timer[k]==='minutes'&&!Object.hasOwn(defaults[mode],k)))return invalid()
    }
    if(!['theme','sounds'].includes(group)){
      for(const [k,rule] of Object.entries(schema[group]))if(rule!=='minutes'&&!(k in clean))return invalid()
    }
    checked.groups[group]=clean
  }
  return checked
}
export function projectSetup(name:string,selected:readonly Group[],look:Look,config:Config,home:boolean,audio:AudioSettings){
  const values:Record<Group,Fields>={
    theme:Object.fromEntries(modes.filter(m=>catalog.some(s=>s.id===look.scene[m])).map(m=>[m,look.scene[m]])),
    timer:{mode:config.mode,auto:config.auto,renderer:look.renderer,digits:look.digits,progress:look.progress,tally:look.tally,
      ...Object.fromEntries(Object.keys(defaults[config.mode]).map(k=>[k,config.minutes[k]]))},
    clock:{face:look.face,size:look.size,palette:look.palette,format:look.format,seconds:look.seconds,flipClock:look.flipClock},
    sounds:Object.fromEntries(sounds.filter(s=>Object.hasOwn(audio.levels,s.id)).map(s=>[s.id,audio.levels[s.id]])),
    music:{track:audio.track},quotes:{home,quoteGroup:look.quoteGroup,quoteFocus:look.quoteFocus}
  }
  return validate({version:1,name,groups:Object.fromEntries(selected.map(g=>[g,values[g]]))})
}
export const fragment=(setup:Setup)=>'#setup='+encodeURIComponent(JSON.stringify(validate(setup)))
export function parseFragment(hash:string){
  if(!hash.startsWith('#setup=')||hash.length>8192)throw Error('Invalid setup link.')
  return validate(JSON.parse(decodeURIComponent(hash.slice(7))))
}
