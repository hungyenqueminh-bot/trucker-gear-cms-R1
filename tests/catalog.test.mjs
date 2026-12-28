import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {catalogHandler,uploadHandler,imageHandler,validateCatalog,videoUploadHandler,videoHandler,VIDEO_CHUNK,VIDEO_MAX} from '../netlify/lib/core.mjs';
import seed from '../netlify/lib/seed.mjs';

class MemoryStore{
 data=new Map();n=0;
 async getWithMetadata(key){const entry=this.data.get(key);return entry?{data:structuredClone(entry.value),etag:entry.etag}:null}
 async getMetadata(key){const entry=this.data.get(key);return entry?{etag:entry.etag,metadata:entry.metadata||{}}:null}
 async setJSON(key,value,conditions){return this.set(key,value,conditions)}
 async set(key,value,conditions={}){const old=this.data.get(key);if(conditions.onlyIfNew&&old||conditions.onlyIfMatch&&old?.etag!==conditions.onlyIfMatch)return{modified:false};const etag='"'+String(++this.n)+'"';this.data.set(key,{etag,value:structuredClone(value),metadata:conditions.metadata||{}});return{modified:true,etag}}
 async get(key){return this.data.get(key)?.value??null}
}
const pwd='TestOnly-7sGq9!xR2';
const auth={'Authorization':'Bearer '+pwd};
const make=(path,method='GET',headers={},body)=>new Request('https://example.netlify.app'+path,{method,headers,body});
const get=(store,admin=false,password=pwd)=>catalogHandler(make('/api/catalog'+(admin?'?admin=1':''),'GET',admin?auth:{}),store,password);
const put=(store,revision,catalog,headers=auth)=>catalogHandler(make('/api/catalog','PUT',{'Content-Type':'application/json',...headers},JSON.stringify({revision,catalog})),store,pwd);

