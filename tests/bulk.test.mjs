import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {deflateRawSync} from 'node:zlib';
import {HEADERS,openZip,indexMedia,buildPlan,applyBatch,MB} from '../public/admin/bulk-core.js';
import {validateCatalog} from '../netlify/lib/core.mjs';
import seed from '../netlify/lib/seed.mjs';
const CRC=bytes=>{let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=crc&1?0xedb88320^(crc>>>1):crc>>>1}return (crc^0xffffffff)>>>0};
function zipFixture(files,{badCRC=false,compressed=true}={}){
 let offset=0;const locals=[],centrals=[];
 for(const [name,value] of Object.entries(files)){
  const bytes=Buffer.from(value),n=Buffer.from(name),data=compressed?deflateRawSync(bytes):bytes,method=compressed?8:0,crc=badCRC?CRC(bytes)^1:CRC(bytes);
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(method,8);local.writeUInt32LE(crc>>>0,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(bytes.length,22);local.writeUInt16LE(n.length,26);
  const cd=Buffer.alloc(46);cd.writeUInt32LE(0x02014b50);cd.writeUInt16LE(20,4);cd.writeUInt16LE(20,6);cd.writeUInt16LE(method,10);cd.writeUInt32LE(crc>>>0,16);cd.writeUInt32LE(data.length,20);cd.writeUInt32LE(bytes.length,24);cd.writeUInt16LE(n.length,28);cd.writeUInt32LE(offset,42);
  locals.push(local,n,data);centrals.push(cd,n);offset+=local.length+n.length+data.length;
 }
 const directory=Buffer.concat(centrals),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return new Blob([...locals,directory,end]);
}
const row=(number,overrides={},issues=[])=>({number,issues,data:{...Object.fromEntries(HEADERS.map(h=>[h,''])),sku:'GB50',name:'NOCO GB50',category:'Roadside',description:'Portable battery booster.',image_folder:'GB50',...overrides}});
const yid=s=>{if(s==='AbCd1234_-x')return s;throw Error('YouTube không hợp lệ.')};
test('ZIP deflate and stored entries read with CRC; gallery ordering uses filename and nested Images folder',async()=>{
 for(const compressed of [true,false]){
  const zip=await openZip(zipFixture({'Images/GB50/02.JPG':Buffer.alloc(32,2),'Images/GB50/01.webp':Buffer.alloc(32,1),'Images/GB50/review.mp4':Buffer.alloc(32,3),'__MACOSX/GB50/.DS_Store':'ignored'},{compressed}));
  const folder=indexMedia(zip).get('gb50');assert.deepEqual(folder.images.map(x=>x.filename),['01.webp','02.JPG']);
  assert.deepEqual(Buffer.from(await zip.read(folder.images[0])),Buffer.alloc(32,1));assert.equal(folder.videos.length,1);
 }
});
test('ZIP rejects traversal, duplicate path, invalid CRC and oversized totals',async()=>{
 await assert.rejects(openZip(zipFixture({'../evil.jpg':'invalid'})));
 await assert.rejects(openZip(zipFixture({'A/X.jpg':'one','a/x.JPG':'two'})),/trùng/);
 const broken=await openZip(zipFixture({'GB50/01.jpg':'bad CRC'},{badCRC:true}));await assert.rejects(broken.read('GB50/01.jpg'),/CRC/);
 await assert.rejects(openZip(zipFixture({'a/x.jpg':Buffer.alloc(64)}),{maxTotal:30}),/dung lượng/);
});
test('actual bundled Excel template archive and workbook parts can be read',async()=>{
 const xlsx=await readFile(new URL('../public/admin/templates/TRUCKER_GEAR_Bulk_Import.xlsx',import.meta.url));
 const archive=await openZip(new Blob([xlsx]),{maxSize:10*MB});
 const workbook=new TextDecoder().decode(await archive.read('xl/workbook.xml'));
 assert.match(workbook,/name="Products"/);assert.match(workbook,/name="Vi du"/);
});
test('preview detects duplicates, invalid links, missing media, unknown video, and defaults to hidden',async()=>{
 const zip=await openZip(zipFixture({'GB50/01.jpg':Buffer.alloc(40),'GB50/02.png':Buffer.alloc(41)}));
 const folders=indexMedia(zip);
 const rows=[row(2),row(3,{sku:'gear-1',name:'Already exists'}),row(4,{sku:'test',name:seed.products[1].name}),row(5,{sku:'bad-path',name:'No folder',image_folder:'missing'}),row(6,{sku:'bad-link',name:'Bad link',affiliateUrl:'https://amazon.com.evil.test/dp/1'}),row(7,{sku:'bad-video',name:'Bad video',video_file:'absent.mp4'})];
 const plan=buildPlan(rows,folders,seed.products,{youtubeId:yid});
 assert.deepEqual(plan.map(p=>p.status),['ready','skip','skip','error','error','error']);
 assert.equal(plan[0].item.enabled,false);assert.equal(plan[0].images.length,2);
 assert.match(plan[4].errors.join(' '),/affiliateUrl/);
});
test('update exact existing SKU only when enabled; preserve images if no folder, leave unrelated items and settings intact',()=>{
 const rows=[row(2,{sku:'GEAR-1',name:'New title',image_folder:'',enabled:'TRUE',youtube_url:'AbCd1234_-x'})];
 const [p]=buildPlan(rows,new Map(),seed.products,{update:true,youtubeId:yid});
 assert.equal(p.status,'ready');assert.equal(p.type,'update');assert.equal(p.item.id,'gear-1');assert.equal(p.keepImages,true);
 const saved=applyBatch(seed,[{...p.item,image:p.existing.image,images:[p.existing.image]}]);
 assert.equal(saved.products.length,6);assert.equal(saved.products[0].name,'New title');assert.equal(saved.products[0].youtubeId,'AbCd1234_-x');assert.equal(saved.products[0].enabled,true);assert.deepEqual(saved.settings,seed.settings);assert.deepEqual(saved.products.slice(1),seed.products.slice(1));validateCatalog(saved);
});
test('reject duplicate IDs and titles within workbook, conflicting video sources, and catalog overflow',async()=>{
 const folders=indexMedia(await openZip(zipFixture({'GB50/01.jpg':Buffer.alloc(50),'GB50/review.mp4':Buffer.alloc(48)})));
 const duplicates=buildPlan([row(2),row(3,{sku:'gb50',name:'Other title'})],folders,[],{youtubeId:yid});
 assert.ok(duplicates.every(p=>p.status==='error'));
 const [p]=buildPlan([row(2,{video_file:'review.mp4',youtube_url:'AbCd1234_-x',enabled:'maybe'})],folders,[],{youtubeId:yid});
 assert.equal(p.status,'error');assert.match(p.errors.join(' '),/TRUE hoặc FALSE/);
 const catalog=Array.from({length:250},(_,i)=>({id:'p'+i,name:'P'+i}));
 assert.equal(buildPlan([row(2)],folders,catalog,{youtubeId:yid})[0].status,'error');
});
