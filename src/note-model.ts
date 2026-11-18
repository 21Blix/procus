import type {JSONContent} from '@tiptap/core'
export type Note={id:string,revision:number,content:JSONContent,updated:number}
export function textCounts(text:string,locale?:string){
  const normalized=text.normalize('NFC')
  return {
    words:Array.from(new Intl.Segmenter(locale,{granularity:'word'}).segment(normalized)).filter(s=>s.isWordLike).length,
    characters:Array.from(new Intl.Segmenter(locale,{granularity:'grapheme'}).segment(normalized)).length
  }
}
