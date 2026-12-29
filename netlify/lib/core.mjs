import {createHash,timingSafeEqual} from 'node:crypto';
import seed from './seed.mjs';
import rigSeed from './rig-seed.mjs';

const SIZE_LIMIT=2*1024*1024;
export const VIDEO_CHUNK=2*1024*1024;
export const VIDEO_MAX=15*1024*1024;
const VIDEO_ID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const VIDEO_PATH=/^\/api\/video\/([a-f0-9-]{36})\.mp4$/;
function videoKey(id){return 'videos/'+id}
function validVideoPath(value){
 if(!value)return '';
 const match=VIDEO_PATH.exec(value);
 if(typeof value!=='string'||!match||!VIDEO_ID.test(match[1]))throw Error('Video tải lên không hợp lệ.');
 return value;
}
function reviewId(value){
 const s=clean(value??'',11);
 if(s&&!/^[A-Za-z0-9_-]{11}$/.test(s))throw Error('Video YouTube không hợp lệ.');
 return s;
}
const IMAGE_PATTERN=/^\/api\/image\/([a-f0-9]{64})\.(jpg|png|webp)$/;
const DEFAULT_IMAGES=new Set(['/assets/hero.webp','/assets/peterbilt.webp','/assets/kenworth.webp',...seed.products.map(p=>p.image)]);
const MIME={'jpg':'image/jpeg','png':'image/png','webp':'image/webp'};
const jsonHeaders={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:jsonHeaders})}
const err=(message,status=400)=>json({error:message},status);
function fingerprint(s){return createHash('sha256').update(s).digest()}
function passwordReady(password){return typeof password==='string' && /^[!-~]{8,24}$/.test(password)}
export function authorize(req,password){
 if(!passwordReady(password))return err('Quản trị chưa được cấu hình. Đặt ADMIN_PASSWORD (8–24 ký tự ASCII, không có khoảng trắng) trong Netlify.',503);
 const token=req.headers.get('authorization')||'';
 if(!token.startsWith('Bearer ') || token.length>31 || !timingSafeEqual(fingerprint(token.slice(7)),fingerprint(password)))return err('Mật khẩu không đúng hoặc phiên đăng nhập đã kết thúc.',401);
 return null;
}
function clean(v,max,required=false){
 if(typeof v!=='string')throw Error('Dữ liệu văn bản không hợp lệ.');
 const s=v.trim();if(s.length>max||(required&&!s))throw Error('Một trường nội dung bị thiếu hoặc quá dài.');return s;
}
function url(value,hosts){
 const s=clean(value,2048);
 if(!s)return '';
 let u;try{u=new URL(s)}catch{throw Error('Đường dẫn HTTPS không hợp lệ.')}
 if(u.protocol!=='https:' || u.username || u.password || u.port || !hosts.includes(u.hostname))throw Error('Tên miền liên kết không được hỗ trợ.');
 return u.href;
}
function imagePath(v){
 if(typeof v!=='string'||(!DEFAULT_IMAGES.has(v)&&!IMAGE_PATTERN.test(v)))throw Error('Hình ảnh chưa được tải lên đúng cách.');
 return v;
}
export function validateCatalog(data){
 if(!data||typeof data!=='object'||!data.settings||!Array.isArray(data.products)||data.products.length>250)throw Error('Danh mục không hợp lệ (tối đa 250 sản phẩm).');
 const s=data.settings;
 const trackingId=clean(s.trackingId??'',64);
 if(trackingId&&!/^[a-zA-Z0-9-]+$/.test(trackingId))throw Error('Tracking ID chỉ được chứa chữ, số và dấu gạch nối.');
 const settings={trackingId,hero:imagePath(s.hero),peterbilt:imagePath(s.peterbilt),kenworth:imagePath(s.kenworth),
  youtube:url(s.youtube??'',['youtube.com','www.youtube.com','youtu.be','m.youtube.com']),
  facebook:url(s.facebook??'',['facebook.com','www.facebook.com','fb.com','m.facebook.com'])};
 if(s.taxonomy!==undefined){
  if(!s.taxonomy||typeof s.taxonomy!=='object'||Array.isArray(s.taxonomy))throw Error('Danh mục không hợp lệ.');
  settings.taxonomy=Object.fromEntries(Object.entries(s.taxonomy).map(([name,subs])=>{
   if(!Array.isArray(subs)||['__proto__','prototype','constructor','all gear'].includes(name.toLowerCase()))throw Error('Tên danh mục không hợp lệ.');
   return [clean(name,50,true),[...new Set(subs.map(value=>clean(value,70,true)))]];
  }));
 }
 const ids=new Set();
 const products=data.products.map(p=>{
  if(!p||typeof p!=='object')throw Error('Sản phẩm không hợp lệ.');
  const id=clean(p.id,80,true);
  if(!/^[a-zA-Z0-9-]+$/.test(id)||ids.has(id))throw Error('Mã sản phẩm trùng hoặc không hợp lệ.');
  ids.add(id);
  const name=clean(p.name,120,true);
  const category=clean(p.category,50,true);
  if(category.toLowerCase()==='all gear')throw Error('All gear là danh mục hệ thống, vui lòng chọn tên khác.');
  const images=p.images===undefined?[imagePath(p.image)]:p.images;
  if(!Array.isArray(images)||images.length<1||images.length>8)throw Error('Mỗi sản phẩm cần 1–8 ảnh.');
  const gallery=images.map(imagePath);
  const video=validVideoPath(p.video??''),youtubeId=reviewId(p.youtubeId);
  if(video&&youtubeId)throw Error('Chỉ chọn một video review.');
  const extra={};
  for(const [key,max] of Object.entries({brand:70,subcategory:70,shortTitle:120,keyFeatures:1500,specs:1800,bestFor:500,compatibility:500,createdAt:64})){
   if(p[key]!==undefined)extra[key]=clean(p[key],max);
  }
  if(p.featured!==undefined)extra.featured=p.featured===true;
  if(p.price!=null&&p.price!==''){
   if(typeof p.price!=='number'||!Number.isFinite(p.price)||p.price<0)throw Error('Giá USD không hợp lệ.');
   extra.price=p.price;
  }
  return {...extra,id,name,category,description:clean(p.description,700,true),details:clean(p.details??'',5000),query:clean(p.query??'',200)||name,
   affiliateUrl:url(p.affiliateUrl??'',['amazon.com','www.amazon.com','amzn.to','a.co']),
   image:gallery[0],images:gallery,video,youtubeId,alt:clean(p.alt??'',200)||name,enabled:p.enabled!==false};
 });
 return {settings,products};
}
function publicData(catalog){return{settings:catalog.settings,products:catalog.products.filter(p=>p.enabled)}}
async function snapshot(store){
 const entry=await store.getWithMetadata('catalog',{type:'json',consistency:'strong'});
 return entry?{catalog:entry.data,revision:entry.etag}:{catalog:structuredClone(seed),revision:'seed'};
}
export async function catalogHandler(req,store,password){
 const method=req.method;
 const isAdmin=new URL(req.url).searchParams.get('admin')==='1';
 if(method==='GET'){
  if(isAdmin){const denied=authorize(req,password);if(denied)return denied;}
  const s=await snapshot(store);
  return json(isAdmin?s:publicData(s.catalog));
 }
 if(method!=='PUT')return err('Method not allowed',405);
 const denied=authorize(req,password);if(denied)return denied;
 if(!req.headers.get('content-type')?.startsWith('application/json'))return err('Dữ liệu phải là JSON.',415);
 if(Number(req.headers.get('content-length')||0)>2*1024*1024)return err('Danh mục quá lớn.',413);
 let body;
 try{
  const raw=await req.text();if(Buffer.byteLength(raw)>2*1024*1024)return err('Danh mục quá lớn.',413);
  body=JSON.parse(raw);
 }catch{return err('Dữ liệu JSON không hợp lệ.')}
 const current=await snapshot(store);
 if(!body||body.revision!==current.revision)return err('Dữ liệu đã thay đổi ở nơi khác. Hãy tải lại trang trước khi lưu.',409);
 let catalog;try{catalog=validateCatalog(body.catalog)}catch(e){return err(e.message)}
 // Existing references were already committed; re-check newly introduced
 // references in bounded parallel groups. Keeps bulk writes proportional to
 // the imported batch size rather than the entire historical catalog.
 const imageRefs=c=>new Set([c.settings.hero,c.settings.peterbilt,c.settings.kenworth,...c.products.flatMap(p=>p.images??[p.image])]);
 const previousImages=imageRefs(current.catalog),previousVideos=new Set(current.catalog.products.map(p=>p.video).filter(Boolean));
 const checks=[];
 for(const img of imageRefs(catalog)){
  const match=IMAGE_PATTERN.exec(img);
  if(match&&!previousImages.has(img))checks.push(async()=>await store.getMetadata('images/'+match[1]+'.'+match[2],{consistency:'strong'})?null:'Một ảnh tải lên không còn tồn tại.');
 }
 for(const p of catalog.products){
  if(p.video&&!previousVideos.has(p.video)){const id=VIDEO_PATH.exec(p.video)[1];checks.push(async()=>await store.get(videoKey(id)+'/manifest',{type:'json',consistency:'strong'})?null:'Một video tải lên chưa hoàn tất.');}
 }
 for(let i=0;i<checks.length;i+=12){
  const problems=await Promise.all(checks.slice(i,i+12).map(check=>check()));
  const problem=problems.find(Boolean);if(problem)return err(problem);
 }
 const condition=current.revision==='seed'?{onlyIfNew:true}:{onlyIfMatch:current.revision};
 const result=await store.setJSON('catalog',catalog,condition);
 if(!result.modified)return err('Dữ liệu vừa thay đổi. Hãy tải lại và thử lại.',409);
 // Read the authoritative revision after a conditional write.
 return json(await snapshot(store));
}
function detectImage(bytes){
 if(bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217)return 'jpg';
 if(bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR')return 'png';
 if(bytes.length>=16&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return 'webp';
 return null;
}
export async function uploadHandler(req,store,password){
 if(req.method!=='POST')return err('Method not allowed',405);
 const denied=authorize(req,password);if(denied)return denied;
 if(Number(req.headers.get('content-length')||0)>SIZE_LIMIT)return err('Ảnh quá 2 MB.',413);
 const bytes=Buffer.from(await req.arrayBuffer());
 if(!bytes.length||bytes.length>SIZE_LIMIT)return err('Ảnh phải nhỏ hơn 2 MB.',413);
 const ext=detectImage(bytes);
 if(!ext||req.headers.get('content-type')?.split(';')[0]!==MIME[ext])return err('Chỉ nhận ảnh JPG, PNG hoặc WebP hợp lệ.',415);
 const id=createHash('sha256').update(bytes).digest('hex')+'.'+ext;
 const key='images/'+id;
 await store.set(key,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),{onlyIfNew:true});
 return json({image:'/api/image/'+id},201);
}
export async function imageHandler(req,store,id){
 if(req.method!=='GET'&&req.method!=='HEAD')return err('Method not allowed',405);
 const match=IMAGE_PATTERN.exec('/api/image/'+id);
 if(!match)return err('Image not found',404);
 const blob=await store.get('images/'+id,{type:'arrayBuffer',consistency:'strong'});
 if(!blob)return err('Image not found',404);
 return new Response(req.method==='HEAD'?null:blob,{headers:{'Content-Type':MIME[match[2]],'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'}});
}
export function failure(e){console.error('Trucker Gear storage request failed:',e?.message||'Unknown error');return err('Máy chủ lưu trữ đang gặp sự cố. Vui lòng thử lại.',503)}

// Upload review MP4 in small immutable chunks, below the Functions request limit.
export async function videoUploadHandler(req,store,password){
 if(req.method!=='POST')return err('Method not allowed',405);
 const denied=authorize(req,password);if(denied)return denied;
 const q=new URL(req.url).searchParams,id=q.get('id')||'';
 if(!VIDEO_ID.test(id))return err('Mã video không hợp lệ.');
 const total=Number(q.get('size')),count=Math.ceil(total/VIDEO_CHUNK);
 if(!Number.isSafeInteger(total)||total<16||total>VIDEO_MAX)return err('Video MP4 tối đa 15 MB.',413);
 const key=videoKey(id),manifest=key+'/manifest';
 if(await store.getMetadata(manifest,{consistency:'strong'}))return err('Video đã hoàn tất.',409);
 if(q.get('finish')==='1'){
  for(let i=0;i<count;i++){
   const part=await store.getMetadata(key+'/'+i,{consistency:'strong'});
   if(!part||part.metadata?.size!==Math.min(VIDEO_CHUNK,total-i*VIDEO_CHUNK)||part.metadata.total!==total)return err('Video chưa tải lên đầy đủ.');
  }
  await store.setJSON(manifest,{total,count},{onlyIfNew:true});
  return json({video:'/api/video/'+id+'.mp4'},201);
 }
 const index=Number(q.get('part'));
 if(q.get('part')===null||!Number.isSafeInteger(index)||index<0||index>=count)return err('Phần video không hợp lệ.');
 const expected=Math.min(VIDEO_CHUNK,total-index*VIDEO_CHUNK);
 if(Number(req.headers.get('content-length')||0)>VIDEO_CHUNK)return err('Phần video quá lớn.',413);
 if(req.headers.get('content-type')!=='application/octet-stream')return err('Định dạng tải video không hợp lệ.',415);
 const bytes=Buffer.from(await req.arrayBuffer());
 if(bytes.length!==expected)return err('Phần video không đầy đủ.');
 if(index===0&&(bytes.length<16||bytes.toString('ascii',4,8)!=='ftyp'))return err('Chỉ hỗ trợ file MP4 hợp lệ.',415);
 const result=await store.set(key+'/'+index,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),{onlyIfNew:true,metadata:{size:bytes.length,total}});
 if(!result.modified){
  const previous=await store.get(key+'/'+index,{type:'arrayBuffer',consistency:'strong'});
  if(!previous||!Buffer.from(previous).equals(bytes))return err('Phần video đã tồn tại với dữ liệu khác.',409);
 }
 return json({ok:true});
}

