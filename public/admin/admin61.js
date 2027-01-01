function v6FillSubcats(){
 const c=TG6.categoryOf({category:$('category').value});
 const subs=[...new Set([...(TG6.TAXONOMY[c]||[]),...(catalog?.products||[]).filter(p=>TG6.categoryOf(p)===c).map(p=>p.subcategory).filter(Boolean)])];
 $('v6Subcategories').replaceChildren(...subs.map(s=>new Option(s,s)));
}
function v6AsinPreview(){
 const a=TG6.asinFrom($('affiliate').value);const found=a&&catalog?.products.find(p=>p.id!==editingId&&TG6.asinFrom(p.affiliateUrl)===a);
 $('v6Asin').textContent=a?'ASIN: '+a+(found?' · Đã có trong SKU '+found.id:' · Chưa trùng catalog'):'ASIN: chưa xác định (link rút gọn hoặc link tìm kiếm không được tự giải mã).';
}
function v6Load(item){
 $('v61Brand').value=item?.brand||'';$('v61Price').value=item?.price??'';$('v6ShortTitle').value=item?.shortTitle||'';$('v6Subcategory').value=item?.subcategory||'';$('v6Featured').checked=!!item?.featured;
 $('v6Features').value=TG6.textLines(item?.keyFeatures).join('\n');$('v6Specs').value=TG6.specRows(item||{}).map(x=>x.join(': ')).join('\n');
 $('v6BestFor').value=item?.bestFor||'';$('v6Compatibility').value=item?.compatibility||'';v6FillSubcats();v6AsinPreview();
}
function v6Fields(existing){
 return {brand:$('v61Brand').value.trim(),price:$('v61Price').value===''?null:Number($('v61Price').value),shortTitle:$('v6ShortTitle').value.trim(),subcategory:$('v6Subcategory').value.trim(),featured:$('v6Featured').checked,keyFeatures:$('v6Features').value.trim(),specs:$('v6Specs').value.trim(),bestFor:$('v6BestFor').value.trim(),compatibility:$('v6Compatibility').value.trim(),createdAt:existing?.createdAt||(existing?'':new Date().toISOString())};
}
function v6Duplicate(url,existing){
 const a=TG6.asinFrom(url);if(!a||a===TG6.asinFrom(existing?.affiliateUrl))return null;
 return catalog.products.find(p=>p.id!==existing?.id&&TG6.asinFrom(p.affiliateUrl)===a)||null;
}
function v6BulkCheck(plan,products){
 const seen=new Map();
 for(const p of plan){
  const old=p.existing;
  if(!old)p.item.createdAt=new Date().toISOString();
  if(p.status!=='ready')continue;
  const a=TG6.asinFrom(p.item.affiliateUrl),oldA=TG6.asinFrom(old?.affiliateUrl);
  if(!a)continue;
  if(a!==oldA){const match=products.find(x=>x.id!==p.item.id&&TG6.asinFrom(x.affiliateUrl)===a)||seen.get(a);if(match){p.status='skip';p.note='ASIN '+a+' đã có tại SKU '+match.id+' — bỏ qua.';continue}}
  seen.set(a,p.item);
 }
 return plan;
}



