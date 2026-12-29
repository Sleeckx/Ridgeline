import test from 'node:test'
import assert from 'node:assert/strict'
import {line} from '../src/course.js'
import {bankXZ, riverTerrain} from '../src/wildwater.js'
import {q as runtimeLine, w as runtimeBankXZ, R as runtimeTerrain} from '../src/runtime/landscape.js'

// The scene loads a bundled terrain sampler. Check it alongside the source
// used to generate the water and terrain assets.
for (const [name, station, bank, terrain] of [
  ['source', line, bankXZ, riverTerrain],
  ['runtime', runtimeLine, runtimeBankXZ, runtimeTerrain]
]) {
  function height(s, distance, floor = -900) {
    const r = station(s)
    return terrain(r, -distance, ...bank(r, -distance), floor)
  }

  test(name + ' retains all three Eagle Gorge spire summits', () => {
    for (const [s, distance, crest] of [[582, 53, -65.826], [614, 60, -48.425], [629, 47, -73.638]]) {
      assert.ok(Math.abs(height(s, distance) - crest) < .001)
    }
  })

  test(name + ' blends the spire bases into the bank between 78 and 98 metres', () => {
    // Measure how much of a change in the valley floor passes through the
    // footing. Just past station 655 the same bank has no footing at all.
    for (const [d, weight] of [[78, 0], [83, .15625], [88, .5], [93, .84375], [98, 1]]) {
      const change = s => height(s, d, -900) - height(s, d, -1000)
      const influence = change(655 - 1e-8) / change(655)
      assert.ok(Math.abs(influence - weight) < 1e-6)
    }
  })

  test(name + ' leaves the outer valley slope intact through the entire gorge', () => {
    for (let s = 538; s <= 655; s++) {
      for (const distance of [215, 217, 310, 356, 434, 568]) {
        const floor = -3 * distance - .1 * s
        assert.equal(height(s, distance, floor), floor)
      }
    }
  })
}
