export type Task = {id:string,parent:string|null,order:number,title:string,emoji:string,color:string,minutes:number,done:boolean}
export type Completion = {id:string,taskId:string,title?:string,at:number,sessionId:string|null,active:boolean,changes:{at:number,active:boolean}[]}
export const siblings=(tasks:Task[],parent:string|null)=>tasks.filter(t=>t.parent===parent).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id))
export function estimate(task:Task,tasks:Task[]):number{
  if(task.done)return 0
  const children=tasks.filter(t=>t.parent===task.id)
  return children.length?children.reduce((n,t)=>n+estimate(t,tasks),0):task.minutes
}
export function completion(previous:Completion|undefined, taskId:string, done:boolean, at:number,sessionId:string|null):Completion{
  const fact=previous??{id:crypto.randomUUID(),taskId,at,sessionId,changes:[],active:false}
  return {...fact,active:done,changes:[...fact.changes,{at,active:done}]}
}
