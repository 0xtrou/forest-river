import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('Forest River search, social and app metadata share the canonical URL and local assets',()=>{
 const read=file=>readFileSync(new URL('../'+file,import.meta.url))
 const html=read('index.html').toString()
 const game=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
 const canonical=html.match(/rel="canonical" href="([^"]+)"/)[1]
 assert.equal(game.url,canonical)
 assert.ok(html.includes(`property="og:url" content="${canonical}"`))
 assert.ok(html.includes(`<h1>${game.name}</h1>`))
 assert.ok(game.image.startsWith(canonical+'/'))
 for(const key of ['og:image','twitter:image'])assert.ok(html.includes(`"${key}" content="${game.image}"`))
 assert.ok(read('public/'+game.image.slice(canonical.length+1)).length)
 for(const icon of JSON.parse(read('public/site.webmanifest')).icons){
  const png=read('public/'+icon.src)
  assert.equal(icon.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20))
 }
})