test('seed public, admin protected, configuration required',async()=>{
 const store=new MemoryStore();let r=await get(store);assert.equal(r.status,200);assert.equal((await r.json()).products.length,6);
 r=await catalogHandler(make('/api/catalog?admin=1'),store,pwd);assert.equal(r.status,401);
 r=await get(store,true,'');assert.equal(r.status,503);
 r=await get(store,true);assert.equal(r.status,200);assert.equal((await r.json()).revision,'seed');
 r=await put(store,'seed',seed,{});assert.equal(r.status,401);
});
test('password length boundaries: accept 8 and 24, reject 7 and 25',async()=>{
 const store=new MemoryStore();
 for(const [length,status] of [[7,503],[8,200],[24,200],[25,503]]){
  const candidate='X'.repeat(length);
  const r=await catalogHandler(make('/api/catalog?admin=1','GET',{'Authorization':'Bearer '+candidate}),store,candidate);
  assert.equal(r.status,status,'length '+length);
 }
 const r=await catalogHandler(make('/api/catalog?admin=1','GET',{'Authorization':'Bearer incorrect!'}),store,'ValidTest-123');
 assert.equal(r.status,401);
});
test('uploaded real image; add, modify link, hide, reorder, delete and persistent settings',async()=>{
 const store=new MemoryStore();
 const bytes=await readFile(new URL('../public/assets/gear-1.webp',import.meta.url));
 let r=await uploadHandler(make('/api/upload','POST',{'Content-Type':'image/webp'},bytes),store,pwd);assert.equal(r.status,401);
 r=await uploadHandler(make('/api/upload','POST',{'Content-Type':'image/webp',...auth},bytes),store,pwd);assert.equal(r.status,201);
 const {image}=await r.json();assert.match(image,/^\/api\/image\/[a-f0-9]{64}\.webp$/);
 r=await imageHandler(make(image),store,image.split('/').pop());assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/webp');assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);
 let snap=await (await get(store,true)).json();snap.catalog.products.unshift({id:'additional-1',name:'Work light',category:'Accessories',description:'Portable lamp for work.',query:'work light',affiliateUrl:'https://amzn.to/example',image,alt:'Work light',enabled:true});
 snap.catalog.settings.trackingId='example-20';snap.catalog.settings.hero=image;snap.catalog.settings.youtube='https://www.youtube.com/@trucker';
 r=await put(store,snap.revision,snap.catalog);assert.equal(r.status,200);let next=await r.json();
 assert.equal((await (await get(store)).json()).products.length,7);assert.equal(next.catalog.products[0].affiliateUrl,'https://amzn.to/example');
 r=await put(store,'seed',snap.catalog);assert.equal(r.status,409);
 next.catalog.products[0].name='Updated work light';next.catalog.products[0].affiliateUrl='https://www.amazon.com/dp/B000000000?tag=example-20';
 next.catalog.products[0].enabled=false;
 r=await put(store,next.revision,next.catalog);assert.equal(r.status,200);next=await r.json();
 const live=await (await get(store)).json();assert.equal(live.products.length,6);assert.equal(live.settings.hero,image);
 assert.equal(next.catalog.products[0].name,'Updated work light');
 next.catalog.products=next.catalog.products.filter(x=>x.id!=='additional-1');next.catalog.products.reverse();
 r=await put(store,next.revision,next.catalog);assert.equal(r.status,200);
 const final=await(await get(store)).json();assert.equal(final.products.length,6);assert.equal(final.products[0].id,'gear-6');assert.equal(final.settings.trackingId,'example-20');
});
test('reject unsafe data and invalid image types, allow an empty catalog',async()=>{
 const store=new MemoryStore();
 let next=structuredClone(seed);next.products[0].affiliateUrl='javascript:alert(1)';let r=await put(store,'seed',next);assert.equal(r.status,400);
 next=structuredClone(seed);next.products[0].image='/api/image/'+'a'.repeat(64)+'.jpg';r=await put(store,'seed',next);assert.equal(r.status,400);
 r=await uploadHandler(make('/api/upload','POST',{'Content-Type':'image/svg+xml',...auth},'<svg/>'),store,pwd);assert.equal(r.status,415);
 r=await uploadHandler(make('/api/upload','POST',{'Content-Type':'image/png',...auth},new Uint8Array(2*1024*1024+1)),store,pwd);assert.equal(r.status,413);
 r=await imageHandler(make('/api/image/foo.svg'),store,'foo.svg');assert.equal(r.status,404);
 const empty=structuredClone(seed);empty.products=[];r=await put(store,'seed',empty);assert.equal(r.status,200);assert.equal((await(await get(store)).json()).products.length,0);
});

