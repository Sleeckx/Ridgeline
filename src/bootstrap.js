// The installable app caches one immutable module. Its worker uses the same
// scene code and resources without loading the input, audio or DOM code.
if(typeof document==='undefined')import('./render-worker.js')
else import('./game.js')
