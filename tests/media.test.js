import {describe,it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {providerLink} from '../src/providers'
import {projectSetup,groups,names,fragment,parseFragment,validate} from '../src/sharing'
import {defaultLook} from '../src/appearance'
import {silent,sounds,tracks} from '../src/sound'
import {preset} from '../src/timer'
import {environments,environmentRate,renderEnvironment} from '../src/environment-audio'

it('renders distinct, attributed twelve-second loops and round-trips every gain',()=>{
  const manifest=JSON.parse(readFileSync('public/provenance.json','utf8'))
  const ids=manifest.assets.find(entry=>entry.source==='src/environment-audio.ts'&&entry.license==='CC0-1.0').catalogIds
  expect(environments.map(s=>s.id)).toEqual(ids)
  const signatures=new Set(),levels={}
  for(const [index,id] of ids.entries()){
    const samples=renderEnvironment(id)
    expect(samples.length).toBe(12*environmentRate)
    let energy=0,peak=0
    for(const value of samples){energy+=value*value;peak=Math.max(peak,Math.abs(value))}
    expect(Math.sqrt(energy/samples.length)).toBeGreaterThan(.005)
    expect(peak).toBeLessThan(1)
    signatures.add(energy)
    levels[id]=index+1
  }
  expect(signatures.size).toBe(ids.length)
  const setup=projectSetup(names[0],['sounds'],defaultLook,preset('Pomodoro'),true,{...silent,levels})
  expect(parseFragment(fragment(setup)).groups.sounds).toEqual(levels)
})

describe('official public provider forms',()=>{
  const spotify='0Lr4kGOYn9l83EjuK6cZFQ',yt='M7lc1UVf-VE',list='PL1234567890123456'
  for(const [input,embed] of [
    ...['track','album','playlist'].map(kind=>['open.spotify.com/intl-fr/'+kind+'/'+spotify+'?si=private','open.spotify.com/embed/'+kind+'/'+spotify]),
    ...['album/music/123','album/music/123?i=456','song/music/456','playlist/music/pl.abcdef'].map(path=>['music.apple.com/us/'+path,'embed.music.apple.com/us/'+path]),
    ...['artist/title','artist/sets/title'].map(path=>['soundcloud.com/'+path,'w.soundcloud.com/player/?url='+encodeURIComponent('https://soundcloud.com/'+path)]),
    ...['youtu.be/'+yt,'www.youtube.com/watch?v='+yt,'www.youtube.com/shorts/'+yt].map(path=>[path,'www.youtube.com/embed/'+yt]),
    ['www.youtube.com/playlist?list='+list,'www.youtube.com/embed/videoseries?list='+list]
  ])it(input,()=>expect(providerLink('https://'+input)?.embed).toBe('https://'+embed))
  for(const path of ['albums/B012345678?trackAsin=B012345679','tracks/B012345678','playlists/B012345678'])it('Amazon '+path,()=>{
    const url='https://music.amazon.in/'+path
    expect(providerLink(url)).toEqual({provider:'Amazon Music',url,embed:null})
  })
  it('uses the selected track ASIN for a US Amazon album link',()=>{
    expect(providerLink('https://music.amazon.com/albums/B012345678?trackAsin=B012345679')?.embed).toBe('https://music.amazon.com/embed/B012345679/')
  })
  for(const url of ['javascript:alert(1)','https://soundcloud.com/a/b/s-private','https://soundcloud.com/a/b?secret_token=s-private','https://open.spotify.com.evil.test/track/'+spotify,'https://user:password@youtu.be/'+yt,'https://www.youtube.com/channel/example','https://music.apple.com/library/playlist/a','https://open.spotify.com/user/private'])it('rejects '+url,()=>expect(providerLink(url)).toBeUndefined())
})
describe('portable schema',()=>{
  const privateText='PRIVATE-SENTINEL-IDENTITY'
  const look={...defaultLook,name:privateText,scene:{...defaultLook.scene,Home:'blob:'+privateText},opacities:{[privateText]:1},favorites:[privateText],notes:privateText}
  const config={...preset('Pomodoro'),priority:privateText,minutes:{...preset('Pomodoro').minutes,[privateText]:14},task:privateText}
  const audio={...silent,levels:{rain:0,[privateText]:100},favorites:['https://soundcloud.com/'+privateText+'/song'],token:privateText,history:privateText}
  it('round trips every nonempty subset without private data',()=>{
    for(let mask=1;mask<64;mask++){
      const selected=groups.filter((_,i)=>mask&(1<<i))
      const setup=projectSetup(names[0],selected,look,config,true,audio)
      expect(Object.keys(setup.groups)).toEqual(selected)
      expect(decodeURIComponent(fragment(setup))).not.toContain(privateText)
      expect(parseFragment(fragment(setup))).toEqual(setup)
      if(setup.groups.theme)expect(setup.groups.theme).not.toHaveProperty('Home')
    }
  })
  it('rejects arbitrary text, upload IDs, injected properties, objects, versions and out-of-range numbers',()=>{
    const setup=projectSetup(names[0],groups,look,config,true,audio)
    for(const value of [{...setup,name:privateText},{...setup,privateText},{...setup,version:2},...[
      {tasks:{}},{theme:{Home:'blob:'+privateText}},{music:{track:privateText}},{sounds:{rain:101}},{sounds:{rain:{note:privateText}}},{quotes:{...setup.groups.quotes,displayName:privateText}},{clock:{...setup.groups.clock,face:privateText}},{timer:{...setup.groups.timer,priority:privateText}}
    ].map(extra=>({...setup,groups:{...setup.groups,...extra}}))])expect(()=>validate(value)).toThrow()
    expect(()=>parseFragment('#setup=%zz')).toThrow()
  })
})
it('ships attributed, non-silent mono PCM with a continuous loop boundary',()=>{
  const manifest=readFileSync('public/provenance.json','utf8')
  for(const {id} of [...sounds.filter(s=>s.kind==='loop'),...tracks]){
    const file='assets/audio/'+id+'.wav',wav=readFileSync(file)
    expect(manifest).toContain(file)
    expect(wav.toString('ascii',8,12)).toBe('WAVE')
    const samples=Array.from({length:(wav.length-44)/2},(_,i)=>wav.readInt16LE(44+i*2))
    const deltas=samples.slice(1).map((s,i)=>Math.abs(s-samples[i])).sort((a,b)=>a-b)
    expect(Math.abs(samples[0]-samples.at(-1))).toBeLessThanOrEqual(deltas[Math.floor(deltas.length*.999)])
    expect(samples.some(x=>Math.abs(x)>512)).toBe(true)
  }
})
