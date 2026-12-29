// Zig 0.13.0 and WABT 1.0.39 on PATH. Pass the original 0.7.0 raster and a separate output
// file. The older C source has no trail() export. Inject its current
// wind and rider lighting into the shipped renderer. Regenerate with
// node scripts/soften-rider.mjs engine/raster-0.7.0.wasm dist/raster.wasm
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const [, , input, output] = process.argv
const source = readFileSync(input)
assert.equal(createHash('sha256').update(source).digest('hex'),
  '900466ca316cce2c69bab1bf9bd18f00d589976b49ffbdc815be810a5e0c2905',
  'Expected the original Ridgeline MX 0.7.0 software renderer')
const wat = execFileSync('wasm2wat',['-'],{input:source, encoding:'utf8',maxBuffer:4e6})
const assemble = input => execFileSync('wat2wasm',['-','-o','-'],{input})
assert.ok(execFileSync('wasm2wat',['-'],{input:assemble(wat),encoding:'utf8',maxBuffer:4e6})===wat,'WABT round-trip mismatch')

// Compile the three light-space routines independently. Place their BSS
// beyond the pinned renderer, and move its exported allocation boundary.
// No imports, stack, relocations or function numbers may cross this join.
const zig=process.env.ZIG||'zig'
const dir=mkdtempSync(join(tmpdir(),'ride-depth-'))
let pass,wind
try{
  const object=join(dir,'light.o'),module=join(dir,'light.wasm')
  const flags=['cc','-x','c','-O3','-ffast-math','-msimd128','-mnontrapping-fptoint','-mbulk-memory',
    '-msign-ext','-fno-stack-protector','-fno-builtin','-nostdlib','-target','wasm32-freestanding']
  execFileSync(zig,[...flags,'-DRIDE_MODULE','-c','engine/ride-shadow.h','-o',object])
  execFileSync(zig,['wasm-ld','--no-entry','-z','stack-size=0','--global-base=2960864','--export=rideBegin',
    '--export=rideCast','--export=rideReceive','--export=__heap_base','--strip-all',object,'-o',module])
  pass=execFileSync('wasm2wat',[module],{encoding:'utf8'})
  execFileSync(zig,[...flags,'-c','engine/raster.c','-o',object])
  execFileSync(zig,['wasm-ld','--no-entry','-z','stack-size=0','--export=windPosition','--strip-all',object,'-o',module])
  wind=execFileSync('wasm2wat',[module],{encoding:'utf8'})
}finally{rmSync(dir,{recursive:true})}
const functions=pass.slice(pass.indexOf('  (func (;0;)'),pass.indexOf('  (memory (;0;)'))
assert.doesNotMatch(pass,/\(import |\(data |global\.|\bcall\b/)
const names=['rideBegin','rideCast','rideReceive']
for(const [i,name] of names.entries())assert.ok(pass.includes('(export "'+name+'" (func '+i+'))'))
assert.equal(functions.match(/^  \(func /gm).length,3)
assert.ok(wind.includes('(export "windPosition" (func 0))'))
assert.doesNotMatch(wind,/\(import |\(data |global\.|\bcall\b|\.(load|store)|\(func \(;1;/)
const windCode=wind.slice(wind.indexOf('  (func (;0;)'),wind.indexOf('  (memory (;0;)'))
  .replace('(func (;0;) (type 0)','(func $windPosition')
const code=functions.replace(/\(func \(;(\d+);\) \(type \d+\)/g,(_,i)=>'(func $'+names[i])+windCode
const heap=pass.match(/\(global \(;1;\) i32 \(i32.const (\d+)\)/)[1]
let body=wat.replace('  (memory (;0;) 46)',code+'  (memory (;0;) '+Math.ceil(heap/65536)+')')
  .replace('(global (;1;) i32 (i32.const 2960864))','(global (;1;) i32 (i32.const '+heap+'))')

// Replace only the named blocks in this exact 0.7.0 disassembly. Keep its
// lighting, trail, occlusion, atmosphere, clipping and antialiasing intact.
function splice(fn,start,end,replacement){
  const f=body.indexOf('  (func (;'+fn+';)')
  const limit=body.indexOf('  (func (;'+(fn+1)+';)')
  const a=body.indexOf(start,f),b=body.indexOf(end,a+start.length)
  assert.ok(f>=0&&a>=f&&b>a&&b<limit,'missing block in raster function '+fn)
  body=body.slice(0,a)+replacement+'\n'+body.slice(b)
}
splice(1,'    block  ;; label = @1','    i32.const 0\n    i32.const 0\n    i32.store offset=1116',
  '    (call $rideBegin (call 3))')
// drawBatch receives original vertices, indices and a full instance matrix.
// Cast before any eye clipping, even if the helmet hides the rider pixels.
splice(12,'      local.set 9\n      f32.const 0x1p+0','      local.set 10',[
  '      local.set 9',
  '      (if (i32.and (i32.ne (local.get 5) (i32.const 0))',
  '             (i32.eq (i32.load offset=12 (local.get 9)) (i32.const 10)))',
  '        (then (if (f32.gt (f32.load (i32.const 8028)) (f32.const 0))',
  '          (then (call $rideCast (local.get 0) (local.get 1) (local.get 2) (local.get 3) (local.get 5))',
  '                (br_if 2 (f32.eq (f32.load (i32.const 8028)) (f32.const 2)))))))',
  '      f32.const 1'
].join('\n'))
splice(12,'              block  ;; label = @6\n                local.get 22\n                i32.eqz',
  '              local.get 27\n              local.get 99','')
splice(12,'        block  ;; label = @3\n          local.get 9\n          i32.load offset=12\n          local.tee 105',
  '        block  ;; label = @3\n          local.get 1\n          i32.load offset=40',
  '        (local.set 105 (i32.load offset=12 (local.get 9)))')

// Keep the original material and bend tests. Retain the uniform strength
// and time per batch, replacing only the old gust and UV-driven flag wave.
body=body.replace(/(  \(func \(;12;\)[^\n]*\n    \(local [^\n]*\))/, '$1\n    (local $wind v128)')
splice(12,'        f32.const 0x1.24dd3p-3 (;=0.143;)', '        local.set 21',
  '        (f32.add (f32.load (i32.const 5668)) (f32.const 0.36))')
splice(12,'        f32.const 0x1.b80816p-1 (;=0.859437;)', '        i32.const 0\n        f32.load offset=8064',
  '        local.set 29')
splice(12,'            local.get 12\n            f32.const 0x1.a7ef9ep-3 (;=0.207;)',
  '          end\n          local.get 43\n          local.get 10',[
  '            (local.set $wind (call $windPosition (local.get 11) (local.get 10) (local.get 12)',
  '              (local.get 80) (local.get 16) (local.get 29) (local.get 21)))',
  '            (local.set 11 (f32x4.extract_lane 0 (local.get $wind)))',
  '            (local.set 10 (f32x4.extract_lane 1 (local.get $wind)))',
  '            (local.set 12 (f32x4.extract_lane 2 (local.get $wind)))'
].join('\n'))

// In both shaders read the surface point at its actual eye depth. The
// runtime's steel posts, kerbs, fasteners and cables all use type 0.
function receive(ray,z){
  const xyz=ray.map((v,i)=>'(f32.add (f32.load (i32.const '+(5636+i*4)+')) (f32.mul (local.get '+z+') '+v+'))')
  return '(call $rideReceive '+xyz.join(' ')+')'
}
const bridge=receive([19,21,22].map(i=>'(local.get '+i+')'),9)
splice(16,'                      local.get 5\n                      i32.const 14\n                      i32.ne',
  '                      local.get 4\n                      local.get 13\n                      local.get 19\n                      f32.mul\n                      local.get 11',[
  '  (br_if 2 (i32.and (i32.ne (local.get 5) (i32.const 0)) (i32.ne (local.get 5) (i32.const 14))))',
  '  (br_if 2 (f32.le (f32.load (i32.const 8028)) (f32.const 0)))',
  '  (local.set 11 '+bridge+')',
  '  (local.set 19 (f32.const 1))'
].join('\n'))
const dirt=receive([0,4,8].map(i=>'(f32.load offset='+i+' (local.get 10))'),11)
splice(24,'      local.get 11\n      f32.const 0x1.3p+4 (;=19;)',
  '      f32.const 0x1p+0 (;=1;)\n      local.get 38\n      f32.sub\n      local.get 5',[
  '      (br_if 0 (f32.le (local.get 5) (f32.const 0.01)))',
  '      (local.set 38 (f32.mul (f32.const 0.96) '+dirt+'))'
].join('\n'))
const bytes=assemble(body)
const abi=raw=>WebAssembly.Module.exports(new WebAssembly.Module(raw))
assert.deepEqual(abi(bytes),abi(source))
const {instance}=await WebAssembly.instantiate(bytes)
assert.equal(instance.exports.__heap_base.value,Number(heap))
assert.equal(instance.exports.environment(),5568)
writeFileSync(output,bytes)
console.log('Verified rider depth pass, wind, exports and WABT round-trip.',bytes.length,'bytes')