test('legacy catalog migrates on save without resetting product IDs, links, cover or settings',async()=>{
 const store=new MemoryStore();const old=structuredClone(seed);
 old.products[0].name='Existing NOCO listing';old.products[0].affiliateUrl='https://www.amazon.com/dp/B015TKUPIC?tag=original-20';
 old.settings.trackingId='original-20';await store.setJSON('catalog',old);
 const prior=await(await get(store,true)).json();
 assert.equal(prior.catalog.products[0].name,old.products[0].name);
 const next=await(await put(store,prior.revision,prior.catalog)).json();
 assert.equal(next.catalog.products[0].id,old.products[0].id);
 assert.equal(next.catalog.products[0].affiliateUrl,old.products[0].affiliateUrl);
 assert.deepEqual(next.catalog.products[0].images,[old.products[0].image]);
 assert.equal(next.catalog.settings.trackingId,'original-20');
});
test('gallery validates all 8 images and cover order, optional long description and YouTube ID',async()=>{
 const store=new MemoryStore();const next=structuredClone(seed),p=next.products[0];
 p.details='Details with line breaks.\nFeatures and use.';p.images=Array.from({length:8},(_,i)=>seed.products[i%6].image).reverse();p.youtubeId='AbCd1234_-x';
 let result=await put(store,'seed',next);assert.equal(result.status,200);let saved=await result.json();
 assert.equal(saved.catalog.products[0].images.length,8);assert.equal(saved.catalog.products[0].image,p.images[0]);assert.equal(saved.catalog.products[0].details,p.details);assert.equal(saved.catalog.products[0].youtubeId,p.youtubeId);
 const invalid=structuredClone(saved.catalog);invalid.products[0].images.push(p.image);
 assert.equal((await put(store,saved.revision,invalid)).status,400);
 invalid.products[0].images=[p.image,'https://untrusted.example/img.jpg'];assert.equal((await put(store,saved.revision,invalid)).status,400);
 invalid.products[0].images=[p.image,'/api/image/'+'a'.repeat(64)+'.jpg'];assert.equal((await put(store,saved.revision,invalid)).status,400);
 invalid.products[0].images=[p.image];invalid.products[0].youtubeId='bad';assert.equal((await put(store,saved.revision,invalid)).status,400);
});
test('authenticated chunk upload, finalize, attach video, range streaming, missing/or oversized upload rejected',async()=>{
 const store=new MemoryStore(),id='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
 const bytes=Buffer.alloc(VIDEO_CHUNK+55,0x22);bytes.write('ftyp',4);
 const path='/api/video-upload?id='+id+'&size='+bytes.length;
 const send=(suffix,body,headers=auth)=>videoUploadHandler(make(path+suffix,'POST',{'Content-Type':'application/octet-stream',...headers},body),store,pwd);
 assert.equal((await send('&part=0',bytes.subarray(0,VIDEO_CHUNK),{})).status,401);
 assert.equal((await send('&finish=1',undefined)).status,400);
 assert.equal((await send('&part=0',bytes.subarray(0,VIDEO_CHUNK))).status,200);
 assert.equal((await send('&part=1',bytes.subarray(VIDEO_CHUNK))).status,200);
 let r=await send('&finish=1',undefined);assert.equal(r.status,201);const {video}=await r.json();
 const next=structuredClone(seed);next.products[0].video=video;
 r=await put(store,'seed',next);assert.equal(r.status,200);
 const fileId=video.split('/').pop();
 r=await videoHandler(make(video,'GET',{Range:'bytes='+(VIDEO_CHUNK-5)+'-'+(VIDEO_CHUNK+5)}),store,fileId);
 assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes '+(VIDEO_CHUNK-5)+'-'+(VIDEO_CHUNK+5)+'/'+bytes.length);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes.subarray(VIDEO_CHUNK-5,VIDEO_CHUNK+6));
 r=await videoHandler(make(video,'GET'),store,fileId);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);
 r=await videoHandler(make(video,'HEAD'),store,fileId);assert.equal(r.headers.get('content-length'),String(bytes.length));
 assert.equal((await videoHandler(make(video,'GET',{Range:'bytes=99999999-'}),store,fileId)).status,416);
 assert.equal((await videoUploadHandler(make('/api/video-upload?id='+id+'&size='+(VIDEO_MAX+1)+'&part=0','POST',auth),store,pwd)).status,413);
});

test('V6.1 upgrades the stored V5 catalog in place and preserves all other products',async()=>{
 const store=new MemoryStore();
 const original=validateCatalog(seed);
 await store.setJSON('catalog',original);
 const snapshot=await (await get(store,true)).json();
 const next=structuredClone(snapshot.catalog);
 next.settings.taxonomy={Roadside:['Jump Starters','Battery Chargers']};
 Object.assign(next.products[0],{brand:'Example',subcategory:'Battery Chargers',price:49.9,featured:true});
 const result=await put(store,snapshot.revision,next);
 assert.equal(result.status,200);
 const saved=(await result.json()).catalog;
 assert.deepEqual(saved.products.slice(1),original.products.slice(1));
 assert.deepEqual(saved.products[0],next.products[0]);
 const storefront=await (await get(store)).json();
 assert.equal(storefront.products[0].price,49.9);
 assert.deepEqual(storefront.settings.taxonomy,next.settings.taxonomy);
 assert.equal((await put(store,snapshot.revision,original)).status,409);
});
