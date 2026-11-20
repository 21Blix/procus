import type {Adapter} from './types'

export const amazon:Adapter=u=>{
  if(!/^music\.amazon\.(com|co\.uk|de|fr|in|co\.jp|ca|com\.au)$/.test(u.hostname))return
  if(!/^\/(?:albums|tracks|playlists)\/[A-Za-z0-9-]{10,64}\/?$/.test(u.pathname))return
  const track=u.searchParams.get('trackAsin')
  if(track&&!/^[A-Z0-9]{10}$/.test(track))return
  const asin=track??u.pathname.split('/')[2]
  const embed=u.hostname==='music.amazon.com'&&/^[A-Z0-9]{10}$/.test(asin)?u.origin+'/embed/'+asin+'/':null
  return {provider:'Amazon Music',url:u.origin+u.pathname+(track?'?trackAsin='+track:''),embed}
}