'use strict';
const $=id=>document.getElementById(id);
let catalog=null,revision='',busy=false,editingId=null,previewUrls=new Map(),settingsDirty=false;
const imageKeys=['hero','peterbilt','kenworth'];
const editor=$('editor');
let gallery=[],galleryUrls=[],uploadedVideo='',galleryDrag=null;
const VIDEO_CHUNK=2*1024*1024,VIDEO_MAX=15*1024*1024;
function message(id,text='',error=false){
 const node=$(id);node.textContent=text;node.hidden=!text;node.classList.toggle('error',error);
}
function text(tag,value,cls){const n=document.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n}
function action(label,fn,cls='action',title=''){const b=text('button',label,cls);b.type='button';if(title)b.title=title;b.addEventListener('click',fn);return b}
function setBusy(value){
 busy=value;
 if(value){clearGalleryDrag();clearProductDrag()}
 for(const card of $('galleryEditor').children)card.draggable=!value&&gallery.length>1;
 document.querySelectorAll('button').forEach(b=>b.disabled=value);
 for(const d of [editor,$('articleEditor'),$('bulkDialog')])d?.querySelectorAll('input,textarea,select').forEach(el=>el.disabled=value);
}
function preview(inputId,previewId,fallback){
 const input=$(inputId),img=$(previewId);
 const old=previewUrls.get(previewId);if(old){URL.revokeObjectURL(old);previewUrls.delete(previewId)}
 const file=input.files[0];
 if(file){const u=URL.createObjectURL(file);previewUrls.set(previewId,u);img.src=u;img.hidden=false}
 else if(fallback){img.src=fallback;img.hidden=false}
 else{img.removeAttribute('src');img.hidden=true}
}
function releasePreviews(){for(const u of previewUrls.values())URL.revokeObjectURL(u);previewUrls.clear()}
async function api(path,options={}){
 const headers=new Headers(options.headers||{});
 headers.set('X-TruckerGear-Admin','1');
 let response;try{response=await fetch(path,{...options,headers,credentials:'same-origin',cache:'no-store'})}catch{throw Error('Mất kết nối khi gọi '+path.split('?')[0]+'. Kiểm tra mạng rồi kiểm tra lại dữ liệu.')}
 let body;try{body=await response.json()}catch{throw Error(path.split('?')[0]+' trả về HTTP '+response.status+' và phản hồi không phải JSON. Mã yêu cầu: '+(response.headers.get('x-nf-request-id')||'không có'))}
 if(!response.ok){const err=Error(path.split('?')[0]+' (HTTP '+response.status+'): '+(body.error||'Lỗi máy chủ.'));err.status=response.status;throw err}
 return body;
}
async function getCatalog(){
 const r=await api('/api/catalog?admin=1');catalog=r.catalog;TG6.applyTaxonomy(catalog.settings.taxonomy);revision=r.revision;renderProducts();syncSettings();
}
async function save(next){
 const result=await api('/api/catalog',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({catalog:next,revision})});
 catalog=result.catalog;TG6.applyTaxonomy(catalog.settings.taxonomy);revision=result.revision;renderProducts();
}
function showDashboard(show){
 $('loginView').hidden=show;$('dashboard').hidden=!show;$('logout').hidden=!show;
}
async function logout(){
 if(busy)return;
 if(settingsDirty&&!confirm('Cài đặt chưa lưu. Bạn vẫn muốn đăng xuất?'))return;
 setBusy(true);
 try{await api('/api/admin-session',{method:'DELETE'})}
 catch(err){message('notice',err.message,true);return}
 finally{setBusy(false)}
 catalog=null;revision='';settingsDirty=false;resetRigArticles();releasePreviews();$('password').value='';$('productRows').replaceChildren();$('settingsForm').reset();
 for(const k of imageKeys)$(k+'Preview').removeAttribute('src');
 message('loginError');message('notice');showDashboard(false);
}
$('showPassword').addEventListener('change',()=>{$('password').type=$('showPassword').checked?'text':'password'});
$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;
 const value=$('password').value;
 if(!/^[!-~]{8,24}$/.test(value)){message('loginError','Mật khẩu cần 8–24 ký tự ASCII, không có khoảng trắng.',true);return}
 setBusy(true);message('loginError');$('loginBtn').textContent='Đang đăng nhập…';
 try{await api('/api/admin-session',{method:'POST',headers:{Authorization:'Bearer '+value}});$('password').value='';await getCatalog();showDashboard(true);switchTab('products');message('notice','Đã đăng nhập. Đã tải dữ liệu sản phẩm.')}
 catch(err){message('loginError',err.message,true)}
 finally{$('loginBtn').textContent='Đăng nhập';setBusy(false)}
});
$('logout').addEventListener('click',logout);
let productDrag=null;
function clearProductDrag(){
 if(!productDrag)return;
 productDrag.row.classList.remove('product-moving');
 productDrag.target?.classList.remove('insert-before','insert-after');
 productDrag=null;
}
function reorderVisibleProducts(ids,source,target,after){
 if(busy||source===target)return;
 const from=ids.indexOf(source),at=ids.indexOf(target);
 if(from<0||at<0)return;
 const ordered=ids.slice();
 ordered.splice(from,1);
 const to=ordered.indexOf(target)+Number(after);
 if(to===from)return;
 ordered.splice(to,0,source);
 return mutate(next=>{
  const byId=new Map(next.products.map(item=>[item.id,item]));
  const slots=new Set(ids);
  let i=0;
  next.products=next.products.map(item=>slots.has(item.id)?byId.get(ordered[i++]):item);
 },'Đã lưu thứ tự sản phẩm.');
}
function productGrip(row,item,ids){
 const grip=text('span','⠿','product-grip');
 grip.title='Kéo để đổi vị trí của '+item.name;
 grip.draggable=ids.length>1;
 grip.setAttribute('aria-hidden','true');
 grip.addEventListener('dragstart',event=>{
  if(busy||!grip.draggable){event.preventDefault();return}
  clearProductDrag();
  productDrag={id:item.id,row,target:null};
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',item.id);
  event.dataTransfer.setDragImage?.(row,24,row.offsetHeight/2);
  row.classList.add('product-moving');
 });
 function insertAfter(event){
  const bounds=row.getBoundingClientRect();
  return event.clientY>=bounds.top+bounds.height/2;
 }
 row.addEventListener('dragover',event=>{
  if(!productDrag||busy)return;
  event.preventDefault();event.dataTransfer.dropEffect='move';
  productDrag.target?.classList.remove('insert-before','insert-after');
  productDrag.target=row;
  if(productDrag.id!==item.id)row.classList.add(insertAfter(event)?'insert-after':'insert-before');
 });
 row.addEventListener('dragleave',event=>{
  if(productDrag?.target===row&&!row.contains(event.relatedTarget)){
   row.classList.remove('insert-before','insert-after');productDrag.target=null;
  }
 });
 row.addEventListener('drop',event=>{
  if(!productDrag||busy)return;
  event.preventDefault();
  const source=productDrag.id;
  clearProductDrag();
  return reorderVisibleProducts(ids,source,item.id,insertAfter(event));
 });
 grip.addEventListener('dragend',clearProductDrag);
 return grip;
}

