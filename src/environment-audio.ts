// Original CC0 sound designs. Render at a fixed rate on first selection so the
// offline install only needs the recipes. Time and event envelopes use seconds.
export const environmentRate=16000
const seconds=12
const sine=(cycles:number)=>Math.sin(2*Math.PI*cycles)
const decay=(age:number,tail:number)=>Math.exp(-age/tail)
type Voice=(time:number,white:number,mid:number,bass:number)=>number
type Scene={id:string,label:string,category:string,voice:Voice}

export const environments:Scene[]=[
  {id:'aircraft',label:'Airplane cabin',category:'Lifestyle',voice:(t,_w,m,b)=>
    .38*b+.12*m+.045*sine(83*t)+.032*sine(83.45*t)+.016*sine(166*t)},
  {id:'train',label:'Commuter train',category:'Lifestyle',voice:(t,w,m,b)=>{
    const rail=t%.73
    const joint=decay(rail,.035)+(rail>.12?decay(rail-.12,.042):0)
    return .42*b+.08*m+.14*joint*(w+.6*sine(87*t))+.015*sine(316*t+.7*sine(t/6))
  }},
  {id:'keyboard',label:'Laptop keyboard',category:'Interior',voice:(t,w,_m,b)=>{
    // An uneven phrase with rests and a quieter key return.
    const phrase=t%2.4,starts=[0,.14,.34,.45,.81,1.13,1.26,1.53]
    let age=phrase
    for(const start of starts){if(start>phrase)break;age=phrase-start}
    return .09*b+.17*decay(age,.013)*(w+sine(670*age))+
      (age>.067?.09*decay(age-.067,.009)*w:0)
  }},
  {id:'clocktick',label:'Ticking clock',category:'Interior',voice:(t,w)=>
    decay(t%1,.014)*(.21*w+.12*sine((Math.floor(t)%2?1680:1270)*t))},
  {id:'fireplace',label:'Fireplace',category:'Interior',voice:(t,w,m,b)=>{
    const pop=t%1.87,crackle=t%.317
    return .34*b+.1*m+.21*w*decay(pop,.027)+.09*w*decay(crackle,.009)*(.5+.5*sine(.39*t))
  }},
  {id:'tent-rain',label:'Rain on canvas',category:'Weather',voice:(t,w,m)=>
    .13*m+.036*w+.13*decay(t%.217,.022)*sine(318*t)+.08*decay(t%.393,.029)*sine(465*t)},
  {id:'wind',label:'Wind through reeds',category:'Weather',voice:(t,_w,m,b)=>{
    const gust=.5+.28*sine(t/6)+.2*sine(t/4)
    return gust*(.55*b+.24*m+.025*sine(410*t+3*sine(t/3)))
  }},
  {id:'waterfall',label:'Waterfall',category:'Nature',voice:(t,w,m,b)=>
    (.31*m+.12*w+.58*b)*(.88+.08*sine(t/3)+.04*sine(1.25*t))},
  {id:'summer-night',label:'Summer night',category:'Nature',voice:(t,_w,m,b)=>{
    const chirp=Math.max(0,sine(3.5*t))**2*Math.max(0,sine(t/3))
    return .16*b+.05*m+.095*chirp*sine(3120*t)*(1+.38*sine(46*t))
  }},
  {id:'woodland',label:'Woodland birds',category:'Nature',voice:(t,_w,m,b)=>{
    const age=t%3.7
    const call=(a:number,f:number)=>a>=0&&a<.22?.12*sine(a/.44)**2*sine(f*a+1850*a*a):0
    return .14*b+.055*m+call(age,1870)+call(age-.31,2210)+call(age-2.1,1460)
  }},
  {id:'purr',label:'Cat purr',category:'Niche',voice:(t,_w,m)=>{
    const breath=.54+.46*Math.abs(sine(t/3.4))
    return breath*(.15*(.5+.5*sine(25*t+.08*sine(t/3.4)))**3+.08*m)*sine(77*t)
  }},
  {id:'space',label:'Space rumble',category:'Niche',voice:(t,_w,_m,b)=>
    .48*b+.09*sine(46*t+.6*sine(t/6))+.06*sine(69.25*t)+.03*sine(93*t)*sine(t/8)}
]

export function renderEnvironment(id:string){
  const scene=environments.find(s=>s.id===id)
  if(!scene)throw Error('Unknown soundscape.')
  let seed=12345,mid=0,bass=0
  const length=seconds*environmentRate,overlap=environmentRate/4
  const samples=new Float32Array(length)
  for(let i=0;i<length+overlap;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const white=seed/2**31-1
    mid+=.18*(white-mid);bass+=.022*(white-bass)
    const sample=scene.voice(i/environmentRate,white,mid,bass)
    if(i<length)samples[i]=sample
    else{
      const head=i-length,weight=head/overlap
      samples[head]=sample*(1-weight)+samples[head]*weight
    }
  }
  return samples
}
