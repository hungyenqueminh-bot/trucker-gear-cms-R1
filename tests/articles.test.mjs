import test from 'node:test';
import assert from 'node:assert/strict';
import {articlesHandler,catalogHandler,uploadHandler,validateArticles} from '../netlify/lib/core.mjs';
import articlesSeed from '../netlify/lib/rig-seed.mjs';
import seed from '../netlify/lib/seed.mjs';
import {readFile} from 'node:fs/promises';

class MemoryStore{
 data=new Map();n=0;
 async getWithMetadata(key){const e=this.data.get(key);return e?{data:structuredClone(e.value),etag:e.etag}:null}
 async getMetadata(key){const e=this.data.get(key);return e?{etag:e.etag,metadata:e.metadata||{}}:null}
 async get(key){return this.data.get(key)?.value??null}
 async setJSON(k,v,c){return this.set(k,v,c)}
 async set(k,v,c={}){const old=this.data.get(k);if(c.onlyIfNew&&old||c.onlyIfMatch&&old?.etag!==c.onlyIfMatch)return{modified:false};const etag='"'+ ++this.n+'"';this.data.set(k,{value:structuredClone(v),etag,metadata:c.metadata});return{modified:true,etag}}
}
const pass='Test-Rig-12345';
const auth={Authorization:'Bearer '+pass};
const req=(path,method='GET',headers={},body)=>new Request('https://test.netlify.app'+path,{method,headers,body});
const get=(store,admin=false)=>articlesHandler(req('/api/articles'+(admin?'?admin=1':''),'GET',admin?auth:{}),store,pass);
const put=(store,rev,articles,headers=auth)=>articlesHandler(req('/api/articles','PUT',{'Content-Type':'application/json',...headers},JSON.stringify({revision:rev,articles})),store,pass);

test('article list only includes summaries; full article is accessible by ID, admin is protected',async()=>{
 const s=new MemoryStore();let r=await get(s);assert.equal(r.status,200);
 const list=(await r.json()).articles;assert.equal(list.length,3);assert.equal(list[0].body,undefined);assert.equal(list[0].sources,undefined);assert.ok(list[0].minutes>=1);
 r=await articlesHandler(req('/api/articles?id=peterbilt-379-389'),s,pass);assert.equal(r.status,200);assert.match((await r.json()).article.body,/1986/);
 assert.equal((await articlesHandler(req('/api/articles?admin=1'),s,pass)).status,401);
 assert.equal((await articlesHandler(req('/api/articles?admin=1','GET',auth),s,'')).status,503);
 assert.equal((await put(s,'seed',articlesSeed,{})).status,401);
 r=await get(s,true);assert.equal((await r.json()).articles.length,3);
});
test('add, update, draft, publish, delete and reorder stories; old product catalog not touched',async()=>{
 const s=new MemoryStore();const legacy=structuredClone(seed);legacy.products[0].name='Existing product';
 await s.setJSON('catalog',legacy);
 const before=await s.getWithMetadata('catalog');
 const original=(await(await get(s,true)).json());
 const list=structuredClone(original.articles);
 list.unshift({...list[0],id:'new-freightliner',brand:'Freightliner',title:'New truck story',enabled:false});
 let r=await put(s,original.revision,list);assert.equal(r.status,200);let saved=await r.json();assert.equal(saved.articles.length,4);
 assert.equal((await(await get(s)).json()).articles.length,3);
 assert.equal((await articlesHandler(req('/api/articles?id=new-freightliner'),s,pass)).status,404);
 const stale=await put(s,'seed',list);assert.equal(stale.status,409);
 saved.articles[0].enabled=true;saved.articles[0].title='Updated truck story';saved.articles[0].affiliateUrl='https://amzn.to/example';saved.articles.reverse();
 r=await put(s,saved.revision,saved.articles);assert.equal(r.status,200);saved=await r.json();
 const pub=(await(await get(s)).json()).articles;assert.equal(pub.length,4);assert.equal(pub[3].title,'Updated truck story');
 r=await articlesHandler(req('/api/articles?id=new-freightliner'),s,pass);assert.equal((await r.json()).article.affiliateUrl,'https://amzn.to/example');
 saved.articles=saved.articles.filter(a=>a.id!=='new-freightliner');r=await put(s,saved.revision,saved.articles);assert.equal(r.status,200);
 assert.deepEqual(await s.getWithMetadata('catalog'),before);
 assert.equal((await(await catalogHandler(req('/api/catalog'),s,pass)).json()).products[0].name,'Existing product');
});
test('article cover upload, reference validation, safe sources and empty collection',async()=>{
 const s=new MemoryStore(),list=structuredClone(articlesSeed),bytes=await readFile(new URL('../public/assets/peterbilt.webp',import.meta.url));
 const upl=await uploadHandler(req('/api/upload','POST',{'Content-Type':'image/webp',...auth},bytes),s,pass);assert.equal(upl.status,201);
 list[0].image=(await upl.json()).image;
 let response=await put(s,'seed',list);assert.equal(response.status,200);const saved=await response.json();
 const invalid=structuredClone(list);invalid[0].image='/api/image/'+'a'.repeat(64)+'.jpg';assert.equal((await put(s,saved.revision,invalid)).status,400);
 const variants=[
 a=>a.sources=[{label:'bad',url:'javascript:alert(1)'}],
 a=>a.affiliateUrl='https://evil.example',
 a=>a.body='X'.repeat(16001),
 a=>a.id=list[1].id,
 a=>a.brand='All stories'
 ];
 for(const change of variants){const copy=structuredClone(list);change(copy[0]);assert.throws(()=>validateArticles(copy))}
 response=await put(s,saved.revision,[]);assert.equal(response.status,200);
 const empty=await(await get(s)).json();assert.equal(empty.articles.length,0);
});

test('featured truck links resolve preferred published article, fallback to a same-brand article, never drafts',async()=>{
 const store=new MemoryStore();
 const list=structuredClone(articlesSeed);
 list.unshift({...list[0],id:'peterbilt-other',title:'Other Peterbilt story',enabled:true});
 let saved=await put(store,'seed',list);assert.equal(saved.status,200);let current=await saved.json();
 const route='/api/articles?id=peterbilt-379-389&brand=Peterbilt';
 let response=await articlesHandler(req(route),store,pass);assert.equal(response.status,200);assert.equal((await response.json()).article.id,'peterbilt-379-389');
 current.articles.find(a=>a.id==='peterbilt-379-389').enabled=false;
 saved=await put(store,current.revision,current.articles);assert.equal(saved.status,200);current=await saved.json();
 response=await articlesHandler(req(route),store,pass);assert.equal(response.status,200);assert.equal((await response.json()).article.id,'peterbilt-other');
 response=await articlesHandler(req('/api/articles?id=kenworth-w900&brand=kenworth'),store,pass);assert.equal((await response.json()).article.id,'kenworth-w900');
 assert.equal((await articlesHandler(req('/api/articles?id=peterbilt-379-389'),store,pass)).status,404);
 current.articles.find(a=>a.id==='peterbilt-other').enabled=false;
 saved=await put(store,current.revision,current.articles);assert.equal(saved.status,200);
 assert.equal((await articlesHandler(req(route),store,pass)).status,404);
});
