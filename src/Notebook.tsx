import {useEffect,useRef,useState} from 'react'
import {Editor,Extension,type JSONContent} from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import UniqueID from '@tiptap/extension-unique-id'
import {TaskItem,TaskList} from '@tiptap/extension-list'
import {liveQuery} from 'dexie'
import {db} from './local'
import {textCounts,type Note} from './note-model'
const blank:JSONContent={type:'doc',content:[{type:'paragraph'}]}
const indentation=Extension.create({
  name:'indentation',addGlobalAttributes(){return [{types:['heading','paragraph'],attributes:{indent:{
    default:0,parseHTML:()=>0,renderHTML:attrs=>({style:'margin-inline-start:'+Number(attrs.indent)+'em'})
  }}}]}
})
export default function Notebook(){
  const mount=useRef<HTMLDivElement>(null),[editor,setEditor]=useState<Editor|null>(null)
  const [counts,count]=useState({words:0,characters:0}),[status,setStatus]=useState('Opening your notes…')
  const [,refresh]=useState(0),[copies,setCopies]=useState<Note[]>([])
  const backupNext=useRef(false)
  useEffect(()=>{
    let alive=true, instance:Editor|undefined,revision=0,queue=Promise.resolve(),sequence=0,pending=0
    let remote:{unsubscribe:()=>void}|undefined
    const warn=(e:BeforeUnloadEvent)=>{if(pending){e.preventDefault();e.returnValue=''}}
    addEventListener('beforeunload',warn)
    const variants=liveQuery(()=>db.notes.filter(n=>n.id!=='main').toArray()).subscribe({next:n=>setCopies(n),error:e=>setStatus(String(e))})
    function save(content:JSONContent,backup:boolean){
      const index=++sequence
      pending++;setStatus('Saving…')
      queue=queue.then(async()=>{
        await db.transaction('rw',db.notes,async()=>{
          const old=await db.notes.get('main')
          if(old&&(backup||old.revision!==revision))await db.notes.add({...old,id:(backup?'Before clear or restore':'Concurrent draft')+' · '+crypto.randomUUID()})
          const next=(old?.revision??0)+1
          await db.notes.put({id:'main',revision:next,updated:Date.now(),content})
          return next
        }).then(next=>{revision=next})
        if(alive&&index===sequence)setStatus('Saved on this device')
      }).catch(e=>{if(alive)setStatus('Save failed · '+String(e))}).finally(()=>{pending--})
    }
    db.notes.get('main').then(note=>{
      if(!alive)return
      revision=note?.revision??0
      instance=new Editor({
        element:mount.current!,content:note?.content??blank,
        extensions:[StarterKit.configure({heading:{levels:[1,2]},link:false,code:false,codeBlock:false,horizontalRule:false}),TaskList,TaskItem.configure({nested:true}),indentation,UniqueID.configure({types:['paragraph','heading','blockquote','listItem','taskItem']})],
        editorProps:{attributes:{role:'textbox','aria-label':'Notebook text','aria-multiline':'true'}},
        onTransaction:()=>{if(alive)refresh(n=>n+1)},
        onUpdate:({editor})=>{count(textCounts(editor.getText({blockSeparator:'\n'})));save(editor.getJSON(),backupNext.current);backupNext.current=false}
      })
      count(textCounts(instance.getText({blockSeparator:'\n'})));setEditor(instance);setStatus('Saved on this device')
      const active=document.activeElement
      if(matchMedia('(pointer: fine) and (min-width: 1024px)').matches&&active===mount.current?.closest('dialog')?.querySelector('header button')){
        instance.commands.focus('end')
      }
      if(db.uid)remote=liveQuery(()=>db.notes.get('main')).subscribe(note=>{
        if(!alive||pending||!instance||!note||note.revision===revision)return
        revision=note.revision
        instance.commands.setContent(note.content,{emitUpdate:false})
        count(textCounts(instance.getText({blockSeparator:'\n'})))
      })
    }).catch(e=>{if(alive)setStatus(String(e))})
    return()=>{alive=false;remote?.unsubscribe();instance?.destroy();variants.unsubscribe();removeEventListener('beforeunload',warn)}
  },[])
  function indent(delta:number){
    if(!editor)return
    const item=editor.isActive('taskItem')?'taskItem':'listItem'
    if(editor.isActive(item))return delta>0?editor.chain().focus().sinkListItem(item).run():editor.chain().focus().liftListItem(item).run()
    const type=editor.isActive('heading')?'heading':'paragraph'
    return editor.chain().focus().updateAttributes(type,{indent:Math.max(0,(editor.getAttributes(type).indent??0)+delta)}).run()
  }
  const actions: [string,boolean|undefined,()=>unknown][]=editor?[
    ['Bold',editor.isActive('bold'),()=>editor.chain().focus().toggleBold().run()],
    ['Italic',editor.isActive('italic'),()=>editor.chain().focus().toggleItalic().run()],
    ['Underline',editor.isActive('underline'),()=>editor.chain().focus().toggleUnderline().run()],
    ['Bullet list',editor.isActive('bulletList'),()=>editor.chain().focus().toggleBulletList().run()],
    ['Checklist',editor.isActive('taskList'),()=>editor.chain().focus().toggleTaskList().run()],
    ['Strike',editor.isActive('strike'),()=>editor.chain().focus().toggleStrike().run()],
    ...([1,2] as const).map(level=>['H'+level,editor.isActive('heading',{level}),()=>editor.chain().focus().toggleHeading({level}).run()] as [string,boolean,()=>unknown]),
    ['Quote',editor.isActive('blockquote'),()=>editor.chain().focus().toggleBlockquote().run()],
    ['Numbered list',editor.isActive('orderedList'),()=>editor.chain().focus().toggleOrderedList().run()],
    ['Indent',undefined,()=>indent(1)],['Outdent',undefined,()=>indent(-1)],
    ['Remove formatting',undefined,()=>editor.chain().focus().unsetAllMarks().clearNodes().resetAttributes('paragraph','indent').run()]
  ]:[]
  const controls=(items:typeof actions)=>items.map(([name,pressed,apply])=><button key={name} aria-pressed={pressed} onMouseDown={e=>e.preventDefault()} onClick={apply}>{name}</button>)
  return <div className="notebook-panel">
    <div className="note-surface">
      {editor&&<div className="note-toolbar">
        <div role="group" aria-label="Text formatting" className="formatting">{controls(actions.slice(0,5))}</div>
        <details><summary>More formatting</summary><div className="formatting">{controls(actions.slice(5))}</div></details>
      </div>}
      <div className={'note-body'+(editor?.isEmpty?' is-empty':'')} ref={mount}/>
      <div className="note-meta">
        <small>{counts.words} {counts.words===1?'word':'words'} · {counts.characters} {counts.characters===1?'character':'characters'}</small>
        <small role="status">{status}</small>
      </div>
    </div>
    {editor&&<details><summary>Manage note</summary>
      <p>Clearing the notebook saves a copy you can recover below.</p>
      <button disabled={editor.isEmpty} onClick={()=>{backupNext.current=true;editor.commands.clearContent()}}>Clear notebook</button>
    </details>}
    {copies.length>0&&<details><summary>Recover saved versions ({copies.length})</summary>{copies.map(n=><button className="history-row" key={n.id} onClick={()=>{if(editor){backupNext.current=true;editor.commands.setContent(n.content)}}}>Restore {n.id.split(' · ')[0].toLowerCase()} · {new Date(n.updated).toLocaleString()} <small>{JSON.stringify(n.content).match(/"text":"([^"]+)/)?.[1]?.slice(0,60)}</small></button>)}</details>}
  </div>
}