export async function videoHandler(req,store,id){
 if(req.method!=='GET'&&req.method!=='HEAD')return err('Method not allowed',405);
 if(!id.endsWith('.mp4')||!VIDEO_ID.test(id.slice(0,-4)))return err('Video not found',404);
 const key=videoKey(id.slice(0,-4));
 const manifest=await store.get(key+'/manifest',{type:'json',consistency:'strong'});
 if(!manifest)return err('Video not found',404);
 const {total}=manifest;
 const headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'public, max-age=86400, immutable','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'};
 let start=0,end=total-1,status=200;
 const range=req.headers.get('range');
 if(range&&req.method!=='HEAD'){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);
  if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
  if(m[1]){start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}
  else {start=Math.max(0,total-Number(m[2]));}
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=total||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
  // Cap each ranged response to 2 MB, so seeking works within the buffered response limit.
  end=Math.min(end,start+VIDEO_CHUNK-1);status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+total;
 }
 headers['Content-Length']=String(end-start+1);
 if(req.method==='HEAD')return new Response(null,{headers});
 let index=Math.floor(start/VIDEO_CHUNK);const last=Math.floor(end/VIDEO_CHUNK);
 const stream=new ReadableStream({async pull(controller){
  if(index>last){controller.close();return}
  try{
   const data=await store.get(key+'/'+index,{type:'arrayBuffer',consistency:'strong'});
   if(!data)throw Error('Video part missing');
   const offset=index*VIDEO_CHUNK,from=Math.max(0,start-offset),to=Math.min(data.byteLength,end-offset+1);
   controller.enqueue(new Uint8Array(data,from,to-from));index++;
  }catch(e){controller.error(e)}
 }});
 return new Response(stream,{status,headers});
}

