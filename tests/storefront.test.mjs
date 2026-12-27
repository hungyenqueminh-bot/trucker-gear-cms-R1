import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import seed from '../netlify/lib/seed.mjs';
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.attrs={};this.value='';this.dataset={};this.textContent='';this.className='';this.classList={toggle:(n)=>this.className.includes(n)?(this.className=this.className.replace(n,''),false):(this.className+=' '+n,true),remove:(n)=>{this.className=this.className.replace(n,'')}}}
 append(...xs){this.children.push(...xs)}
 replaceChildren(...xs){this.children=xs}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,f){this[k]=f}
 querySelectorAll(){return [new Element('a')]}
}
test('storefront loads current catalog, renders links and filters',async()=>{
 const ids=Object.fromEntries(['.filters','#products','#search','#resultCount','#catalogError','.hero-photo','#peterbiltImage','#kenworthImage','#socials','#menuBtn','#navlinks','#year'].map(id=>[id,new Element('div')]));
 const shortcuts=['Roadside','Cab comfort','Technology','All gear'].map(x=>{const e=new Element('a');e.dataset.category=x;return e});
 const document={querySelector:s=>ids[s],querySelectorAll:()=>shortcuts,createElement:t=>new Element(t)};
 const data=structuredClone(seed);data.settings.trackingId='example-20';data.settings.youtube='https://www.youtube.com/@example';data.products[0].affiliateUrl='https://amzn.to/example';data.products[5].enabled=false;
 const ctx=vm.createContext({document,URL,Date,console,window:{TG_SEED:seed},location:{protocol:'https:'},fetch:async()=>({ok:true,json:async()=>data})});
 vm.runInContext(await readFile(new URL('../public/assets/storefront.js',import.meta.url),'utf8'),ctx);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(ids['#products'].children.length,5);
 assert.equal(ids['#products'].children[0].children[0].href,'product.html?id=gear-1');
 assert.equal(ids['#products'].children[0].children[1].children[0].children[0].href,'product.html?id=gear-1');
 assert.equal(ids['#products'].children[0].children[1].children[2].href,'https://amzn.to/example');
 assert.match(ids['#products'].children[1].children[1].children[2].href,/tag=example-20/);
 assert.equal(ids['#socials'].children[0].href,data.settings.youtube);
 ids['.filters'].children.find(x=>x.textContent==='Technology').click();assert.equal(ids['#products'].children.length,2);
 shortcuts[3].click();assert.equal(ids['#products'].children.length,5);
 ids['#search'].value='dash camera';ids['#search'].input();assert.equal(ids['#products'].children.length,1);
 ids['#menuBtn'].click();assert.equal(ids['#menuBtn'].attrs['aria-expanded'],'true');
});
