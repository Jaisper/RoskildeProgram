import test from 'node:test'
import assert from 'node:assert/strict'
import {parse} from 'parse5'
import {schedule,north,tinder,magicbox} from '../src/festivals.mjs'

const tree=html=>parse(html).childNodes[0].childNodes[1].childNodes
test('NorthSide Nuxt subtitle is independent of marquee and prose',()=>{
  const values=[{slug:1,heroTitle:2,heroSubtitle:3,pageComponents:4},'phoebe-bridgers','Phoebe Bridgers','Fredag',[], 'Torsdag']
  const profile=north(tree('<body><script id="__NUXT_DATA__">'+JSON.stringify(values)+'</script>'),'phoebe-bridgers')
  assert.equal(schedule(profile.subtitle).day,'fre')
  assert.throws(()=>north(tree('<body>Fredag'),'phoebe-bridgers'))
})
test('Tinderbox only reads dedicated schedule',()=>{
  const profile=tinder(tree('<body><h1>Robbie Williams</h1><ul class="single-artist__info"><li><span>Torsdag</span></li></ul><p>Fredag 21:00</p>'))
  assert.deepEqual(schedule(profile.subtitle),{day:'tor'})
  assert.deepEqual(schedule(tinder(tree('<body><h1>Band</h1><p>Fredag</p>')).subtitle),{})
})
test('multiple days are ambiguous and cancellation must be explicit',()=>{
  assert.throws(()=>schedule('Torsdag Fredag'))
  assert.deepEqual(schedule('Lørdag 23:00 - 00:30 Aflyst'),{day:'lor',start:'23:00',end:'00:30',status:'cancelled'})
})

test('Magicbox heading only applies within section',()=>{
  const list=tree('<body><a href="/a"></a><h1>Magicbox</h1><a href="/b"></a><h1>Other</h1><a href="/c"></a>')
  assert.deepEqual([...magicbox(list)],['/b'])
})
