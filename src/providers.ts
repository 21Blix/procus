import {spotify} from './providers/spotify'
import {apple} from './providers/apple'
import {soundcloud} from './providers/soundcloud'
import {youtube} from './providers/youtube'
import {amazon} from './providers/amazon'
export type {ProviderLink} from './providers/types'
export function providerLink(input:string){
  if(input.length>2048)return
  try{
    const u=new URL(input)
    if(u.protocol!=='https:'||u.username||u.password||u.port)return
    for(const adapter of [spotify,apple,soundcloud,youtube,amazon]){
      const result=adapter(u)
      if(result)return result
    }
  }catch{/* Incomplete or unsupported public URL. */}
}
