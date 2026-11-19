import type {CSSProperties} from 'react'
import {faces,palettes,type Look,type Projection,type Renderer} from './appearance'
export function Flip({text}:{text:string}){
  return <span className="flip-row">{[...text].map((char,i)=><span key={i} className={/\d/.test(char)?'flip-tile':'flip-separator'}><span key={char}>{char}</span></span>)}</span>
}
export function typeStyle(look:Look):CSSProperties{
  const [family,weight]=faces[look.face], [paper,ink]=palettes[look.palette]
  return {fontFamily:'"'+family+'", monospace',fontWeight:weight,'--tile':paper,'--tile-ink':ink,'--scale':({Small:.8,Regular:1,Huge:1.35}[look.size]??1)} as CSSProperties
}
export function TimerDisplay({model,style,digits=true,preview=false}:{model:Projection,style:Renderer,digits?:boolean,preview?:boolean}){
  const fraction=model.fraction??0
  const graphic=!['Digits','Flip'].includes(style)
  return <div className={'timer-display display-'+style.replace(' ','-').toLowerCase()} role={preview?'img':'timer'} aria-label={model.phase+' timer, '+model.text} data-fraction={model.fraction??'unbounded'}>
    {graphic&&<div aria-hidden="true" className="timer-art" style={{'--turn':fraction+'turn'} as CSSProperties}>
      {style==='Bar'&&<div className="bar-track"><i style={{width:fraction*100+'%'}}/></div>}
      {style==='Gauge'&&<svg viewBox="0 0 160 85"><path d="M10 75a70 70 0 0 1 140 0" pathLength="100"/><path className="gauge-fill" d="M10 75a70 70 0 0 1 140 0" pathLength="100" strokeDasharray={fraction*100+' 100'}/></svg>}
      {style==='Dot matrix'&&<div className="pixel-grid">{Array.from({length:60},(_,i)=><i key={i} className={i<Math.round(fraction*60)?'lit':''}/>)}</div>}
      {style==='Pie'&&<div className="pie-disc"/>}
    </div>}
    {(!graphic||digits)&&<span className="timer-value" aria-hidden="true">{style==='Flip'?<Flip text={model.text}/>:model.text}</span>}
    {graphic&&model.fraction===null&&<small>Open-ended</small>}
  </div>
}
export function Tallies({count,theme}:{count:number,theme:string}){
  if(theme==='Off')return null
  const marks=theme==='Moon cycle'?['◔','◑','◕','●']:['●']
  return <div className="tallies" aria-label={count+' completed focus timers this session'}><span aria-hidden="true">{Array.from({length:Math.min(count,12)},(_,i)=>marks[(Math.max(0,count-12)+i)%marks.length]).join(' ')}</span> {count} completed</div>
}
