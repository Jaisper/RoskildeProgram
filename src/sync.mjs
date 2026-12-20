import assert from 'node:assert/strict'
import {writeFileSync,renameSync} from 'node:fs'
import {collect} from './source.mjs'
import {json,validate,source} from './validate.mjs'

const file = 'data/2027/lineup.json'
const byId = (a,b)=>a.id.localeCompare(b.id,'en')
const labels = ['Lørdag','Søndag','Mandag','Tirsdag','Onsdag','Torsdag','Fredag','Lørdag']

function slotFields(data,show) {
  const fields = {}
  if (show.date) {
    let day = data.days.find(d=>d.date===show.date)
    if (!day) {
      const index = (Date.parse(show.date)-Date.parse('2027-06-26'))/86400000
      day = {key:'d'+show.date.slice(-2),label:labels[index],date:show.date}
      data.days.push(day)
      data.days.sort((a,b)=>a.date.localeCompare(b.date))
    }
    fields.day = day.key
  }
  if (show.stage) {
    const id = show.stage.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
    const stage = data.stages.find(s=>s.id===id)
    if (!stage) data.stages.push({id,name:show.stage,order:data.stages.length+1})
    else assert.equal(stage.name.toLowerCase(),show.stage.toLowerCase())
    fields.stageId = id
  }
  if (show.start) fields.start = show.start
  if (show.end) fields.end = show.end
  return fields
}

export function merge(previous,entries,overrides={},today=new Date().toISOString().slice(0,10)) {
  const data = structuredClone(validate(previous))
  const artists = new Map(data.artists.map(a=>[a.id,a]))
  const performances = new Map(data.performances.map(p=>[p.id,p]))
  const seen = new Set(entries.map(e=>e.artist.id))
  assert(seen.size===entries.length && seen.size>0)
  const missing = data.artists.filter(a=>!seen.has(a.id))
  assert(missing.length<=artists.size*.2,'For mange manglende profiler')
  if (missing.length) console.warn('Beholdt uden observation',missing.map(a=>a.id))
  const applied = {}
  for (const {artist,url,shows} of entries) {
    const artistId = artist.id
    const base = 'roskilde-2027-'+artistId
    const old = data.performances.filter(p=>p.artistId===artistId)
    const previousArtist = artists.get(artistId)
    if (previousArtist?.descriptionSource==='Roskilde Festival') {
      assert(artist.description && artist.country,'Ufuldstændig profil '+artistId)
    }
    artists.set(artistId,artist)
    const slots = (shows.length?shows:[{}]).map(s=>({fields:slotFields(data,s),cancelled:s.cancelled}))
    slots.sort((a,b)=>JSON.stringify(a.fields).localeCompare(JSON.stringify(b.fields)))
    assert.equal(new Set(slots.map(s=>JSON.stringify(s.fields))).size,slots.length,'Dubleret koncert')
    // Match unambiguous unchanged dates first, then a single remaining move.
    for (const key of ['start','day','stageId']) {
      for (const slot of slots.filter(s=>!s.old && s.fields[key])) {
        const match = p=>p[key]===slot.fields[key]
        const candidates = old.filter(match)
        if (candidates.length===1 && slots.filter(s=>!s.old && match(s.fields)).length===1) {
          slot.old = candidates[0]
          old.splice(old.indexOf(slot.old),1)
        }
      }
    }
    const unmatched = slots.filter(s=>!s.old)
    if (old.length && unmatched.length) {
      assert(old.length===1 && (unmatched.length===1 || !old[0].day && !old[0].start),'Tvetydige koncerter '+artistId)
      unmatched[0].old = old[0]
    }

    for (const {old:p,fields,cancelled} of slots) {
      let id = p?.id ?? base
      if (!p) {
        assert(!performances.has(base) || performances.get(base).artistId===artistId)
        for(let i=2;performances.has(id);i++) id = base+'-'+i
      }
      const manual = overrides[id] ?? (id===base ? overrides[artistId] : undefined) ?? {}
      const next = {id,artistId,status:'announced',firstSeen:p?.firstSeen??today,url}
      for (const key of ['day','stageId','start','end']) {
        const value = fields[key] ?? p?.[key] ?? manual[key]
        if (value) next[key] = value
        if (!fields[key] && value) (applied[id]??={})[key] = value===manual[key]?'manual':'retained'
      }
      if (p?.start && fields.start && fields.start!==p.start && !fields.end) {
        delete next.end
        if (applied[id]) delete applied[id].end
      }
      if (next.start) next.status='scheduled'
      if (cancelled || p?.status==='cancelled' || manual.status==='cancelled') next.status='cancelled'
      if (manual.status) {
        assert(manual.status==='cancelled' && manual.evidence?.startsWith(source.split('/program')[0]+'/'))
        ;(applied[id]??={}).status = manual.evidence
      }
      performances.set(id,next)
    }
  }
  for(const [key,override] of Object.entries(overrides)) {
    assert(artists.has(key)||performances.has(key),key)
    assert(Object.keys(override).every(k=>['day','stageId','start','end','status','evidence'].includes(k)))
  }
  data.artists = [...artists.values()].sort(byId)
  data.performances = [...performances.values()].sort(byId)
  return {data:validate(data),applied}
}

export async function sync(path=file,fetchEntries=collect,overrides=json('overrides/2027.json')) {
  const previous = json(path)
  const entries = await fetchEntries()
  const dates = entries.flatMap(e=>e.shows).filter(s=>s.date).length
  if (path===file) assert(dates>=20,'Tab af officielle koncertdatoer')
  if (path===file) assert(entries.length >= 40,'Utilstrækkelig RF27-dækning')
  const {data,applied} = merge(previous,entries,overrides)
  assert.deepEqual(merge(data,entries,overrides).data,data)
  console.log('Undtagelser fra officielle felter',JSON.stringify(applied))
  console.log('Profiler',entries.length,'Koncerter',data.performances.length)
  writeFileSync(path+'.tmp',JSON.stringify(data,null,2)+'\n')
  renameSync(path+'.tmp',path)
}

if (import.meta.main) await sync()
