import {setupTracks} from './track-menu.js'

const script=document.querySelector('script[data-game]')
const page=new URL(location.href),tracks=__TRACK_MENU__
const track=tracks.find(t=>t.id===page.searchParams.get('track'))||tracks[0]
setupTracks(tracks,track)

const preparing=document.getElementById('preparing')
const button=document.getElementById('start')
const label=button.lastChild.textContent
let repairing=false,loaded=false
async function retry(){
  if(repairing)return
  if(navigator.onLine===false){preparing.textContent='Reconnect to retry the download';return}
  repairing=true
  preparing.textContent='Retrying download…'
  // Reload the exact import URLs. A new document is needed to discard the
  // failed module map. A stale shell may also reference files now gone.
  await Promise.allSettled(script.dataset.repair.split(' ').map(async path=>{
    const response=await fetch(new URL(path,document.baseURI),{cache:'reload',signal:AbortSignal.timeout(12000)})
    await response.arrayBuffer()
  }))
  if(loaded)return
  page.searchParams.set('update','retry-'+Date.now())
  location.replace(page)
}
// A stalled module request may never reject. Offer a manual retry while
// still allowing a slow download to complete without losing progress.
const slow=setTimeout(()=>{
  preparing.lastChild.textContent='Still downloading '+track.name
  button.lastChild.textContent='Retry download'
  button.onclick=retry
},18000)
import(new URL(script.dataset.game,document.baseURI).href).then(()=>{
  clearTimeout(slow)
  loaded=true
  button.lastChild.textContent=label
  if(!preparing.hidden)preparing.lastChild.textContent='Preparing '+track.name
},error=>{
  clearTimeout(slow)
  console.error(track.name+' startup',error)
  const network=error.name==='NetworkError'||error.name==='TypeError'&&
    /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module/i.test(error.message)
  preparing.textContent=network?'Game download interrupted':'Game could not start'
  button.textContent=network?'Retry download':'Reload game'
  button.onclick=document.getElementById('tourBtn').onclick=document.getElementById('settings').onclick=retry
  if(network&&!page.searchParams.get('update')?.startsWith('retry-'))retry()
})
