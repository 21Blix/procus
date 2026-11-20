import type {Adapter} from './types'

export const spotify:Adapter=u=>{
  if(u.hostname!=='open.spotify.com')return
  const m=/^\/(?:intl-[a-z]{2}\/)?(?:embed\/)?(track|album|playlist)\/([a-zA-Z0-9]{22})\/?$/.exec(u.pathname)
  if(m)return {provider:'Spotify',url:u.origin+'/'+m[1]+'/'+m[2],embed:u.origin+'/embed/'+m[1]+'/'+m[2]}
}
