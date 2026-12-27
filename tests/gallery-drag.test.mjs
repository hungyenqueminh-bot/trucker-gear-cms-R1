import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
class Element {
 constructor(tag='div'){
  this.tag=tag;this.children=[];this.value='';this.files=[];this.hidden=false;this.open=false;this.checked=false;this.draggable=false;this.className='';this.listeners={};
  this.classList={
   add:(...names)=>{this.className=[...new Set([...this.className.split(/\s+/).filter(Boolean),...names])].join(' ')},
   remove:(...names)=>{this.className=this.className.split(/\s+/).filter(n=>!names.includes(n)).join(' ')},
   contains:n=>this.className.split(/\s+/).includes(n),
   toggle:(n,on)=>{if(on===undefined)on=!this.classList.contains(n);on?this.classList.add(n):this.classList.remove(n);return on}
  };
 }
 addEventListener(type,handler){(this.listeners[type]??=[]).push(handler)}
 async emit(type,props={}){
  const e={target:this,currentTarget:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true},...props};
  for(const fn of this.listeners[type]??[])await fn(e);
  return e;
 }
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 contains(node){return this===node||this.children.some(c=>c.contains?.(node))}
 setAttribute(k,v){this[k]=v}
 removeAttribute(k){delete this[k]}
 querySelectorAll(){return []}
 reset(){}
 showModal(){this.open=true}
 close(){this.open=false;this.emit('close')}
}
const adminSource=await readFile(new URL('../public/admin/admin.js',import.meta.url),'utf8');
function setup(){
 const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
 let saved=null,uploaded=[];
 const context=vm.createContext({
  document:{getElementById:get,createElement:tag=>new Element(tag),querySelectorAll:()=>[]},
  window:{addEventListener(){}},location:{protocol:'https:'},
  Option:class{constructor(name,value){this.name=name;this.value=value}},
  URL:{createObjectURL:f=>'blob:'+f.name,revokeObjectURL(){}},
  Headers,URLSearchParams,structuredClone,console,crypto:{randomUUID},
  fetch:async(url,req)=>{
   if(url==='/api/upload'){uploaded.push(req.body.name);return {ok:true,json:async()=>({image:'/media/'+req.body.name})}}
   if(url==='/api/catalog'&&req.method==='PUT'){saved=JSON.parse(req.body);return{ok:true,json:async()=>({catalog:saved.catalog,revision:'next'})}}
   throw Error('Unexpected request '+url);
  }
 });
 vm.runInContext(adminSource,context);
 vm.runInContext("catalog={products:[{id:'test',name:'Test',category:'Gear',description:'Short description',enabled:true,image:'/a.jpg',images:['/a.jpg','/b.jpg','/c.jpg','/d.jpg','/e.jpg','/f.jpg']}],settings:{}};revision='original';editingId='test';gallery=catalog.products[0].images.map(path=>({path}));renderGallery();",context);
 get('name').value='Test';get('category').value='Gear';get('movie').value='Convoy';get('description').value='Short description';get('enabled').checked=true;get('videoMode').value='none';get('editor').open=true;
 const cards=()=>get('galleryEditor').children,paths=()=>JSON.parse(vm.runInContext('JSON.stringify(gallery.map(x=>x.path||x.file.name))',context));
 const transfer=()=>({setData(k,v){this[k]=v}});
 const drag=async(from,to)=>{
  const source=cards()[from],target=cards()[to],dataTransfer=transfer();
  await source.emit('dragstart',{dataTransfer});
  const hover=await target.emit('dragover',{dataTransfer});
  if(from!==to){assert.equal(hover.defaultPrevented,true);assert.equal(target.classList.contains('is-drop-target'),true)}
  await target.emit('drop',{dataTransfer});
  await source.emit('dragend');
  assert.ok(cards().every(c=>!c.classList.contains('is-dragging')&&!c.classList.contains('is-drop-target')));
 };
 return {get,context,cards,paths,transfer,drag,saved:()=>saved,uploaded};
}
test('drag sixth image to cover, then move cover to a later slot; existing files stay intact',async()=>{
 const s=setup();
 assert.equal(s.cards()[0].draggable,true);
 await s.drag(5,0);
 assert.deepEqual(s.paths(),['/f.jpg','/a.jpg','/b.jpg','/c.jpg','/d.jpg','/e.jpg']);
 assert.equal(s.cards()[0].children[1].textContent,'ẢNH BÌA');
 assert.match(s.get('galleryReorderStatus').textContent,/ảnh bìa/);
 await s.drag(0,3);
 assert.deepEqual(s.paths(),['/a.jpg','/b.jpg','/c.jpg','/f.jpg','/d.jpg','/e.jpg']);
 // Keep the existing arrow controls and deletion working.
 await s.cards()[3].children[2].children[0].emit('click');
 assert.deepEqual(s.paths(),['/a.jpg','/b.jpg','/f.jpg','/c.jpg','/d.jpg','/e.jpg']);
 await s.cards()[3].children[2].children[2].emit('click');
 assert.deepEqual(s.paths(),['/a.jpg','/b.jpg','/f.jpg','/d.jpg','/e.jpg']);
});
test('newly added image can become cover; save persists new order and does not re-upload existing images',async()=>{
 const s=setup();
 s.get('imageFile').files=[{name:'new.jpg',type:'image/jpeg',size:40}];
 await s.get('imageFile').emit('change');
 await s.drag(6,0);
 assert.deepEqual(s.paths(),['new.jpg','/a.jpg','/b.jpg','/c.jpg','/d.jpg','/e.jpg','/f.jpg']);
 await s.get('editForm').emit('submit');
 assert.deepEqual(s.uploaded,['new.jpg']);
 const product=s.saved()?.catalog.products[0];
 assert.ok(product,'form save succeeded');
 assert.equal(product.image,'/media/new.jpg');
 assert.deepEqual(product.images,['/media/new.jpg','/a.jpg','/b.jpg','/c.jpg','/d.jpg','/e.jpg','/f.jpg']);
 assert.equal(s.saved().revision,'original');
});
test('cancelled, self, external and busy drops do not reorder; single image cannot be dragged',async()=>{
 const s=setup(),initial=s.paths(),dataTransfer=s.transfer();
 // external drop has no internal source.
 await s.cards()[0].emit('drop',{dataTransfer});
 assert.deepEqual(s.paths(),initial);
 const source=s.cards()[5],target=s.cards()[0];
 await source.emit('dragstart',{dataTransfer});await target.emit('dragover',{dataTransfer});
 await source.emit('dragend',{dataTransfer});
 assert.deepEqual(s.paths(),initial);assert.equal(target.classList.contains('is-drop-target'),false);
 await s.drag(2,2);assert.deepEqual(s.paths(),initial);
 await source.emit('dragstart',{dataTransfer});
 vm.runInContext('setBusy(true)',s.context);
 assert.ok(s.cards().every(c=>!c.draggable));
 await target.emit('drop',{dataTransfer});assert.deepEqual(s.paths(),initial);
 vm.runInContext('setBusy(false);gallery=gallery.slice(0,1);renderGallery()',s.context);
 assert.equal(s.cards()[0].draggable,false);
});
