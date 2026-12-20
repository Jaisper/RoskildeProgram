import Ajv from 'ajv/dist/2020.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

export const source = 'https://www.roskilde-festival.dk/program'
export const json = path => JSON.parse(readFileSync(path,'utf8'))
const check = new Ajv().compile(json('schemas/lineup.schema.json'))

export function validate(data) {
  assert(check(data), JSON.stringify(check.errors))
  assert(data.year === 2027 && data.festival === 'roskilde' && data.source === source)
  function unique(rows,key='id') {
    const ids = new Set(rows.map(r => r[key]))
    assert(ids.size && ids.size === rows.length, 'Tomme eller duplikerede ID’er')
    return ids
  }
  const artists = unique(data.artists)
  const days = unique(data.days,'key')
  const stages = unique(data.stages)
  unique(data.performances)
  for (const p of data.performances) {
    assert(artists.has(p.artistId) && (!p.day || days.has(p.day)) && (!p.stageId || stages.has(p.stageId)),p.id)
    assert(p.url.startsWith(source+'/musik/'))
    assert(!p.end || p.start)
    assert(p.status === 'cancelled' || (p.status === 'scheduled') === Boolean(p.start))
  }
  assert.equal(new Set(data.performances.map(p=>p.artistId)).size,artists.size)
  return data
}
