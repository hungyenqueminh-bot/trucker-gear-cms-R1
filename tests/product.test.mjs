import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import seed from '../netlify/lib/seed.mjs';

class Element{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent='';this.hidden=true;this.firstChild={textContent:''}}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 addEventListener(name,fn){this[name]=fn}
 setAttribute(name,value){this.attrs[name]=value}
 showModal(){this.open=true}
 close(){this.open=false}
}
async function render(data,id){
 const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element('div'));return elements.get(id)};
 const document={getElementById:get,querySelector:get,createElement:tag=>new Element(tag),title:''};
 const ctx=vm.createContext({document,URL,URLSearchParams,Date,location:{protocol:'https:',search:'?id='+id},window:{TG_SEED:seed},fetch:async()=>({ok:true,json:async()=>data})});
 vm.runInContext(await readFile(new URL('../public/assets/product.js',import.meta.url),'utf8'),ctx);
 await new Promise(resolve=>setImmediate(resolve));return{get,document};
}
test('detail page renders existing legacy product with one image and correct fallback link',async()=>{
 const data=structuredClone(seed);data.settings.trackingId='test-20';
 const {get}=await render(data,'gear-1');
 assert.equal(get('productDetail').hidden,false);assert.equal(get('mainImage').src,data.products[0].image);
 assert.equal(get('thumbnails').hidden,true);assert.equal(get('reviewSection').hidden,true);
 assert.match(get('amazonCheckout').href,/tag=test-20/);
 assert.equal(get('productDescription').textContent,data.products[0].description);
});
test('detail gallery and review are driven by saved media, with exact affiliate link',async()=>{
 const data=structuredClone(seed),p=data.products[0];
 p.images=[p.image,data.products[1].image,data.products[2].image];p.details='Detailed features';p.video='/api/video/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.mp4';p.affiliateUrl='https://amzn.to/example';
 const {get}=await render(data,p.id);
 assert.equal(get('imageCount').textContent,'1 / 3');get('thumbnails').children[2].click();assert.equal(get('mainImage').src,p.images[2]);assert.equal(get('imageCount').textContent,'3 / 3');
 get('nextImage').click();assert.equal(get('mainImage').src,p.images[0]);get('zoomImage').click();assert.equal(get('imageDialog').open,true);get('closeZoom').click();assert.equal(get('imageDialog').open,false);
 assert.equal(get('amazonCheckout').href,p.affiliateUrl);assert.equal(get('productDescription').textContent,p.details);assert.equal(get('reviewMedia').children[0].tag,'video');assert.equal(get('reviewMedia').children[0].src,p.video);
});
test('YouTube playback on click; hidden and missing products not shown',async()=>{
 const data=structuredClone(seed);data.products[0].youtubeId='AbCd1234_-x';const {get}=await render(data,'gear-1');
 get('reviewMedia').children[0].click();assert.equal(get('reviewMedia').children[0].src,'https://www.youtube-nocookie.com/embed/AbCd1234_-x?autoplay=1');
 data.products[0].enabled=false;const hidden=await render(data,'gear-1');assert.equal(hidden.get('productDetail').hidden,true);
 const missing=await render(data,'no-such-product');assert.match(missing.get('detailStatus').textContent,/no longer available/);
});
