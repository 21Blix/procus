import {useEffect,useState} from 'react'
import {db} from './local'
import {readLook,type LocalScene} from './appearance-store'
import {catalog,type Scene} from './appearance'

export async function importScene(file:File){
  if(file.size>5_000_000)throw Error('Choose a file of 5 MB or less.')
  if(/\.hei[cf]$/i.test(file.name)||/hei[cf]/.test(file.type))throw Error('HEIC conversion: open the image in Photos or Preview, export it as JPEG or PNG, then choose that file. Conversion stays on your device.')
  const video=['video/mp4','video/webm'].includes(file.type)
  if(!video&&!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose JPEG, PNG, WebP, MP4 or WebM.')
  const header=new Uint8Array(await file.slice(0,12).arrayBuffer())
  const ascii=String.fromCharCode(...header)
  const supported:Record<string,boolean>={
    'image/jpeg':header[0]===255&&header[1]===216&&header[2]===255,
    'image/png':ascii.startsWith('\x89PNG\r\n\x1a\n'),
    'image/webp':ascii.startsWith('RIFF')&&ascii.endsWith('WEBP'),
    'video/webm':ascii.startsWith('\x1aE\xdf\xa3'),'video/mp4':ascii.slice(4,8)==='ftyp'
  }
  if(!supported[file.type])throw Error('The file contents do not match the selected media format.')
  const url=URL.createObjectURL(file)
  const element=video?document.createElement('video'):new Image()
  try{
    if(element instanceof HTMLVideoElement){element.muted=true;element.preload='auto'}
    await new Promise<void>((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Media decoding timed out. Try a smaller file.')),12000)
      const finish=(ok:boolean)=>{clearTimeout(timer);ok?resolve():reject(Error('This browser cannot decode the file. Try JPEG or a supported video codec.'))}
      if(element instanceof HTMLVideoElement)element.onloadeddata=()=>finish(true)
      else element.onload=()=>finish(true)
      element.onerror=()=>finish(false);element.src=url
    })
    const [width,height]=element instanceof HTMLVideoElement?[element.videoWidth,element.videoHeight]:[element.naturalWidth,element.naturalHeight]
    if(width<800)throw Error('Choose media at least 800 pixels wide.')
    const canvas=document.createElement('canvas')
    const scale=Math.min(1,1200/width,1200/height)
    canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale))
    canvas.getContext('2d')!.drawImage(element,0,0,canvas.width,canvas.height)
    const poster=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not save a still poster.')),'image/webp',.82))
    const scene:LocalScene={id:crypto.randomUUID(),name:file.name,category:'Uploads',kind:video?'video':'image',poster,width,height}
    await db.transaction('rw',[db.scenes,db.media,db.look],async()=>{
      const p=await readLook();await db.scenes.add(scene);await db.media.add({id:scene.id,file})
      await db.look.put({id:'guest',value:{...p,favorites:[...p.favorites,scene.id]}})
    })
    return scene.id
  }finally{element.removeAttribute('src');if(element instanceof HTMLVideoElement)element.load();URL.revokeObjectURL(url)}
}
export async function exportScene(scene:LocalScene){
  const item=await db.media.get(scene.id)
  if(!item)throw Error('Original file missing. Choose the source file again.')
  const url=URL.createObjectURL(item.file),a=document.createElement('a')
  a.href=url;a.download=scene.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
export function useSceneLibrary(uploads:LocalScene[]){
  const [urls,setUrls]=useState<Scene[]>([])
  useEffect(()=>{
    const entries=uploads.map(s=>({id:s.id,name:s.name,category:s.category,url:URL.createObjectURL(s.poster)}))
    setUrls(entries)
    return()=>entries.forEach(s=>URL.revokeObjectURL(s.url))
  },[uploads])
  return [...catalog,...urls]
}
export function Backdrop({scene,upload,motion,opacity}:{scene:Scene,upload?:LocalScene,motion:boolean,opacity:number}){
  const [source,setSource]=useState(''),[failed,setFailed]=useState(false)
  useEffect(()=>{
    let alive=true,url=''
    setSource('');setFailed(false)
    if(upload&&(upload.kind==='image'||motion))db.media.get(upload.id).then(item=>{
      if(!alive)return
      if(item){url=URL.createObjectURL(item.file);setSource(url)}else setFailed(true)
    }).catch(()=>{if(alive)setFailed(true)})
    return()=>{alive=false;if(url)URL.revokeObjectURL(url)}
  },[upload?.id,motion])
  const video=upload?.kind==='video'&&motion&&source&&!failed
  return <><div className="scene-layer" aria-hidden="true" style={{opacity}}>
    <img className={scene.id==='aurora'&&motion?'aurora-motion':''} src={upload?.kind==='image'&&source&&!failed?source:scene.url} onError={e=>{setFailed(true);if(!e.currentTarget.src.endsWith('/stillwater.svg'))e.currentTarget.src='/stillwater.svg'}} alt=""/>
    {video&&<video key={source} autoPlay loop muted playsInline poster={scene.url} src={source} onError={()=>setFailed(true)}/>}
  </div>{failed&&<small role="status">Scene unavailable · showing a still. Choose a replacement in Scenes.</small>}</>
}
