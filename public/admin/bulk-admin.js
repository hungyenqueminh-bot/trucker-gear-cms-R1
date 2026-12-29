import {openZip,readWorkbook,indexMedia,buildPlan,applyBatch,MB} from './bulk-core.js';
const dialog=$('bulkDialog');
let rows=null,zip=null,plan=[],reviewed=false,imported=0;
const mime=name=>/\.png$/i.test(name)?'image/png':/\.webp$/i.test(name)?'image/webp':'image/jpeg';
function syncButton(){
 const ready=plan.filter(p=>p.status==='ready').length;
 $('bulkImport').disabled=busy||!reviewed||ready===0;
 $('bulkImport').textContent=ready&&reviewed?'Nhập '+ready+' sản phẩm':'Nhập sản phẩm';
 $('bulkFooterHint').textContent=reviewed?ready+' sản phẩm hợp lệ sẽ được lưu.':imported?imported+' sản phẩm đã lưu.':'Chưa kiểm tra dữ liệu.';
}
function resetReview(){
 reviewed=false;rows=null;zip=null;plan=[];imported=0;
 $('bulkReviewHint').textContent='Chỉ các dòng hợp lệ mới được nhập. Kiểm tra trạng thái hiển thị và cảnh báo trước khi xác nhận.';
 $('bulkRows').replaceChildren();$('bulkSummary').hidden=true;$('bulkProgress').hidden=true;message('bulkMessage');syncButton();
}
function showPlan(){
 const body=$('bulkRows');body.replaceChildren();
 const counts={add:0,update:0,skip:0,error:0};
 for(const p of plan){
  if(p.status==='ready'||p.status==='saved')counts[p.type]++;else if(p.status==='skip'||p.status==='error')counts[p.status]++;
  const tr=document.createElement('tr');
  const sku=text('td','Dòng '+p.number);sku.append(text('small',p.item.id||'—'));
  const name=document.createElement('td');name.append(text('strong',p.item.name||'(Chưa có tên)'),text('small',p.item.category||'—'),text('small',p.item.enabled?'Hiển thị':'Ẩn / bản nháp'));
  const media=document.createElement('td');
  media.append(text('strong',p.keepImages?'Giữ ảnh hiện tại':p.images.length+' ảnh'));
  if(p.images[0])media.append(text('small','Bìa: '+p.images[0].filename));
  if(p.item.youtubeId)media.append(text('small','YouTube'));else if(p.video)media.append(text('small',p.video.filename));
  const state=document.createElement('td');
  const label=p.status==='ready'?(p.type==='add'?'Thêm mới':'Cập nhật'):p.status==='skip'?'Bỏ qua':p.status==='saved'?'Đã lưu':p.status==='uploading'?'Đang tải…':p.status==='pending'?'Chưa lưu':'Có lỗi';
  const css=p.status==='error'?'row-error':p.status==='skip'?'row-skip':p.status==='saved'?'row-success':p.type==='update'?'row-update':'';
  state.append(text('strong',label,css));
  if(p.note)state.append(text('small',p.note,css));
  if(p.status!=='skip')for(const err of p.errors)state.append(text('small',err,'row-error'));
  for(const warning of p.warnings)state.append(text('small',warning));
  tr.append(sku,name,media,state);body.append(tr);
 }
 $('bulkAdds').textContent=counts.add;$('bulkUpdates').textContent=counts.update;$('bulkSkipped').textContent=counts.skip;$('bulkErrors').textContent=counts.error;
 $('bulkSummary').hidden=false;syncButton();
}
function progress(percent,msg){
 $('bulkProgress').hidden=false;$('bulkProgressBar').value=percent;$('bulkProgressText').textContent=msg;
}
function lock(value){
 setBusy(value);
 if(!value){renderProducts();syncButton()}
}
$('bulkOpen').addEventListener('click',()=>{
 if(busy||!catalog)return;
 $('bulkExcel').value='';$('bulkZip').value='';$('bulkUpdate').checked=false;resetReview();dialog.showModal();
});
function close(){if(!busy)dialog.close()}
$('bulkClose').addEventListener('click',close);$('bulkCancel').addEventListener('click',close);
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
dialog.addEventListener('close',resetReview);
for(const id of ['bulkExcel','bulkZip','bulkUpdate'])$(id).addEventListener('change',resetReview);
$('bulkPreview').addEventListener('click',async()=>{
 if(busy)return;
 const excel=$('bulkExcel').files[0],mediaFile=$('bulkZip').files[0];
 if(!excel||!excel.name.toLowerCase().endsWith('.xlsx')){message('bulkMessage','Chọn file Excel .xlsx trước.',true);return}
 if(mediaFile&&!mediaFile.name.toLowerCase().endsWith('.zip')){message('bulkMessage','Chỉ nhận file ZIP.',true);return}
 resetReview();lock(true);$('bulkPreview').textContent='Đang kiểm tra…';
 try{
  rows=await readWorkbook(excel);
  zip=mediaFile?await openZip(mediaFile):null;
  // Review against a live snapshot. Never reuse catalog from login when it may be stale.
  await getCatalog();
  plan=buildPlan(rows,indexMedia(zip),catalog.products,{update:$('bulkUpdate').checked,youtubeId:getYoutubeId});
  v6BulkCheck(plan,catalog.products);
  reviewed=true;
  const ready=plan.filter(p=>p.status==='ready').length,skipped=plan.filter(p=>p.status==='skip').length,errors=plan.filter(p=>p.status==='error').length;
  message('bulkMessage',ready+' hợp lệ · '+skipped+' bỏ qua · '+errors+' có lỗi. '+(ready?'Các file sẽ được giải nén và kiểm tra khi nhập.':'Hãy sửa Excel/ZIP rồi kiểm tra lại.'),!ready);
  showPlan();
 }catch(e){message('bulkMessage',e.message||'Không đọc được dữ liệu.',true)}
 finally{$('bulkPreview').textContent='Kiểm tra dữ liệu';lock(false)}
});
const placeholderImages=p=>p.keepImages?(p.existing.images?.length?p.existing.images:[p.existing.image]):p.images.map(()=>'/api/image/'+'a'.repeat(64)+'.webp');
function projected(p){const images=placeholderImages(p);return {...p.item,image:images[0],images,video:p.video?'/api/video/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa.mp4':''}}
async function materialize(p,report){
 const images=[];
 if(p.keepImages)images.push(...placeholderImages(p));
 else for(const [i,entry] of p.images.entries()){
  report('Ảnh '+(i+1)+'/'+p.images.length+' — '+entry.filename);
  const bytes=await zip.read(entry,20*MB),file=new File([bytes],entry.filename,{type:mime(entry.filename)});
  // Decode first to catch a corrupt file early, even if smaller than the compression threshold.
  let bitmap;try{bitmap=await createImageBitmap(file)}catch{throw Error('Ảnh không đọc được: '+entry.filename)}
  bitmap.close();
  images.push(await upload(file));
 }
 let video='';
 if(p.video){const bytes=await zip.read(p.video,15*MB);video=await uploadVideo(new File([bytes],p.video.filename,{type:'video/mp4'}),report)}
 return {...p.item,images,image:images[0],video};
}
$('bulkImport').addEventListener('click',async()=>{
 if(busy||!reviewed)return;
 const ready=plan.filter(p=>p.status==='ready');if(!ready.length)return;
 const updated=ready.filter(p=>p.type==='update').length;
 if(!confirm('Nhập '+ready.length+' sản phẩm hợp lệ ('+updated+' cập nhật)? Các dòng lỗi / bỏ qua không được lưu.'))return;
 // Reject oversized catalog before uploading any assets.
 const estimated=applyBatch(catalog,ready.map(projected));
 if(new TextEncoder().encode(JSON.stringify({catalog:estimated,revision})).length>2*MB-1024){message('bulkMessage','Danh mục vượt giới hạn lưu 2 MB. Hãy rút gọn mô tả hoặc chia danh mục.',true);return}
 lock(true);reviewed=false;imported=0;message('bulkMessage');progress(0,'Chuẩn bị tải ảnh…');
 let active=null,batch=[];
 try{
  await api('/api/admin-session',{method:'POST'});
  // Small, individually committed batches keep function payload and validation work bounded.
  for(let offset=0;offset<ready.length;offset+=5){
   batch=ready.slice(offset,offset+5);const items=[];
   for(const p of batch){
    active=p;
    p.status='uploading';showPlan();
    const report=msg=>progress(Math.floor(imported/ready.length*100),'Sản phẩm '+(offset+items.length+1)+'/'+ready.length+' · '+p.item.name+' · '+msg);
    items.push(await materialize(p,report));
    p.status='pending';p.note='Đã tải file; chờ lưu danh mục.';showPlan();
   }
   active=null;progress(Math.floor(imported/ready.length*100),'Đang lưu nhóm '+(Math.floor(offset/5)+1)+'…');
   await save(applyBatch(catalog,items));
   for(const p of batch){p.status='saved';p.note=p.type==='add'?'Đã thêm mới.':'Đã cập nhật.'}
   imported+=batch.length;showPlan();
   progress(Math.round(imported/ready.length*100),'Đã lưu '+imported+'/'+ready.length+' sản phẩm.');
  }
  message('bulkMessage','Hoàn tất: đã lưu '+imported+' sản phẩm. Các dòng lỗi hoặc bỏ qua không bị thay đổi.');
  message('notice','Đã nhập hàng loạt '+imported+' sản phẩm.');
 }catch(e){
  if(active){active.status='error';active.errors.push(e.message||'Không tải được file.');active.note='Chưa lưu sản phẩm.'}
  for(const p of batch)if(p.status==='uploading'||p.status==='pending'){p.status='pending';p.note='Nhóm chưa xác nhận lưu.'}
  for(const p of ready)if(p.status==='ready'){p.status='pending';p.note='Chưa thực hiện.'}
  message('bulkMessage','Đã xác nhận lưu '+imported+'/'+ready.length+' sản phẩm. '+(e.message||'Có lỗi khi lưu.')+' Hãy bấm Kiểm tra dữ liệu để đọc lại danh mục trước khi thử lại. Các ảnh đã tải có thể còn trong kho.',true);
  progress(Math.floor(imported/ready.length*100),'Đã dừng. Kiểm tra dữ liệu trước khi thử tiếp.');
  message('notice','Nhập hàng loạt đã dừng; đã xác nhận lưu '+imported+' sản phẩm. Kiểm tra lại danh mục.',true);
 }finally{
  reviewed=false;showPlan();$('bulkReviewHint').textContent='Kết quả từng dòng. Nếu muốn nhập tiếp, bấm Kiểm tra dữ liệu để đọc lại danh mục mới nhất.';
  lock(false);
 }
});
