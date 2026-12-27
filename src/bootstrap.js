// Keep startup independent of the renderer. If a browser loses a cached
// module halfway through an update, leave a working recovery action.
const script=document.querySelector('script[data-game]')
const recovering=()=>{
  const url=new URL(location.href)
  url.searchParams.set('update',Date.now())
  location.replace(url)
}
import(new URL(script.dataset.game,document.baseURI).href).catch(error=>{
  console.error('Eagle Pass startup',error)
  const preparing=document.getElementById('preparing')
  preparing.textContent='Game download interrupted'
  const button=document.getElementById('start')
  button.textContent='Retry download'
  button.onclick=recovering
  document.getElementById('tourBtn').onclick=recovering
  document.getElementById('settings').onclick=recovering
})
