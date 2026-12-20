import {parse} from 'parse5'
import robots from 'robots-parser'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {source} from './validate.mjs'

function fetchPage(url) {
  const result = execFileSync('curl', [
    '-fsS','--connect-timeout','8','--max-time','25','--retry','2','--retry-max-time','65',
    '-A','Mozilla/5.0 (compatible; RoskildeProgram/1.0; +https://github.com/Jaisper/RoskildeProgram)',
    '-H','Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    '-w','%{http_code}',url
  ],{encoding:'utf8',maxBuffer:12e6})
  assert(result.endsWith('200'),url)
  return result.slice(0,-3)
}

function* walk(node) {
  yield node
  for (const child of node.childNodes ?? []) yield* walk(child)
}

export function modules(html) {
  const scripts = [...walk(parse(html))].filter(n => n.tagName==='script' &&
    n.attrs.some(a => a.name==='id' && a.value==='__NEXT_DATA__'))
  assert.equal(scripts.length,1,'Forventer én Next.js-datakilde')
  const props = JSON.parse(scripts[0].childNodes[0].value).props.pageProps
  return props
}

const aliases = new Map([['emma-sehested-hoeeg','emma-sehested-hoeg'],['patti-smith-quartet','patti-smith']])

export function program(html) {
  const page = modules(html)
  assert.equal(page.languageVersions.da,'/program')
  const rows = page.modules.find(m=>m.name==='LineupOverview').data.items
  const result = new Map()
  for (const row of rows) {
    if (!row.url.startsWith('/program/musik/')) continue
    const slug = row.url.split('/').at(-1)
    assert(/^[a-z0-9-]+$/.test(slug) && row.url==='/program/musik/'+slug)
    const id = aliases.get(slug) ?? slug
    const name = row.headline.trim()
    assert(name && !result.has(id),'Tom eller dubleret profil '+id)
    const artist = {id,name}
    const url = source+'/musik/'+slug
    if (row.superscript) artist.country = row.superscript
    if (row.subheader?.trim()) Object.assign(artist,{
      description:row.subheader.trim(),descriptionSource:'Roskilde Festival',descriptionUrl:url
    })
    if (row.genres?.length) artist.genres = row.genres
    if (row.filterIds?.length) console.log(id,row.filterIds)
    result.set(id,{artist,url})
  }
  assert(result.size,'Tomt program')
  return [...result.values()].sort((a,b)=>a.artist.id.localeCompare(b.artist.id,'en'))
}

function clock(value) {
  if (!value || value==='0001-01-01T00:00:00') return
  const match = /^(?:\d{4}-\d\d-\d\dT)?(\d\d:\d\d)(?::00)?$/.exec(value)
  assert(match,'Ukendt tidsformat '+value)
  return match[1]
}

export function profile(html,entry) {
  const page = modules(html)
  assert.equal(page.languageVersions.da,new URL(entry.url).pathname)
  const hero = page.modules.find(m=>m.name==='ArticleHero').data
  assert.equal(hero.headline.trim().toLowerCase(),entry.artist.name.toLowerCase())
  assert(Array.isArray(hero.appearences))
  return hero.appearences.map(show=>{
    const date = show.startDate?.split('T')[0]
    const slot = {}
    if (date && date!=='0001-01-01') {
      assert(/^2027-(06-2[6-9]|06-30|07-0[1-3])$/.test(date),entry.url+' '+date)
      slot.date = date
    }
    if (show.stage?.trim()) slot.stage = show.stage.trim()
    slot.start = clock(show.startTime)
    slot.end = clock(show.endTime)
    if (show.cancelled===true || show.labels?.some(l=>/^(aflyst|cancelled)$/i.test(l.text??l))) slot.cancelled=true
    return slot
  })
}

export async function collect(get=fetchPage) {
  const rulesUrl = new URL('/robots.txt',source).href
  const rules = robots(rulesUrl,get(rulesUrl))
  function read(url) {
    assert(rules.isAllowed(url,'RoskildeProgram'),url)
    return get(url)
  }
  const entries = program(read(source))
  for (const entry of entries) {
    await wait(Math.max(300,(rules.getCrawlDelay('RoskildeProgram')||0)*1000))
    entry.shows = profile(read(entry.url),entry)
  }
  assert(entries.some(e=>e.shows.some(s=>s.date)),'Ingen bekræftede 2027-datoer')
  return entries
}
