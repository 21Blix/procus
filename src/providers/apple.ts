import type {Adapter} from './types'

export const apple:Adapter=u=>{
  if(!['music.apple.com','embed.music.apple.com'].includes(u.hostname))return
  const m=/^\/([a-z]{2})\/(album|song|playlist)\/(?:[^/]+\/)?([0-9]+|pl\.[a-zA-Z0-9-]+)\/?$/.exec(u.pathname)
  if(!m||(m[2]==='playlist')!==m[3].startsWith('pl.'))return
  const song=u.searchParams.get('i')
  if(song&&!/^\d+$/.test(song))return
  const path=u.pathname+(song&&m[2]==='album'?'?i='+song:'')
  return {provider:'Apple Music',url:'https://music.apple.com'+path,embed:'https://embed.music.apple.com'+path}
}
