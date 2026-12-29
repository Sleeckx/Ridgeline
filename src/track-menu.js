// Both the small launch bundle and the game can initialize the menu.
export function setupTracks(tracks,track){
  const $=s=>document.querySelector(s)
  const rail=$('#trackPicker')
  const trackNumber=String(tracks.indexOf(track)+1).padStart(2,'0')
  if(rail.dataset.track===track.id)return trackNumber
  const name=track.name
  document.title=name+' · Ridgeline MX PC'
  $('#home').setAttribute('aria-label',name)
  $('#track h1').textContent=name
  $('#track strong').textContent='Track '+trackNumber
  $('#track .overline span').textContent=track.region+'  /  Time trial'
  $('#track .spec span:last-child').lastChild.textContent=track.descent+' m drop'
  $('#track .spec span:first-child').lastChild.textContent=((track.survey?.length||2400)/1000).toFixed(1)+' km'
  $('#load strong').textContent=$('#preparing').lastChild.textContent='Preparing '+name
  $('#tour').setAttribute('aria-label',name+' track tour')
  $('#tour .brand').textContent=name.toUpperCase()
  $('#personal + span').textContent=name
  $('#world').setAttribute('aria-label','View from the grid at '+name)
  rail.replaceChildren()
  for(const [i,t] of tracks.entries()){
    const link=document.createElement('a'),index=document.createElement('span'),title=document.createElement('b')
    const url=new URL(location.href)
    url.searchParams.delete('update')
    url.searchParams.set('track',t.id)
    link.href=url.href
    link.style.backgroundImage='url("./assets/course-'+t.id+'.webp")'
    if(t===track){
      link.setAttribute('aria-current','page')
      link.onclick=e=>{e.preventDefault();$('#start').focus()}
    }
    index.textContent=String(i+1).padStart(2,'0')
    title.textContent=t.name
    link.append(index,title)
    rail.append(link)
  }
  rail.dataset.track=track.id
  return trackNumber
}

// While a recovered build is being installed, an older worker would
// otherwise serve the previous game's HTML on the next track change.
export function syncTrackLinks(rail,bypass){
  const mode=bypass?'online':'normal'
  if(rail.dataset.mode===mode)return
  rail.dataset.mode=mode
  for(const link of rail.children){
    const url=new URL(link.href)
    if(bypass)url.searchParams.set('update',Date.now())
    else url.searchParams.delete('update')
    link.href=url.href
  }
}
