import {environments,environmentRate,renderEnvironment} from './environment-audio'
export type Sound={id:string,label:string,category:string,kind:'loop'|'environment'|'noise'|'tone',beat?:number}
export const sounds:Sound[]=[
  ...[['rain','Rain','Weather'],['cafe','Busy café','Lifestyle'],['ocean','Ocean','Nature'],['fan','Ventilation fan','Interior'],['static','Record static','Niche']].map(([id,label,category])=>({id,label,category,kind:'loop' as const})),
  ...environments.map(({id,label,category})=>({id,label,category,kind:'environment' as const})),
  ...['White','Pink','Brown'].map(label=>({id:label.toLowerCase(),label:label+' noise',category:'Focus',kind:'noise' as const})),
  ...([['Delta',2],['Theta',6],['Alpha',10],['Beta',18],['Gamma',40]] as const).map(([label,beat])=>({id:label.toLowerCase(),label:label+' · '+beat+' Hz',category:'Focus',kind:'tone' as const,beat}))
]
export const tracks=[{id:'lantern',label:'Paper Lantern'},{id:'tideline',label:'Tideline Study'}]
// Each lazy chunk contains one original WAV so the offline shell can retain the
// exact samples even on browsers that intercept standalone media requests.
const files=import.meta.glob<string>('../assets/audio/*.wav',{query:'?inline',import:'default'})
export const audioFile=(id:string)=>files['../assets/audio/'+id+'.wav']()
export type Levels=Record<string,number>
export type AudioSettings={levels:Levels,track:string,favorites:string[]}
export const silent:AudioSettings={levels:{},track:'lantern',favorites:[]}

class Mixer{
  context?:AudioContext
  private nodes=new Map<string,{gain:GainNode,stop:()=>void}>()
  private buffers=new Map<string,Promise<AudioBuffer>>()
  private async buffer(ctx:AudioContext,sound:Sound){
    if(sound.kind==='environment'){
      const samples=renderEnvironment(sound.id)
      const buffer=ctx.createBuffer(1,samples.length,environmentRate)
      buffer.copyToChannel(samples,0)
      return buffer
    }
    if(sound.kind==='loop'){
      const uri=await audioFile(sound.id)
      const bytes=Uint8Array.from(atob(uri.slice(uri.indexOf(',')+1)),c=>c.charCodeAt(0))
      return ctx.decodeAudioData(bytes.buffer)
    }
    const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
    const data=buffer.getChannelData(0)
    let brown=0
    // Sum noise bands on octave-spaced update periods for pink noise.
    const bands=Array.from({length:16},()=>Math.random()*2-1)
    let pink=bands.reduce((a,b)=>a+b,0)
    for(let i=0;i<data.length;i++){
      const white=Math.random()*2-1
      brown=.995*brown+.025*white
      const band=Math.min(15,31-Math.clz32((i+1)&-(i+1)))
      pink-=bands[band];bands[band]=Math.random()*2-1;pink+=bands[band]
      const sample=sound.id==='white'?white:sound.id==='brown'?brown*6:(white+pink)/4
      data[i]=sample*.2*Math.min(1,i/128,(data.length-1-i)/128)
    }
    return buffer
  }
  async resume(){
    this.context??=new AudioContext()
    if(this.context.state!=='running')await this.context.resume()
  }
  async pause(){if(this.context)await this.context.suspend()}
  async sync(levels:Levels){
    const ctx=this.context
    if(!ctx)return
    for(const [id,node] of this.nodes){
      if(!(id in levels)){node.stop();node.gain.disconnect();this.nodes.delete(id)}
    }
    await Promise.all(sounds.filter(sound=>sound.id in levels).map(async sound=>{
      const existing=this.nodes.get(sound.id)
      if(existing){existing.gain.gain.setTargetAtTime(levels[sound.id]/100,ctx.currentTime,.015);return}
      const gain=ctx.createGain()
      gain.gain.value=levels[sound.id]/100
      gain.connect(ctx.destination)
      const sources:AudioScheduledSourceNode[]=[]
      const node={gain,stop:()=>sources.forEach(source=>{source.stop();source.disconnect()})}
      this.nodes.set(sound.id,node)
      try{
        if(sound.kind==='tone'){
          const stereo=ctx.createChannelMerger(2),attenuation=ctx.createGain()
          attenuation.gain.value=.08;stereo.connect(attenuation).connect(gain)
          for(const channel of [0,1]){
            const osc=ctx.createOscillator()
            osc.frequency.value=180+channel*sound.beat!
            osc.connect(stereo,0,channel);osc.start();sources.push(osc)
          }
        }else{
          if(!this.buffers.has(sound.id))this.buffers.set(sound.id,this.buffer(ctx,sound))
          const buffer=await this.buffers.get(sound.id)!
          if(this.nodes.get(sound.id)!==node)return
          const source=ctx.createBufferSource()
          source.buffer=buffer;source.loop=true;source.connect(gain);source.start();sources.push(source)
        }
      }catch(error){
        this.buffers.delete(sound.id)
        if(this.nodes.get(sound.id)===node){this.nodes.delete(sound.id);gain.disconnect();throw error}
      }
    }))
  }
}
export const mixer=new Mixer()