function renderProducts(){
 clearProductDrag();
 if(!catalog)return;
 const list=catalog.products;
 $('total').textContent=list.length;$('live').textContent=list.filter(p=>p.enabled).length;$('hiddenCount').textContent=list.filter(p=>!p.enabled).length;
 const cats=[...new Set(list.map(p=>p.category))].sort(),filter=$('categoryFilter'),old=filter.value;
 filter.replaceChildren(new Option('Tất cả danh mục',''),...cats.map(c=>new Option(c,c)));
 filter.value=cats.includes(old)?old:'';
 const term=$('search').value.trim().toLowerCase(),rows=$('productRows');rows.replaceChildren();
 const visible=list.filter(p=>(!filter.value||p.category===filter.value)&&(p.name+' '+p.category+' '+p.description).toLowerCase().includes(term));
 $('empty').hidden=visible.length!==0;
 const ids=visible.map(item=>item.id);
 for(const [index,item] of visible.entries()){
  const tr=document.createElement('tr');
  const td1=document.createElement('td'),wrap=document.createElement('div');wrap.className='product-name';
  const img=document.createElement('img');img.className='thumb';img.src=item.image;img.alt=item.alt;img.loading='lazy';
  const name=document.createElement('div');name.append(text('strong',item.name),text('small','SKU: '+item.id,'sku-label'),text('small',(item.images?.length||1)+' ảnh'+(item.video||item.youtubeId?' · Có video':'')),text('small',item.description.length>72?item.description.slice(0,72)+'…':item.description));if(item.featured)name.append(text('small','★ Featured Gear','v6-admin-tag'));name.append(text('small',TG6.inferSub(item)+(TG6.asinFrom(item.affiliateUrl)?' · ASIN '+TG6.asinFrom(item.affiliateUrl):'')));wrap.append(productGrip(tr,item,ids),img,name);td1.append(wrap);
  const category=text('td',item.category);
  const link=document.createElement('td');link.className='link-state';
  if(item.affiliateUrl){const a=text('a','Mở Amazon ↗');a.href=item.affiliateUrl;a.target='_blank';a.rel='noopener noreferrer';link.append(a)}
  else link.append(text('small','Tìm kiếm Amazon'));
  const state=document.createElement('td');state.append(text('span',item.enabled?'Đang hiện':'Đã ẩn','pill'+(item.enabled?'':' off')));
  const ops=document.createElement('td'),actions=document.createElement('div');actions.className='actions';
  if(item.enabled){actions.append(action('Xem',()=>window.open('/#product?id='+encodeURIComponent(item.id),'_blank','noopener')))}
  actions.append(action('Sửa',()=>openEditor(item)),action(item.enabled?'Ẩn':'Hiện',()=>toggle(item.id)),action('Xóa',()=>remove(item.id),'action del'));
  const up=action('↑',()=>reorderVisibleProducts(ids,item.id,ids[index-1],false),'action','Chuyển lên');
  const down=action('↓',()=>reorderVisibleProducts(ids,item.id,ids[index+1],true),'action','Chuyển xuống');
  up.disabled=index===0;down.disabled=index===ids.length-1;
  actions.append(up,down);ops.append(actions);
  tr.append(td1,category,link,state,ops);rows.append(tr);
 }
}
$('search').addEventListener('input',renderProducts);
$('categoryFilter').addEventListener('change',renderProducts);
function switchTab(tab){
 if(busy&&tab!=='products')return;
 for(const node of document.querySelectorAll('[data-tab]'))node.classList.toggle('active',node.dataset.tab===tab);
 $('productsPanel').hidden=tab!=='products';$('settingsPanel').hidden=tab!=='settings';$('articlesPanel').hidden=tab!=='articles';
 if(tab==='articles')loadRigArticles();
}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{
 if(b.dataset.tab!=='settings'&&settingsDirty&&!confirm('Cài đặt chưa lưu. Bỏ thay đổi?'))return;
 if(b.dataset.tab!=='settings'&&settingsDirty){syncSettings()}
 switchTab(b.dataset.tab);
}));
$('refresh').addEventListener('click',async()=>{
 if(busy)return;
 if(settingsDirty&&!confirm('Cài đặt chưa lưu sẽ bị bỏ. Tiếp tục?'))return;
 setBusy(true);message('notice');
 try{await getCatalog();if(!$('articlesPanel').hidden)await getRigArticles();message('notice','Đã tải dữ liệu mới nhất.')}
 catch(e){message('notice',e.message,true)}
 finally{setBusy(false);renderProducts()}
});
async function mutate(fn,ok){
 if(busy||!catalog)return;
 const next=structuredClone(catalog);fn(next);
 setBusy(true);message('notice');
 try{await save(next);message('notice',ok)}
 catch(e){message('notice',e.message,true)}
 finally{setBusy(false);renderProducts()}
}
function toggle(id){return mutate(next=>{const p=next.products.find(x=>x.id===id);p.enabled=!p.enabled},'Đã cập nhật trạng thái sản phẩm.')}
function remove(id){const p=catalog.products.find(x=>x.id===id);if(confirm('Xóa “'+p.name+'” khỏi danh mục?'))return mutate(next=>{next.products=next.products.filter(x=>x.id!==id)},'Đã xóa sản phẩm.')}
function openEditor(item=null){
 if(busy)return;
 editingId=item?.id||null;
 $('editorTitle').textContent=item?'Sửa sản phẩm':'Thêm sản phẩm';
 $('editForm').reset();message('editorError');
 $('details').value=item?.details||'';
 $('name').value=item?.name||'';$('category').value=item?.category||'';$('description').value=item?.description||'';$('affiliate').value=item?.affiliateUrl||'';$('query').value=item?.query||'';$('alt').value=item?.alt||'';$('enabled').checked=item?.enabled??true;
 const cats=[...new Set([...TG6.CATEGORY_ORDER,...catalog.products.map(p=>p.category)])];
 $('categories').replaceChildren(...cats.map(c=>new Option(c,c)));
 gallery=(item?.images?.length?item.images:item?.image?[item.image]:[]).map(path=>({path}));
 uploadedVideo=item?.video||'';
 $('videoMode').value=item?.video?'upload':item?.youtubeId?'youtube':'none';
 $('youtubeReview').value=item?.youtubeId?'https://www.youtube.com/watch?v='+item.youtubeId:'';
 $('galleryReorderStatus').textContent='';message('uploadProgress');renderGallery();renderVideoMode();

 v6Load(item);
 editor.showModal();
}
$('add').addEventListener('click',()=>openEditor());
function releaseGalleryUrls(){for(const u of galleryUrls)URL.revokeObjectURL(u);galleryUrls=[]}
// Reordering is local until the product form is saved. Track the item by
// identity to avoid moving a stale index after a gallery edit.
function clearGalleryDrag(){
 if(!galleryDrag)return;
 galleryDrag.card.classList.remove('is-dragging');
 galleryDrag.target?.classList.remove('is-drop-target');
 galleryDrag=null;
}
function moveGalleryImage(from,to){
 if(busy||!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=gallery.length||to>=gallery.length||from===to)return false;
 const [item]=gallery.splice(from,1);
 gallery.splice(to,0,item);
 renderGallery();
 $('galleryReorderStatus').textContent=to===0?'Đã chuyển ảnh '+(from+1)+' thành ảnh bìa.':'Đã chuyển ảnh '+(from+1)+' tới vị trí '+(to+1)+'.';
 return true;
}
function enableGalleryDrag(card,item){
 card.draggable=!busy&&gallery.length>1;
 card.addEventListener('dragstart',e=>{
  if(busy||gallery.length<2||!gallery.includes(item)||!e.dataTransfer){e.preventDefault();return}
  clearGalleryDrag();
  galleryDrag={item,card,target:null};
  e.dataTransfer.effectAllowed='move';
  // Firefox requires drag data. Never use this string to identify the item.
  e.dataTransfer.setData('text/plain','Reorder gallery image');
  card.classList.add('is-dragging');
 });
 card.addEventListener('dragover',e=>{
  if(busy||!galleryDrag||!gallery.includes(item)||!gallery.includes(galleryDrag.item))return;
  e.preventDefault();
  e.dataTransfer.dropEffect=galleryDrag.item===item?'none':'move';
  if(galleryDrag.target!==card){
   galleryDrag.target?.classList.remove('is-drop-target');
   galleryDrag.target=null;
  }
  if(galleryDrag.item!==item){galleryDrag.target=card;card.classList.add('is-drop-target')}
 });
 card.addEventListener('dragleave',e=>{
  if(galleryDrag?.target===card&&(!e.relatedTarget||!card.contains(e.relatedTarget))){
   card.classList.remove('is-drop-target');galleryDrag.target=null;
  }
 });
 card.addEventListener('drop',e=>{
  if(!galleryDrag)return;
  e.preventDefault();
  const from=gallery.indexOf(galleryDrag.item),to=gallery.indexOf(item);
  clearGalleryDrag();
  moveGalleryImage(from,to);
 });
 card.addEventListener('dragend',()=>{if(galleryDrag?.card===card)clearGalleryDrag()});
}
function renderGallery(){
 clearGalleryDrag();releaseGalleryUrls();
 const list=$('galleryEditor');list.replaceChildren();$('galleryCount').textContent=gallery.length+' / 8';
 $('imageFile').disabled=busy||gallery.length>=8;
 for(const [i,item] of gallery.entries()){
  const card=document.createElement('div');card.className='gallery-entry';
  const img=document.createElement('img');img.alt='Ảnh '+(i+1);img.draggable=false;
  if(item.file){const uri=URL.createObjectURL(item.file);galleryUrls.push(uri);img.src=uri}else img.src=item.path;
  const label=text('div',i===0?'ẢNH BÌA':('Ảnh '+(i+1)),'gallery-label');
  const grip=text('span','⠿','gallery-grip');grip.setAttribute('aria-hidden','true');label.append(grip);
  card.title='Giữ chuột và kéo ảnh đến vị trí mong muốn';
  enableGalleryDrag(card,item);
  const ops=document.createElement('div');ops.className='gallery-ops';
  const left=action('←',()=>moveGalleryImage(i,i-1),'action','Chuyển ảnh về trước');
  const right=action('→',()=>moveGalleryImage(i,i+1),'action','Chuyển ảnh về sau');
  left.disabled=busy||i===0;right.disabled=busy||i===gallery.length-1;
  const remove=action('Xóa',()=>{if(!busy){gallery.splice(i,1);renderGallery()}},'action del');remove.disabled=busy;
  ops.append(left,right,remove);card.append(img,label,ops);list.append(card);
 }
}
$('imageFile').addEventListener('change',()=>{
 if(busy)return;
 const files=[...$('imageFile').files];$('imageFile').value='';
 if(files.length+gallery.length>8){message('editorError','Tối đa 8 ảnh. Hãy chọn ít ảnh hơn hoặc xóa bớt ảnh.',true);return}
 if(files.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>20*1024*1024)){message('editorError','Chỉ chọn JPG, PNG, WebP không quá 20 MB mỗi ảnh.',true);return}
 gallery.push(...files.map(file=>({file})));message('editorError');renderGallery();
});
function renderVideoMode(){
 const mode=$('videoMode').value;$('videoUploadFields').hidden=mode!=='upload';$('youtubeFields').hidden=mode!=='youtube';
 $('existingVideo').hidden=!uploadedVideo;$('existingVideo').textContent='Đã có video MP4. Chọn file mới nếu muốn thay thế.';
}
$('videoMode').addEventListener('change',renderVideoMode);
function getYoutubeId(value){
 const s=value.trim();if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
 let u;try{u=new URL(s)}catch{throw Error('Vui lòng nhập link YouTube hợp lệ.')}
 if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Vui lòng nhập link YouTube HTTPS.');
 let id='';
 if(u.hostname==='youtu.be')id=u.pathname.split('/')[1];
 else if(['www.youtube.com','youtube.com','m.youtube.com'].includes(u.hostname)){
  if(u.pathname==='/watch')id=u.searchParams.get('v');
  else if(/^\/(shorts|embed|live)\//.test(u.pathname))id=u.pathname.split('/')[2];
 }
 if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))throw Error('Link video YouTube không hợp lệ.');
 return id;
}
async function uploadVideo(file,onProgress=msg=>message('uploadProgress',msg)){
 if(file.size>VIDEO_MAX||file.size<16)throw Error('Video MP4 phải nhỏ hơn hoặc bằng 15 MB.');
 if(file.type!=='video/mp4'&&!file.name.toLowerCase().endsWith('.mp4'))throw Error('Chỉ nhận file MP4.');
 const id=crypto.randomUUID(),parts=Math.ceil(file.size/VIDEO_CHUNK);
 for(let i=0;i<parts;i++){
  onProgress('Đang tải video: '+Math.round(i/parts*100)+'%');
  await api('/api/video-upload?id='+id+'&size='+file.size+'&part='+i,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file.slice(i*VIDEO_CHUNK,(i+1)*VIDEO_CHUNK)});
 }
 onProgress('Đang hoàn tất video…');
 const r=await api('/api/video-upload?id='+id+'&size='+file.size+'&finish=1',{method:'POST'});return r.video;
}

