import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {program,profile,collect} from '../src/source.mjs'
import {merge,sync} from '../src/sync.mjs'
import {json,validate,source} from '../src/validate.mjs'

const data = json('data/2027/lineup.json')
const row = {headline:'Å & Ø!',url:'/program/musik/aa-oe',newInLineup:true}
function page(name,data,da='/program') {
  const pageProps = {languageVersions:{da},modules:[{name,data}]}
  return '<a>Ny! Å &amp; Ø!</a><p>Arena kl. 20 i 2025</p><script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{pageProps}})+'</script>'
}
const list = items=>program(page('LineupOverview',{items}))
const [entry] = list([row])
const read = shows=>profile(page('ArticleHero',{headline:row.headline,appearences:shows},row.url),entry)
const base = {...data,artists:[entry.artist],performances:[{id:'roskilde-2027-aa-oe',artistId:'aa-oe',url:entry.url,firstSeen:'2026-12-19',status:'announced'}]}
const run = (shows,prev=base,o={})=>merge(prev,[{...entry,shows}],o).data
const a = {date:'2027-06-30',stage:'Arena',start:'22:00',end:'23:00'}
const b = {date:'2027-07-01',stage:'Apollo',start:'18:00'}

test('current contract and integrity',()=>validate(data))
test('schema and references',()=>{
  for(const change of [{start:'25:00'},{foo:true},{artistId:'absent'},{stageId:'absent'},{day:'absent'}])
    assert.throws(()=>validate({...base,performances:[{...base.performances[0],...change}]}))
})
test('official slug and special characters',()=>{
  assert.equal(entry.artist.name,row.headline)
  assert.equal(list([{...row,headline:'Other'}])[0].artist.id,'aa-oe')
  assert.throws(()=>list([row,row]))
  assert.throws(()=>program('<html>blocked</html>'))
})
test('ignore historical text and sentinel',()=>{
  const [slot]=read([{startDate:'2027-06-30T00:00:00',startTime:'0001-01-01T00:00:00',timeOfDay:'00.00'}])
  assert(!slot.start && !slot.stage)
  assert.throws(()=>read([{startDate:'2025-06-30'}]))
})
test('move and idempotence',()=>{
  const first=run([a]),second=run([b],first)
  assert.equal(second.performances[0].day,'tor')
  assert.equal(second.performances[0].stageId,'apollo')
  assert.deepEqual(run([b],second),second)
  assert.equal(first.performances[0].id,second.performances[0].id)
})
test('multiple shows survive reordering',()=>{
  const two=run([a,b])
  assert.equal(two.performances.length,2)
  assert.deepEqual(run([b,a],two),two)
  assert.throws(()=>run([a,a]))
})
test('new artist and missing observation',()=>{
  const entries=data.artists.map(artist=>({artist,url:data.performances.find(p=>p.artistId===artist.id).url,shows:[]}))
  const next=merge(data,[...entries.slice(1),{...entry,shows:[]}]).data
  assert.equal(next.artists.length,data.artists.length+1)
  assert.deepEqual(next.performances.filter(p=>p.artistId===entries[0].artist.id),data.performances.filter(p=>p.artistId===entries[0].artist.id))
  assert.throws(()=>merge(data,[{...entry,shows:[]}]))
})
test('explicit cancellation',()=>{
  assert.equal(run(read([{labels:['Aflyst']}])).performances[0].status,'cancelled')
  assert.equal(run([],run([a])).performances[0].status,'scheduled')
})
test('manual fallback and official priority',()=>{
  const o={'aa-oe':{day:'fre'}}
  assert.equal(run([],base,o).performances[0].day,'fre')
  assert.equal(run([a],base,o).performances[0].day,'ons')
})
test('source and validation failures leave bytes intact',async t=>{
  const dir=mkdtempSync(tmpdir()+'/rf-'),path=dir+'/data'
  t.after(()=>rmSync(dir,{recursive:true}))
  writeFileSync(path,JSON.stringify(base))
  for(const get of [()=>{throw Error('403')},()=>[],()=>[{...entry,shows:[{start:'99:00'}]}]]) {
    await assert.rejects(sync(path,get,{}))
    assert.equal(readFileSync(path,'utf8'),JSON.stringify(base))
  }
  await assert.rejects(collect(()=> 'User-agent: *\nDisallow: /program'))
})

test('clock fields and overnight show',()=>{
  const [slot]=read([{startDate:'2027-07-01T00:00:00',startTime:'2027-07-01T23:30:00',endTime:'2027-07-02T00:30:00'}])
  assert.equal(slot.start,'23:30')
  assert.equal(slot.end,'00:30')
})
test('identity aliases survive a new headline',()=>{
  assert.equal(list([{...row,url:'/program/musik/patti-smith-quartet'}])[0].artist.id,'patti-smith')
})
test('manual cancellation needs an official link',()=>{
  assert.throws(()=>run([],base,{'aa-oe':{status:'cancelled'}}))
  const result=run([],base,{'aa-oe':{status:'cancelled',evidence:entry.url}})
  assert.equal(result.performances[0].status,'cancelled')
})
test('start change does not carry an unrelated end time',()=>{
  const moved=run([b],run([a]))
  assert.equal(moved.performances[0].end,undefined)
})
