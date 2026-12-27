import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import seed from '../netlify/lib/rig-seed.mjs';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.value='';this.textContent='';this.files=[];this.hidden=false;this.open=false;this.checked=false}
 append(...x){this.children.push(...x)}
 replaceChildren(...x){this.children=x}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,f){this[k]=f}
 removeAttribute(k){delete this.attrs[k]}
 reset(){}
 showModal(){this.open=true}
 close(){this.open=false;this.closeEvent?.()}
}
test('admin article editor saves a draft and publishes it using separate authenticated API',async()=>{
 const els=new Map(),get=id=>{if(!els.has(id))els.set(id,new Element('div'));return els.get(id)},doc={createElement:t=>new Element(t)};
 const make=(tag,v,cls)=>{const n=new Element(tag);n.textContent=v;n.className=cls;return n};
 let saved=structuredClone(seed),rev='seed';const api=async(path,opts)=>{
  if(path==='/api/articles?admin=1')return{articles:structuredClone(saved),revision:rev};
  assert.equal(path,'/api/articles');assert.equal(opts.method,'PUT');
  const data=JSON.parse(opts.body);assert.equal(data.revision,rev);saved=structuredClone(data.articles);rev+='-new';return{articles:structuredClone(saved),revision:rev};
 };
 const ctx=vm.createContext({$:get,document:doc,Option:class{constructor(t,v){this.textContent=t;this.value=v}},text:make,action:(label,fn)=>{const b=make('button',label);b.click=fn;return b},api,busy:false,setBusy:()=>{},message:()=>{},preview:()=>{},previewUrls:new Map(),confirm:()=>true,upload:async()=>'/assets/peterbilt.webp',URL,crypto:{randomUUID},structuredClone});
 vm.runInContext(await readFile(new URL('../public/admin/rig-admin.js',import.meta.url),'utf8'),ctx);
 await vm.runInContext('getRigArticles()',ctx);assert.equal(get('articleRows').children.length,3);
 get('addArticle').click();assert.equal(get('articleEditor').open,true);assert.equal(get('articleEnabled').checked,false);
 get('articleTitle').value='Freightliner test article';get('articleBrand').value='Freightliner';get('articleExcerpt').value='Introduction';
 get('articleBody').value='## Test heading\nText';get('articleCoverPreset').value='/assets/hero.webp';get('articleSources').value='Official site | https://example.com/';
 await get('articleForm').submit({preventDefault(){}});
 assert.equal(saved.length,4);assert.equal(saved[0].enabled,false);assert.match(saved[0].id,/freightliner-test-article-/);assert.equal(saved[0].sources[0].url,'https://example.com/');
 // Reopen existing article, publish it, update title without changing ID.
 const id=saved[0].id;vm.runInContext('openArticle(rigArticles[0])',ctx);
 get('articleTitle').value='Updated Freightliner';get('articleEnabled').checked=true;
 await get('articleForm').submit({preventDefault(){}});
 assert.equal(saved[0].id,id);assert.equal(saved[0].title,'Updated Freightliner');assert.equal(saved[0].enabled,true);
});
