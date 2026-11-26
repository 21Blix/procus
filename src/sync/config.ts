const loopback=['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname)
const config={
  apiKey:import.meta.env.VITE_FIREBASE_API_KEY,
  projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,
  authDomain:import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  appId:import.meta.env.VITE_FIREBASE_APP_ID
}
const requested=import.meta.env.VITE_ACCOUNT_MODE
export const emulator=loopback&&requested!=='guest'
export const live=!loopback&&requested==='live'&&Object.values(config).every(Boolean)
export const accountsEnabled=emulator||live
export const firebaseOptions=emulator?{projectId:'demo-procus',apiKey:'demo-procus-local-only',authDomain:'127.0.0.1:9099'}:config
export const authMarker=emulator?'procus.emulator-auth':'procus.auth.'+config.projectId
export const removalMarker=emulator?'procus.erase-local':'procus.erase-local.'+config.projectId
export const workspaceName=(uid:string)=>'procus.'+firebaseOptions.projectId+'.uid.'+encodeURIComponent(uid)
