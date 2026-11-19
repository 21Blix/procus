import {describe,expect,it} from 'vitest'
import {defaultLook,clockText,pickScene,projectTimer,quoteFor,quotes,catalog} from '../src/appearance'
import {command,preset,start} from '../src/timer'
describe('shared display projection',()=>{
  it('preserves exact boundaries and pause time across renderer changes',()=>{
    const c=preset('Pomodoro'),s=start(c,0,'display','UTC')
    expect(projectTimer(s,c,0)).toEqual({text:'25:00',fraction:0,phase:'Focus'})
    command(s,'pause',750000)
    expect(projectTimer(s,c,850000)).toEqual({text:'12:30',fraction:.5,phase:'Focus'})
    command(s,'resume',850000)
    expect(projectTimer(s,c,1600000)).toEqual({text:'00:00',fraction:1,phase:'Focus'})
  })
  it('leaves stopwatch progress unbounded',()=>{
    const c=preset('Stopwatch')
    expect(projectTimer(start(c,1000),c,62000)).toEqual({text:'01:01',fraction:null,phase:'Focus'})
  })
  it('filters random choices and the original quote pool',()=>{
    for(const s of catalog)expect(pickScene(s.category,'absent',()=>0)).toBe(s.id)
    expect(pickScene('All',catalog[0].id,()=>0)).not.toBe(catalog[0].id)
    for(const [category,texts] of Object.entries(quotes))expect(texts).toContain(quoteFor(category,2))
  })
  it('formats a local afternoon in both hour systems',()=>{
    const at=new Date(2026,10,18,14,3,4)
    expect(clockText(at,defaultLook)).toBe('14:03')
    expect(clockText(at,{...defaultLook,format:'12-hour',seconds:true})).toMatch(/02:03:04\sPM/)
  })
})
