import assert from 'node:assert/strict'
import {parse,parseFragment} from 'parse5'
import robots from 'robots-parser'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import Ajv from 'ajv/dist/2020.js'

const check = new Ajv().compile(JSON.parse(readFileSync('schemas/lineup.schema.json')))
const attr=(n,k)=>n.attrs?.find(x=>x.name===k)?.value
const clean=s=>s.replace(/\s+/g,' ').trim()
const content=n=>n?.value??(n?.childNodes??[]).map(content).join('')
const nodes=n=>[n,...(n.childNodes??[]).flatMap(nodes)]
const labels=['Torsdag','Fredag','Lørdag']
const keys=['tor','fre','lor']

export function north(list,id) {
  const script=list.find(n=>attr(n,'id')==='__NUXT_DATA__')
  const a=JSON.parse(content(script))
  const hero=a.find(x=>x?.heroTitle && a[x.slug]===id)
  assert(hero,id)
  const block=a[hero.pageComponents]?.map(i=>a[i]).find(x=>a[x._modelApiKey]==='content_text_block')
  const first=nodes(parseFragment(a[block?.text]||'')).find(n=>n.tagName==='strong')
  return {name:a[hero.heroTitle],subtitle:a[hero.heroSubtitle]||'',description:clean(content(first))}
}

export function tinder(list) {
  const info=list.find(n=>attr(n,'class')==='single-artist__info')
  const name=content(list.find(n=>n.tagName==='h1'))
  const subtitle=info?nodes(info).filter(n=>n.tagName==='li').map(n=>clean(content(n))).join(' '):''
  const intro=list.slice(list.findIndex(n=>attr(n,'class')?.includes('single-artist__hero'))).find(n=>n.tagName==='p')
  return {name,subtitle,description:clean(content(intro))}
}

export function schedule(text) {
  const matches=[...text.matchAll(/\b(Torsdag|Fredag|Lørdag)\b/gi)]
  assert(matches.length<=1,'Flere spilledage kræver kontrol')
  const result={}
  if(matches.length) result.day=keys[labels.findIndex(l=>l.toLowerCase()===matches[0][0].toLowerCase())]
  const times=[...text.matchAll(/\b([01]\d|2[0-3])[:.]([0-5]\d)\b/g)].map(m=>m[1]+':'+m[2])
  assert(times.length<=2)
  if(times.length) result.start=times[0]
  if(times.length===2) result.end=times[1]
  if(/\baflyst\b/i.test(text)) result.status='cancelled'
  return result
}

function fetchText(url) {
  const s=execFileSync('curl',['-fsS','--connect-timeout','10','--max-time','35','--retry','2','--retry-delay','12','-A','FestivalProgram/1.0 (+https://github.com/Jaisper/RoskildeProgram)','-w','%{http_code}',url],{encoding:'utf8',maxBuffer:15e6})
  assert(s.endsWith('200'),url)
  return s.slice(0,-3)
}

export function magicbox(list) {
  const links=new Set()
  let active=false
  for (const n of list) {
    if (/^h[12]$/.test(n.tagName)) active=clean(content(n)).toLowerCase()==='magicbox'
    if (active && n.tagName==='a') links.add(attr(n,'href'))
  }
  return links
}

export async function sync(festival) {
  assert(['northside','tinderbox'].includes(festival))
  const ns=festival==='northside'
  const origin='https://www.'+festival+'.dk'
  const source=origin+(ns?'/da/artists':'/artister/')
  const dir='data/2027/'+festival
  const path=dir+'/lineup.json'
  const old=existsSync(path)?JSON.parse(readFileSync(path)):null
  const today=new Date().toISOString().slice(0,10)
  const days=labels.map((label,i)=>({key:keys[i],label,date:'2027-06-'+((ns?10:24)+i)}))
  const data=old??{festival,year:2027,source,baseline:today,days,stages:[],artists:[],performances:[]}
  assert(data.festival===festival && data.year===2027 && data.source===source)
  const bot=origin+'/robots.txt'
  const rules=robots(bot,fetchText(bot))
  async function get(url) {
    assert(rules.isAllowed(url,'FestivalProgram'))
    await wait(Math.max(ns?500:10100,1000*(rules.getCrawlDelay('FestivalProgram')||0)))
    return nodes(parse(fetchText(url)))
  }
  const list=await get(source)
  assert(list.some(n=>['p','h1'].includes(n.tagName)&&content(n).includes('2027')),'År mangler')
  const stageLinks=ns?new Set():magicbox(list)
  const magic=new Set()
  const links=new Map()
  for(const n of list.filter(n=>n.tagName==='a'&&attr(n,'href'))) {
    const u=new URL(attr(n,'href'),source)
    const m=u.pathname.match(ns?/^\/da\/acts\/([a-z0-9_-]+)\/?$/:/^\/artister\/([a-z0-9_-]+)\/?$/)
    if(u.origin===origin&&m) {
      const key=m[1].replaceAll('_','-')
      assert(!links.has(key)||links.get(key)===origin+u.pathname)
      if(stageLinks.has(attr(n,"href"))) magic.add(key)
      links.set(key,origin+u.pathname)
    }
  }
  console.log('Profiler',links.size)
  assert(links.size>=(ns?27:24)&&links.size>=data.artists.length*.8)
  const artists=new Map(data.artists.map(a=>[a.id,a]))
  const shows=new Map(data.performances.map(p=>[p.id,p]))
  assert(data.artists.filter(a=>!links.has(a.id)).length<=artists.size*.2)
  for(const [id,url] of links) {
    const profile=await get(url)
    const {name,subtitle,description}=(ns?north:tinder)(profile,new URL(url).pathname.split("/").filter(Boolean).at(-1))
    console.log(id,JSON.stringify(subtitle))
    assert(clean(name)&&clean(name).length<180,id)
    const artist={id,name:clean(name)}
    if(description && description.length<=250) Object.assign(artist,{description,descriptionSource:ns?'NorthSide':'Tinderbox',descriptionUrl:url})
    artists.set(id,artist)
    const key=festival+'-2027-'+id
    const previous=shows.get(key)
    const show={id:key,artistId:id,status:'announced',firstSeen:today,url,...previous,...schedule(subtitle)}
    if(show.start&&show.status!=='cancelled') show.status='scheduled'
    if(!ns && (magic.has(id)||/\bmagicbox\b/i.test(subtitle))) {
      show.stageId='magicbox'
      if(!data.stages.some(s=>s.id==='magicbox')) data.stages.push({id:'magicbox',name:'Magicbox',order:1})
    }
    shows.set(key,show)
  }
  const sorted=m=>[...m.values()].sort((a,b)=>a.id.localeCompare(b.id,'en'))
  data.artists=sorted(artists)
  data.performances=sorted(shows)
  assert(check(data),JSON.stringify(check.errors))
  assert(data.performances.every(p=>artists.has(p.artistId)&&(!p.day||keys.includes(p.day))))
  assert(new Set(data.artists.map(a=>a.name.toLowerCase())).size===artists.size)
  assert(data.performances.filter(p=>links.has(p.artistId)&&p.day).length>=(ns?25:2),'Manglende spilledage')
  assert(data.performances.every(p=>!p.stageId||data.stages.some(s=>s.id===p.stageId)))
  if(!ns) assert(data.performances.filter(p=>p.stageId==='magicbox').length>=5,'Kontrollér Magicbox')
  mkdirSync(dir,{recursive:true})
  writeFileSync(path+'.tmp',JSON.stringify(data,null,2)+'\n')
  renameSync(path+'.tmp',path)
}
if(import.meta.main) await sync(process.argv[2])