// Articles are stored separately from the product catalog, so product-only
// editors and earlier versions cannot erase editorial content.
const ARTICLES_KEY='rig-articles-v1';
function articleLink(value){
 const s=clean(value,2048,true);let u;
 try{u=new URL(s)}catch{throw Error('Đường dẫn nguồn không hợp lệ.')}
 if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Chỉ dùng đường dẫn HTTPS hợp lệ.');
 return u.href;
}
export function validateArticles(list){
 if(!Array.isArray(list)||list.length>100)throw Error('Danh sách bài viết không hợp lệ (tối đa 100 bài).');
 const ids=new Set();
 return list.map(a=>{
  if(!a||typeof a!=='object')throw Error('Bài viết không hợp lệ.');
  const id=clean(a.id,80,true),title=clean(a.title,180,true);
  if(!/^[a-zA-Z0-9-]+$/.test(id)||ids.has(id))throw Error('Mã bài viết không hợp lệ hoặc bị trùng.');
  ids.add(id);
  const brand=clean(a.brand,60,true);
  if(brand.toLowerCase()==='all stories')throw Error('Tên danh mục này được hệ thống sử dụng.');
  const sources=a.sources??[];
  if(!Array.isArray(sources)||sources.length>5)throw Error('Tối đa 5 nguồn tham khảo.');
  return {id,title,brand,model:clean(a.model??'',100),excerpt:clean(a.excerpt,600,true),body:clean(a.body,16000,true),image:imagePath(a.image),alt:clean(a.alt??'',200)||title,enabled:a.enabled!==false,
   sources:sources.map(source=>({label:clean(source.label??'',160),url:articleLink(source.url)})),
   affiliateUrl:url(a.affiliateUrl??'',['amazon.com','www.amazon.com','amzn.to','a.co']),affiliateLabel:clean(a.affiliateLabel??'',80)};
 });
}
async function articleSnapshot(store){
 const entry=await store.getWithMetadata(ARTICLES_KEY,{type:'json',consistency:'strong'});
 return entry?{articles:entry.data,revision:entry.etag}:{articles:structuredClone(rigSeed),revision:'seed'};
}
function articleSummary(a){const {body,sources,affiliateUrl,affiliateLabel,...summary}=a;return {...summary,minutes:Math.max(1,Math.ceil(body.trim().split(/\s+/).length/220))}}
export async function articlesHandler(req,store,password){
 const query=new URL(req.url).searchParams,isAdmin=query.get('admin')==='1';
 if(req.method==='GET'){
  if(isAdmin){const denied=authorize(req,password);if(denied)return denied;return json(await articleSnapshot(store))}
  const {articles}=await articleSnapshot(store),visible=articles.filter(a=>a.enabled!==false),id=query.get('id'),brand=query.get('brand');
  // A featured truck opens its preferred published story, falling back
  // to the first published story of that brand when the preferred one is removed.
  if(id||brand){const candidates=brand?visible.filter(a=>a.brand.trim().toLowerCase()===brand.trim().toLowerCase()):visible;const article=(id?candidates.find(a=>a.id===id):undefined)||(brand?candidates[0]:undefined);return article?json({article,related:visible.filter(a=>a.id!==article.id).sort((a,b)=>Number(b.brand===article.brand)-Number(a.brand===article.brand)).slice(0,3).map(articleSummary)}):err('Article not found',404)}
  return json({articles:visible.map(articleSummary)});
 }
 if(req.method!=='PUT')return err('Method not allowed',405);
 const denied=authorize(req,password);if(denied)return denied;
 if(!req.headers.get('content-type')?.startsWith('application/json'))return err('Dữ liệu phải là JSON.',415);
 if(Number(req.headers.get('content-length')||0)>2*1024*1024)return err('Dữ liệu bài viết quá lớn.',413);
 let input;
 try{const raw=await req.text();if(Buffer.byteLength(raw)>2*1024*1024)return err('Dữ liệu bài viết quá lớn.',413);input=JSON.parse(raw)}catch{return err('Dữ liệu JSON không hợp lệ.')}
 const current=await articleSnapshot(store);
 if(!input||input.revision!==current.revision)return err('Bài viết đã thay đổi ở nơi khác. Hãy tải lại dữ liệu.',409);
 let articles;try{articles=validateArticles(input.articles)}catch(e){return err(e.message)}
 for(const img of new Set(articles.map(a=>a.image))){
  const match=IMAGE_PATTERN.exec(img);
  if(match&&!(await store.getMetadata('images/'+match[1]+'.'+match[2],{consistency:'strong'})))return err('Ảnh bài viết chưa được tải lên.');
 }
 const result=await store.setJSON(ARTICLES_KEY,articles,current.revision==='seed'?{onlyIfNew:true}:{onlyIfMatch:current.revision});
 if(!result.modified)return err('Bài viết vừa thay đổi. Hãy tải lại dữ liệu.',409);
 return json(await articleSnapshot(store));
}
