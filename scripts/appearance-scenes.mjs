import {mkdirSync,writeFileSync} from 'node:fs'
const dir='public/assets/scenes'
mkdirSync(dir,{recursive:true})
const svg=(sky,ground,art)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x2=".28" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${ground}"/></linearGradient><linearGradient id="light" x2="1" y2=".5"><stop stop-color="#72e1ca" stop-opacity="0"/><stop offset=".55" stop-color="#80e2b8" stop-opacity=".72"/><stop offset="1" stop-color="#bba8dd" stop-opacity=".15"/></linearGradient></defs><rect width="1200" height="700" fill="url(#s)"/>${art}</svg>`
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const stars=repeat(99,i=>`<circle cx="${(i*137+51)%1200}" cy="${(i*i*13+19)%310}" r="${i%3*.35+.5}" fill="#f6ecce" opacity=".5"/>`)
const mountains='<path d="M0 452 142 352 256 421 434 273 561 387 635 364 766 421 910 308 1104 438 1200 390V700H0Z" fill="#304957"/><path d="M0 572 224 448 312 483 507 426 654 525 857 443 994 507 1200 433V700H0Z" fill="#182f3b"/>'
const pine=repeat(67,i=>{const x=i*19-20,base=548+Math.sin(i*.21)*40,h=54+(i*43%79);return `<path d="M${x} ${base}l17 -${h} 17 ${h}Z" fill="#193a39"/>`})
const towers=repeat(21,i=>{const x=i*62-15,y=322+(i*61%165);return `<g transform="translate(${x} ${y})"><path d="M0 0h53v380H0z" fill="${i%2?'#213448':'#182b40'}"/>${repeat(26,j=>j%5===i%5?'':`<rect x="${5+j%3*15}" y="${12+Math.floor(j/3)*17}" width="6" height="4" fill="${j%4?'#729090':'#e5b882'}"/>`)}</g>`})
const scenes={
 dusk:svg('#182d57','#c18879','<ellipse cx="1030" cy="550" rx="260" ry="88" fill="#f9cca7" opacity=".13"/>'),
 slate:svg('#203440','#203440',''),
 ribbon:svg('#171d37','#273947',repeat(26,i=>`<path d="M-90 ${125+i*10} C220 -60 418 610 764 ${330+i*8} S1090 90 1320 ${175+i*13}" fill="none" stroke="${i%4?'#71ada7':'#c39e8c'}" opacity=".54" stroke-width="2"/>`)),
 fern:svg('#23464a','#96a884',mountains+pine+'<path d="M0 527Q200 459 406 549T810 552T1200 493V700H0Z" fill="#173831"/><path d="M0 600Q291 510 537 640T1200 574V700H0Z" fill="#102824"/>'),
 city:svg('#22223b','#cc9780',stars+'<circle cx="925" cy="218" r="30" fill="#e5c6ab"/>'+towers+'<path d="M0 560Q400 482 1200 579V700H0Z" fill="#162533"/>'+repeat(18,i=>`<path d="M${i*70} 590h34" stroke="#a1a99c" opacity=".36"/>`)),
 loft:svg('#263747','#bc9382','<rect x="120" y="68" width="940" height="470" rx="4" fill="#182732"/><rect x="136" y="84" width="908" height="438" fill="url(#s)"/>'+stars+'<path d="M136 455 290 370 460 435 612 336 760 414 910 371 1044 428V522H136Z" fill="#475c63"/><path d="M430 80v446m316-446v446M132 274h917" stroke="#25333b" stroke-width="13"/><path d="M0 542h1200v158H0z" fill="#473b38"/><path d="M90 561h1020l90 67H0Z" fill="#70584b"/><path d="M138 586l108-12 77 21-119 10Z" fill="#d4baa1"/><path d="M931 536h44l-6 34h-30Z" fill="#b19278"/><path d="M951 537q-43-27-39-68 42 12 39 68m2-2q0-57 36-77 4 42-36 77" fill="#315246"/>'),
 aurora:svg('#111a37','#37465e',stars+repeat(14,i=>`<path d="M-90 ${120+i*6} Q245 ${-28+i*8} 512 ${195+i*4}T1290 ${94+i*7}" fill="none" stroke="url(#light)" stroke-width="9" opacity=".65"/>`)+mountains)
}
for(const [id,content] of Object.entries(scenes))writeFileSync(dir+'/'+id+'.svg',content)
