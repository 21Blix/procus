import type {Adapter} from './types'

export const youtube:Adapter=u=>{
  if(!['youtu.be','www.youtube.com','youtube.com','m.youtube.com','music.youtube.com'].includes(u.hostname))return
  const base='https://www.youtube.com'
  if(u.pathname==='/playlist'){
    const list=u.searchParams.get('list')??''
    if(/^PL[\w-]{10,80}$/.test(list))return {provider:'YouTube',url:base+'/playlist?list='+list,embed:base+'/embed/videoseries?list='+list}
  }
  const video=u.hostname==='youtu.be'?u.pathname.slice(1):u.pathname==='/watch'?u.searchParams.get('v'):/^\/(?:embed|shorts|live)\/([\w-]+)$/.exec(u.pathname)?.[1]
  if(video&&/^[\w-]{11}$/.test(video))return {provider:'YouTube',url:base+'/watch?v='+video,embed:base+'/embed/'+video}
}
