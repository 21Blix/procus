const paths = {
  Home: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',
  Focus: 'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  Tasks: 'm3 6 2 2 4-4 M12 7h9 M3 13l2 2 4-4 M12 14h9 M12 20h9',
  Audio: 'M9 18V5l11-2v13 M9 18a3 2 0 1 1-6 0 3 2 0 0 1 6 0Z M20 16a3 2 0 1 1-6 0 3 2 0 0 1 6 0Z M9 9l11-2',
  Notes: 'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h8',
  Stats: 'M4 20h16 M6 16v-4 M12 16V8 M18 16V4',
  Account: 'M5 21v-2a7 7 0 0 1 14 0v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
} as const

export default function WorkspaceIcon({name}: {name: keyof typeof paths}) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
