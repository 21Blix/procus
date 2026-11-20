import type {Adapter} from './types'

export const soundcloud:Adapter=u=>{
  if(u.hostname!=='soundcloud.com'||u.searchParams.has('secret_token'))return
  if(!/^\/[\w-]+\/(?:sets\/)?[\w-]+\/?$/.test(u.pathname)||/^\/(?:discover|search|you|stream|settings|stations)\//.test(u.pathname))return
  const url=u.origin+u.pathname
  return {provider:'SoundCloud',url,embed:'https://w.soundcloud.com/player/?url='+encodeURIComponent(url)}
}
