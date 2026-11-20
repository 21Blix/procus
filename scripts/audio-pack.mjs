// Original CC0 sound design. Deterministic PCM, with a wrapped overlap at each seam.
import {mkdirSync,writeFileSync} from 'node:fs'
const rate=16000, tau=2*Math.PI
const folder='assets/audio'
mkdirSync(folder,{recursive:true})
for(const [index,id] of ['rain','cafe','ocean','fan','static','lantern','tideline'].entries()){
  const music=index>=5, length=rate*(music?16:8), overlap=rate/4
  const raw=new Float32Array(length+overlap)
  let seed=index+1,low=0,mid=0,previous=0
  for(let i=0;i<raw.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=seed/2**31-1,t=i/rate
    low+=0.025*(noise-low);mid+=0.18*(noise-mid)
    const wave=f=>Math.sin(tau*f*t)
    const clink=Math.exp(-12*(t%1.71))*wave(980)
    const voices=(wave(121+2*wave(.5))+wave(190+wave(.8)))*(.5+.5*wave(.7))
    const notes=index===5?[220,261.63,329.63,392,293.66,261.63,196,246.94]:[146.83,220,293.66,349.23,261.63,220,174.61,196]
    const f=notes[Math.floor(t*2)%notes.length],beat=t%.5
    const pluck=(1-Math.exp(-beat*70))*Math.exp(-beat*5)*(wave(f)+.24*wave(f*2))
    const values=[.24*mid+.12*(noise-previous),.46*low+.045*voices+.06*clink,
      (.16+.7*(.5-.5*wave(.125))**2)*mid,.55*low+.055*wave(96),
      .09*noise+(Math.abs(noise)>.998?.3*noise:0),.19*pluck+.045*wave(110),.16*pluck+.05*wave(73.5)]
    raw[i]=values[index];previous=noise
  }
  const wav=Buffer.alloc(44+length*2)
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32)
  wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(length*2,40)
  for(let i=0;i<length;i++){
    const w=Math.min(1,i/overlap)
    const sample=i<overlap?raw[length+i]*(1-w)+raw[i]*w:raw[i]
    wav.writeInt16LE(Math.round(sample*32767),44+2*i)
  }
  writeFileSync(folder+'/'+id+'.wav',wav)
}
