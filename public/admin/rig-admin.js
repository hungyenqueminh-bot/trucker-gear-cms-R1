'use strict';
// Shares the authenticated API helper and image upload routine with admin.js.
let rigArticles=null,rigRevision='',articleEditingId=null,articleCover='';
const articleEditor=$('articleEditor');
function resetRigArticles(){rigArticles=null;rigRevision='';articleEditingId=null;articleCover='';$('articleRows').replaceChildren();$('articleForm').reset();$('articleCoverPreview').removeAttribute('src')}
async function getRigArticles(){
 const r=await api('/api/articles?admin=1');rigArticles=r.articles;rigRevision=r.revision;renderRigArticles();
}
async function loadRigArticles(){
 if(busy||rigArticles!==null)return;
 setBusy(true);$('articleEmpty').hidden=false;$('articleEmpty').textContent='Đang tải bài viết…';message('notice');
 try{await getRigArticles();message('notice','Đã tải danh sách bài viết.')}
 catch(e){message('notice',e.message,true);$('articleEmpty').textContent='Không tải được bài viết. Bấm Tải dữ liệu mới để thử lại.'}
 finally{setBusy(false);renderRigArticles()}
}
function renderRigArticles(){
 if(!rigArticles)return;
 const list=rigArticles,filter=$('articleFilter'),old=filter.value,cats=[...new Set(list.map(a=>a.brand))].sort();
 $('articleTotal').textContent=list.length;$('articlePublished').textContent=list.filter(a=>a.enabled).length;$('articleDrafts').textContent=list.filter(a=>!a.enabled).length;
 filter.replaceChildren(new Option('Tất cả hãng xe',''),...cats.map(c=>new Option(c,c)));filter.value=cats.includes(old)?old:'';
 const term=$('articleSearch').value.trim().toLowerCase();
 const shown=list.filter(a=>(!filter.value||a.brand===filter.value)&&[a.title,a.brand,a.model,a.excerpt].join(' ').toLowerCase().includes(term));
 const rows=$('articleRows');rows.replaceChildren();$('articleEmpty').hidden=shown.length!==0;$('articleEmpty').textContent='Không có bài viết phù hợp.';
 for(const a of shown){
  const tr=document.createElement('tr'),name=document.createElement('td'),wrap=document.createElement('div');wrap.className='product-name';
  const img=document.createElement('img');img.src=a.image;img.alt=a.alt||a.title;img.className='thumb article-thumb';img.loading='lazy';
  const info=document.createElement('div');info.append(text('strong',a.title),text('small',a.model||a.excerpt.slice(0,80)));wrap.append(img,info);name.append(wrap);
  const brand=text('td',a.brand),state=document.createElement('td');state.append(text('span',a.enabled?'Đang hiện':'Bản nháp','pill'+(a.enabled?'':' off')));
  const ops=document.createElement('td'),buttons=document.createElement('div');buttons.className='actions';
  if(a.enabled){const link=text('a','Xem','action');link.href='../article.html?id='+encodeURIComponent(a.id);link.target='_blank';link.rel='noopener';buttons.append(link)}
  buttons.append(action('Sửa',()=>openArticle(a)),action(a.enabled?'Ẩn':'Đăng',()=>mutateArticle(next=>{const n=next.find(x=>x.id===a.id);n.enabled=!n.enabled},'Đã cập nhật trạng thái bài viết.')),action('Xóa',()=>{if(confirm('Xóa bài viết “'+a.title+'”?'))mutateArticle(next=>next.splice(next.findIndex(x=>x.id===a.id),1),'Đã xóa bài viết.')},'action del'));
  const i=list.indexOf(a),up=action('↑',()=>moveArticle(a.id,-1),'action','Chuyển lên'),down=action('↓',()=>moveArticle(a.id,1),'action','Chuyển xuống');up.disabled=i===0;down.disabled=i===list.length-1;buttons.append(up,down);ops.append(buttons);
  tr.append(name,brand,state,ops);rows.append(tr);
 }
}
function moveArticle(id,by){return mutateArticle(next=>{const i=next.findIndex(a=>a.id===id),j=i+by;if(i>=0&&j>=0&&j<next.length)[next[i],next[j]]=[next[j],next[i]]},'Đã đổi thứ tự bài viết.')}
async function saveRigArticles(next){
 const r=await api('/api/articles',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({articles:next,revision:rigRevision})});
 rigArticles=r.articles;rigRevision=r.revision;renderRigArticles();
}
async function mutateArticle(fn,success){
 if(busy||!rigArticles)return;const next=structuredClone(rigArticles);fn(next);setBusy(true);message('notice');
 try{await saveRigArticles(next);message('notice',success)}
 catch(e){message('notice',e.message,true)}finally{setBusy(false);renderRigArticles()}
}
function articleCount(){$('articleCharCount').textContent=$('articleBody').value.length.toLocaleString('vi-VN')+' / 16.000'}
function openArticle(a=null){
 if(busy||!rigArticles)return;
 articleEditingId=a?.id||null;articleCover=a?.image||'';$('articleForm').reset();message('articleError');
 $('articleEditorTitle').textContent=a?'Sửa bài viết':'Thêm bài viết';
 $('articleTitle').value=a?.title||'';$('articleBrand').value=a?.brand||'';$('articleModel').value=a?.model||'';
 $('articleExcerpt').value=a?.excerpt||'';$('articleBody').value=a?.body||'';$('articleAlt').value=a?.alt||'';
 $('articleSources').value=(a?.sources||[]).map(s=>s.label?s.label+' | '+s.url:s.url).join('\n');
 $('articleAffiliate').value=a?.affiliateUrl||'';$('articleAffiliateLabel').value=a?.affiliateLabel||'';$('articleEnabled').checked=a?.enabled??false;
 const brands=[...new Set(['Peterbilt','Kenworth','Freightliner','Mack','Western Star','International','Volvo','Trucking culture',...rigArticles.map(x=>x.brand)])];$('articleBrands').replaceChildren(...brands.map(b=>new Option(b,b)));
 preview('articleCoverFile','articleCoverPreview',articleCover);articleCount();articleEditor.showModal();
}
function coverSelection(){preview('articleCoverFile','articleCoverPreview',$('articleCoverPreset').value||articleCover)}
$('articleCoverFile').addEventListener('change',coverSelection);
$('articleCoverPreset').addEventListener('change',()=>{$('articleCoverFile').value='';coverSelection()});
$('articleBody').addEventListener('input',articleCount);
$('articleSearch').addEventListener('input',renderRigArticles);$('articleFilter').addEventListener('change',renderRigArticles);
$('addArticle').addEventListener('click',()=>openArticle());
$('closeArticle').addEventListener('click',()=>{if(!busy)articleEditor.close()});
$('cancelArticle').addEventListener('click',()=>{if(!busy)articleEditor.close()});
articleEditor.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
articleEditor.addEventListener('close',()=>{const u=previewUrls.get('articleCoverPreview');if(u)URL.revokeObjectURL(u);previewUrls.delete('articleCoverPreview');$('articleCoverPreview').removeAttribute('src');$('articleCoverFile').value='';articleCover=''});
function parseArticleSources(){
 const lines=$('articleSources').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(lines.length>5)throw Error('Tối đa 5 nguồn tham khảo.');
 return lines.map(line=>{
  const separator=line.indexOf('|'),label=separator>=0?line.slice(0,separator).trim():'',url=separator>=0?line.slice(separator+1).trim():line;
  let u;try{u=new URL(url)}catch{throw Error('Nguồn tham khảo không phải đường dẫn hợp lệ: '+url.slice(0,60))}
  if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Nguồn tham khảo phải là link HTTPS.');
  return {label,url:u.href};
 });
}
$('articleForm').addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!rigArticles)return;message('articleError');let sources;
 try{sources=parseArticleSources()}catch(err){message('articleError',err.message,true);return}
 const old=rigArticles.find(a=>a.id===articleEditingId),file=$('articleCoverFile').files[0],preset=$('articleCoverPreset').value;
 if(!file&&!preset&&!articleCover){message('articleError','Vui lòng chọn ảnh bìa bài viết.',true);return}
 setBusy(true);$('saveArticle').textContent='Đang lưu…';
 try{
  if(file){articleCover=await upload(file);$('articleCoverFile').value='';$('articleCoverPreset').value=''}
  else if(preset)articleCover=preset;
  const title=$('articleTitle').value.trim();
  const slug=title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48)||'story';
  const id=old?.id||slug+'-'+crypto.randomUUID().slice(0,8);
  const item={id,title,brand:$('articleBrand').value.trim(),model:$('articleModel').value.trim(),excerpt:$('articleExcerpt').value.trim(),body:$('articleBody').value.trim(),
   image:articleCover,alt:$('articleAlt').value.trim(),enabled:$('articleEnabled').checked,sources,affiliateUrl:$('articleAffiliate').value.trim(),affiliateLabel:$('articleAffiliateLabel').value.trim()};
  const next=structuredClone(rigArticles),idx=next.findIndex(a=>a.id===id);if(idx>=0)next[idx]=item;else next.unshift(item);
  await saveRigArticles(next);articleEditor.close();message('notice',item.enabled?'Đã lưu và xuất bản bài viết.':'Đã lưu bản nháp.');
 }catch(err){message('articleError',err.message,true)}
 finally{setBusy(false);$('saveArticle').textContent='Lưu bài viết';renderRigArticles();if(articleEditor.open)coverSelection()}
});
$('exportArticles').addEventListener('click',()=>{
 if(!rigArticles||busy)return;
 const blob=new Blob([JSON.stringify(rigArticles,null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=u;a.download='trucker-gear-articles-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
});