function closeEditor(){if(!busy)editor.close()}
$('closeEditor').addEventListener('click',closeEditor);$('cancelEditor').addEventListener('click',closeEditor);
editor.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
editor.addEventListener('close',()=>{clearGalleryDrag();releaseGalleryUrls();gallery=[];uploadedVideo='';$('galleryEditor').replaceChildren();$('videoFile').value='';message('uploadProgress')});
async function upload(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Chỉ nhận JPG, PNG hoặc WebP.');
 if(file.size>20*1024*1024)throw Error('Ảnh gốc quá 20 MB. Vui lòng chọn ảnh nhỏ hơn.');
 let body=file;
 if(file.size>2*1024*1024){
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  body=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.85));
  if(!body||body.size>2*1024*1024)throw Error('Ảnh sau khi nén vẫn quá 2 MB. Vui lòng dùng ảnh nhỏ hơn.');
 }
 const r=await api('/api/upload',{method:'POST',headers:{'Content-Type':body.type},body});return r.image;
}
$('editForm').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;message('editorError');
 const existing=catalog.products.find(p=>p.id===editingId);
 const duplicate=v6Duplicate($('affiliate').value,existing);if(duplicate){message('editorError','ASIN đã có trong SKU '+duplicate.id+'. Vui lòng sửa sản phẩm đó hoặc dùng ASIN khác.',true);return}
 if(!gallery.length){message('editorError','Vui lòng chọn ít nhất 1 ảnh sản phẩm.',true);return}
 let video='',youtubeId='';
 const mode=$('videoMode').value,vfile=$('videoFile').files[0];
 try{
  if(mode==='youtube')youtubeId=getYoutubeId($('youtubeReview').value);
  if(mode==='upload'&&!vfile&&!uploadedVideo)throw Error('Vui lòng chọn video MP4.');
  if(mode==='upload'&&vfile&&(vfile.size>VIDEO_MAX||vfile.size<16))throw Error('Video MP4 tối đa 15 MB.');
 }catch(err){message('editorError',err.message,true);return}

 setBusy(true);$('saveProduct').textContent='Đang lưu…';
 try{
  for(let i=0;i<gallery.length;i++){if(gallery[i].file){message('uploadProgress','Đang tải ảnh '+(i+1)+' / '+gallery.length+'…');gallery[i]={path:await upload(gallery[i].file)}}}
  const images=gallery.map(g=>g.path);
  if(mode==='upload'){
   if(vfile){uploadedVideo=await uploadVideo(vfile);$('videoFile').value=''}
   video=uploadedVideo;
  }
  message('uploadProgress','Đang lưu dữ liệu sản phẩm…');
  const item={...(existing||{}),...v6Fields(existing),id:existing?.id||crypto.randomUUID(),name:$('name').value.trim(),category:$('category').value.trim(),description:$('description').value.trim(),details:$('details').value.trim(),affiliateUrl:$('affiliate').value.trim(),query:$('query').value.trim(),image:images[0],images,video,youtubeId,alt:$('alt').value.trim(),enabled:$('enabled').checked};
  const next=structuredClone(catalog);
  const idx=next.products.findIndex(p=>p.id===item.id);
  if(idx>=0) next.products[idx]=item;else next.products.unshift(item);
  await save(next);
  editor.close();message('notice',existing?'Đã lưu thay đổi sản phẩm.':'Đã thêm sản phẩm mới.');
 }catch(e){message('editorError',e.message,true)}
 finally{$('saveProduct').textContent='Lưu sản phẩm';setBusy(false);message('uploadProgress');if(editor.open){renderGallery();renderVideoMode()}renderProducts()}
});
function syncSettings(){
 const s=catalog.settings;$('tracking').value=s.trackingId||'';$('youtube').value=s.youtube||'';$('facebook').value=s.facebook||'';
 for(const k of imageKeys){$(k+'File').value='';preview(k+'File',k+'Preview',s[k])}
 settingsDirty=false;
}
for(const k of imageKeys)$(k+'File').addEventListener('change',()=>preview(k+'File',k+'Preview',catalog.settings[k]));
$('settingsForm').addEventListener('input',()=>{settingsDirty=true});
$('settingsForm').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;setBusy(true);$('saveSettings').textContent='Đang lưu…';message('notice');
 try{
  const next=structuredClone(catalog);
  for(const k of imageKeys){const file=$(k+'File').files[0];if(file)next.settings[k]=await upload(file)}
  next.settings.trackingId=$('tracking').value.trim();next.settings.youtube=$('youtube').value.trim();next.settings.facebook=$('facebook').value.trim();
  await save(next);syncSettings();message('notice','Đã lưu cài đặt website.');
 }catch(e){message('notice',e.message,true)}
 finally{$('saveSettings').textContent='Lưu cài đặt';setBusy(false);renderProducts()}
});
$('export').addEventListener('click',()=>{
 const blob=new Blob([JSON.stringify(catalog,null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=u;a.download='trucker-gear-catalog-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
});
window.addEventListener('beforeunload',e=>{if(settingsDirty||editor.open||$('articleEditor').open||$('bulkDialog')?.open){e.preventDefault();e.returnValue=''}});


$('category').addEventListener('input',v6FillSubcats);
$('affiliate').addEventListener('input',v6AsinPreview);
const v6Dialog=$('v6Stats');let v6Stats={items:[],total:0};
function v6StatsRender(){
 $('v6TotalClicks').textContent=v6Stats.total||0;
 const rows=v6Stats.items.slice().sort((a,b)=>b.count-a.count).map(x=>{const tr=document.createElement('tr');tr.append(text('td',x.name),text('td',String(x.count||0)));return tr});
 $('v6StatRows').replaceChildren(...rows)
}

$('v6StatsOpen').addEventListener('click',()=>{let counts=new Map();try{counts=new Map(JSON.parse(sessionStorage.getItem('tg61-clicks')||'[]'))}catch{} v6Stats.items=catalog.products.map(p=>({name:p.name,count:counts.get(p.id)||0}));v6Stats.total=v6Stats.items.reduce((n,p)=>n+p.count,0);v6StatsRender();v6Dialog.showModal()});
$('v6StatsClose').onclick=$('v6StatsDone').onclick=()=>v6Dialog.close();


let catDraft=[],catProducts=[];
const catDialog=$('v61Cats');
let draggedCategory;
function sortableCategory(node,list,index){
 node.draggable=true;
 node.addEventListener('dragstart',event=>{
  event.stopPropagation();
  draggedCategory={list,index};
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',String(index));
 });
 node.addEventListener('dragover',event=>{
  if(draggedCategory?.list!==list)return;
  event.stopPropagation();
  event.preventDefault();
 });
 node.addEventListener('drop',event=>{
  if(draggedCategory?.list!==list)return;
  event.stopPropagation(); event.preventDefault();
  const [entry]=list.splice(draggedCategory.index,1);
  list.splice(index,0,entry);
  draggedCategory=null;catRender();
 });
 node.addEventListener('dragend',()=>{draggedCategory=null});
}
function catRender(){const root=$('v61CatRows');root.replaceChildren();const btn=(label,fn)=>{const b=text('button',label);b.type='button';b.onclick=fn;return b};const move=(arr,i,d)=>{if(i+d>=0&&i+d<arr.length){[arr[i],arr[i+d]]=[arr[i+d],arr[i]];catRender()}};
function rename(old,arr,i,parent){const n=prompt('Tên mới',old)?.trim();if(!n||n.length>(parent?70:50)||arr.some((x,j)=>j!==i&&(parent?x:x.name).toLowerCase()===n.toLowerCase()))return;if(parent){for(const p of catProducts)if(TG6.categoryOf(p)===parent.name&&TG6.inferSub(p)===old)p.subcategory=n;arr[i]=n}else{for(const p of catProducts)if(TG6.categoryOf(p)===old)p.category=n;arr[i].name=n}catRender()}
catDraft.forEach((c,i)=>{const box=document.createElement('section');box.style.cssText='border:1px solid #ccc;padding:12px;margin:10px 0';sortableCategory(box,catDraft,i);box.append(text('strong',c.name),btn('↑',()=>move(catDraft,i,-1)),btn('↓',()=>move(catDraft,i,1)),btn('Sửa',()=>rename(c.name,catDraft,i,null)),btn('Xóa',()=>{if(catProducts.some(p=>TG6.categoryOf(p)===c.name))return alert('Danh mục đang có sản phẩm');catDraft.splice(i,1);catRender()}));c.subs.forEach((s,j)=>{const row=document.createElement('div');row.style.cssText='padding:5px 0 5px 20px';sortableCategory(row,c.subs,j);row.append(text('span',s+' '),btn('↑',()=>move(c.subs,j,-1)),btn('↓',()=>move(c.subs,j,1)),btn('Sửa',()=>rename(s,c.subs,j,c)),btn('Xóa',()=>{if(catProducts.some(p=>TG6.categoryOf(p)===c.name&&TG6.inferSub(p)===s))return alert('Danh mục con đang có sản phẩm');c.subs.splice(j,1);catRender()}));box.append(row)});box.append(btn('+ Danh mục con',()=>{const n=prompt('Tên danh mục con')?.trim();if(n&&n.length<=70&&!c.subs.some(s=>s.toLowerCase()===n.toLowerCase())){c.subs.push(n);catRender()}}));root.append(box)})}
$('v61CatsOpen').onclick=()=>{if(busy||!catalog)return;catProducts=structuredClone(catalog.products);catDraft=Object.entries(catalog.settings.taxonomy||TG6.TAXONOMY).map(([name,subs])=>({name,subs:[...subs]}));for(const p of catProducts){const name=TG6.categoryOf(p),sub=TG6.inferSub(p);let c=catDraft.find(c=>c.name===name);if(!c){c={name,subs:[]};catDraft.push(c)}if(!c.subs.includes(sub))c.subs.push(sub)}catRender();catDialog.showModal()};
$('v61AddCat').onclick=()=>{const n=prompt('Tên danh mục chính')?.trim();if(n&&n.length<=50&&!catDraft.some(c=>c.name.toLowerCase()===n.toLowerCase())){catDraft.push({name:n,subs:[]});catRender()}};
$('v61CancelCats').onclick=()=>catDialog.close();$('v61SaveCats').onclick=async()=>{if(busy)return;setBusy(true);try{const next=structuredClone(catalog);next.products=catProducts;next.settings.taxonomy=Object.fromEntries(catDraft.map(c=>[c.name,c.subs]));await save(next);catDialog.close()}catch(e){$('v61CatError').textContent=e.message}finally{setBusy(false)}};


document.addEventListener('DOMContentLoaded',async()=>{
 setBusy(true);
 try{
  await api('/api/admin-session');
  await getCatalog();showDashboard(true);switchTab('products');
 }catch(error){if(error.status!==401)message('loginError',error.message,true)}
 finally{setBusy(false)}
});
