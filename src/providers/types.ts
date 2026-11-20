export type ProviderLink={provider:string,url:string,embed:string|null}
export type Adapter=(u:URL)=>ProviderLink|undefined
