// Bulk import uses the browser's native ZIP decompression and XML parser.
// No external scripts, network requests, or macro/formula evaluation.
export const HEADERS=['sku','name','category','image_folder','affiliateUrl','description','details','query','alt','youtube_url','video_file','enabled'];
export const MAX_ROWS=100, MAX_CATALOG=250, MB=1024*1024;
const decoder=new TextDecoder('utf-8',{fatal:true});
const fail=msg=>{throw Error(msg)};
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(bytes){let n=0xffffffff;for(const b of bytes)n=crcTable[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0}
function normalPath(path){
 const p=path.replace(/\\/g,'/');
 const parts=p.split('/');if(p.endsWith('/'))parts.pop();
 if(!p||p.startsWith('/')||/[:\u0000-\u001f]/.test(p)||parts.some(x=>x==='..'||x==='.'||!x))fail('ZIP có đường dẫn không an toàn.');
 return p;
}
export async function openZip(blob,{maxSize=250*MB,maxTotal=300*MB,maxEntries=3000}={}){
 if(!blob||blob.size<22||blob.size>maxSize)fail('File ZIP/XLSX trống hoặc vượt giới hạn dung lượng.');
 const tailSize=Math.min(blob.size,65557),tail=new Uint8Array(await blob.slice(blob.size-tailSize).arrayBuffer()),t=view(tail);
 let end=-1;for(let i=tail.length-22;i>=0;i--)if(t.getUint32(i,true)===0x06054b50&&i+22+t.getUint16(i+20,true)===tail.length){end=i;break}
 if(end<0)fail('Không đọc được ZIP. Hãy nén lại bằng định dạng ZIP tiêu chuẩn.');
 const count=t.getUint16(end+10,true),size=t.getUint32(end+12,true),offset=t.getUint32(end+16,true);
 if(t.getUint16(end+4,true)||t.getUint16(end+6,true)||count!==t.getUint16(end+8,true)||count===65535||count>maxEntries||size>8*MB||offset+size>blob.size-tailSize+end)fail('ZIP quá lớn, nhiều phân vùng hoặc dùng ZIP64 không được hỗ trợ.');
 const central=new Uint8Array(await blob.slice(offset,offset+size).arrayBuffer()),d=view(central);
 const entries=new Map();let at=0,total=0;const seen=new Set();
 for(let i=0;i<count;i++){
  if(at+46>size||d.getUint32(at,true)!==0x02014b50)fail('Bảng nội dung ZIP bị lỗi.');
  const flags=d.getUint16(at+8,true),method=d.getUint16(at+10,true),crc=d.getUint32(at+16,true),packed=d.getUint32(at+20,true),length=d.getUint32(at+24,true),n=d.getUint16(at+28,true),extra=d.getUint16(at+30,true),comment=d.getUint16(at+32,true),start=d.getUint32(at+42,true);
  if(at+46+n+extra+comment>size||flags&0x2041||![0,8].includes(method)||[packed,length,start].includes(0xffffffff)||d.getUint16(at+34,true)||start+30+packed>offset)fail('ZIP mã hóa, hỏng hoặc định dạng nén không được hỗ trợ.');
  let name;try{name=normalPath(decoder.decode(central.subarray(at+46,at+46+n)))}catch{fail('Tên file trong ZIP không hợp lệ. Hãy dùng tên UTF-8 hoặc ASCII.')}
  at+=46+n+extra+comment;total+=length;
  if(total>maxTotal)fail('Tổng dung lượng ZIP sau giải nén vượt giới hạn.');
  if(seen.has(name.toLowerCase()))fail('ZIP chứa đường dẫn file trùng nhau: '+name);
  seen.add(name.toLowerCase());
  if(!name.endsWith('/'))entries.set(name,{name,length,packed,start,method,crc});
 }
 if(at!==size)fail('Bảng nội dung ZIP không hợp lệ.');
 async function read(entry,max=20*MB){
  if(typeof entry==='string')entry=entries.get(entry);
  if(!entry||entry.length>max)fail('File trong ZIP bị thiếu hoặc quá lớn.');
  const h=view(new Uint8Array(await blob.slice(entry.start,entry.start+30).arrayBuffer()));
  if(h.byteLength!==30||h.getUint32(0,true)!==0x04034b50||h.getUint16(8,true)!==entry.method)fail('ZIP bị hỏng: '+entry.name);
  const from=entry.start+30+h.getUint16(26,true)+h.getUint16(28,true);
  if(from+entry.packed>offset)fail('ZIP bị hỏng: '+entry.name);
  const data=blob.slice(from,from+entry.packed);
  let out;
  if(entry.method===0){
   if(entry.packed!==entry.length)fail('Kích thước ZIP không khớp.');
   out=new Uint8Array(await data.arrayBuffer());
  }else{
   let reader;try{reader=data.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()}catch{fail('Trình duyệt chưa hỗ trợ giải nén. Hãy dùng Chrome hoặc Edge mới.')}
   out=new Uint8Array(entry.length);let pos=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;if(pos+value.length>out.length){await reader.cancel();fail('File ZIP vượt dung lượng khai báo.')}out.set(value,pos);pos+=value.length}if(pos!==out.length)fail('Kích thước file giải nén không khớp.')}
   finally{reader.releaseLock()}
  }
  if(crc32(out)!==entry.crc)fail('File ZIP bị hỏng (CRC): '+entry.name);
  return out;
 }
 return {entries,read};
}
const all=(node,tag)=>Array.from(node.getElementsByTagNameNS('*',tag));
const first=(node,tag)=>all(node,tag)[0];
const value=(node,tag)=>first(node,tag)?.textContent||'';
function parseXML(bytes){
 let s;try{s=decoder.decode(bytes)}catch{fail('Excel chứa XML không đọc được.')}
 if(/<!DOCTYPE|<!ENTITY/i.test(s))fail('Excel chứa XML không được hỗ trợ.');
 const doc=new DOMParser().parseFromString(s,'application/xml');
 if(all(doc,'parsererror').length)fail('XML trong Excel bị lỗi.');
 return doc;
}
function relationPath(target){
 if(!target||target.includes('\\')||target.includes(':'))fail('Đường dẫn sheet Excel không hợp lệ.');
 return normalPath(target.startsWith('/')?target.slice(1):'xl/'+target);
}
function richText(node){return all(node,'t').filter(t=>!t.parentElement?.closest('rPh')).map(t=>t.textContent).join('')}
export async function readWorkbook(blob){
 const zip=await openZip(blob,{maxSize:10*MB,maxTotal:40*MB,maxEntries:2000});
 const xml=async path=>parseXML(await zip.read(path,15*MB));
 const workbook=await xml('xl/workbook.xml'),relationships=await xml('xl/_rels/workbook.xml.rels');
 const rels=all(relationships,'Relationship');
 const sheet=all(workbook,'sheet').find(s=>s.getAttribute('name')==='Products');
 if(!sheet)fail('Không tìm thấy sheet Products. Hãy dùng đúng file mẫu.');
 const id=Array.from(sheet.attributes).find(a=>a.localName==='id')?.value;
 const rel=rels.find(r=>r.getAttribute('Id')===id&&r.getAttribute('Type')?.endsWith('/worksheet')&&r.getAttribute('TargetMode')!=='External');
 if(!rel)fail('Không tìm thấy dữ liệu sheet Products.');
 const sharedRel=rels.find(r=>r.getAttribute('Type')?.endsWith('/sharedStrings')&&r.getAttribute('TargetMode')!=='External');
 const shared=sharedRel?all(await xml(relationPath(sharedRel.getAttribute('Target'))),'si').map(richText):[];
 const sheetDoc=await xml(relationPath(rel.getAttribute('Target')));
 const rows=all(sheetDoc,'row');
 if(rows.length>10000)fail('Sheet có quá nhiều dòng đã định dạng. Hãy dùng mẫu 100 dòng.');
 const result=[],headerMap=new Map();let headerFound=false;
 for(const row of rows){
  const number=Number(row.getAttribute('r'));if(!Number.isSafeInteger(number)||number<1)fail('Số dòng Excel không hợp lệ.');
  const cells=new Map();const issues=[];
  for(const cell of Array.from(row.children).filter(c=>c.localName==='c')){
   const ref=/^([A-Z]{1,3})(\d+)$/.exec(cell.getAttribute('r')||'');
   if(!ref||Number(ref[2])!==number)fail('Địa chỉ ô Excel không hợp lệ.');
   const col=ref[1],type=cell.getAttribute('t')||'n';let val=value(cell,'v');
   if(first(cell,'f')){issues.push('Ô '+cell.getAttribute('r')+' là công thức; hãy dán giá trị văn bản.');val=''}
   else if(type==='s'){if(!/^\d+$/.test(val)||Number(val)>=shared.length)fail('Dữ liệu chuỗi Excel bị lỗi.');val=shared[Number(val)]}
   else if(type==='inlineStr')val=richText(cell);
   else if(type==='b')val=val==='1'?'TRUE':val==='0'?'FALSE':val;
   else if(type==='e')issues.push('Ô '+cell.getAttribute('r')+' chứa lỗi Excel.');
   if(cells.has(col))fail('Excel có địa chỉ ô trùng nhau.');
   cells.set(col,String(val??'').trim());
  }
  if(number===1){
   if(headerFound||issues.length)fail('Tiêu đề sheet Products không hợp lệ.');
   headerFound=true;
   for(const [col,val] of cells){if(!val)continue;if([...HEADERS,'price','brand','subcategory','featured'].includes(val)){if(headerMap.has(val))fail('Cột '+val+' bị trùng.');headerMap.set(val,col)}else fail('Cột không nhận diện được: '+val)}
   if(HEADERS.some(h=>!headerMap.has(h)))fail('Thiếu cột trong sheet Products. Giữ nguyên 12 tiêu đề của file mẫu.');
   continue;
  }
  if(!headerFound)fail('Tiêu đề phải ở dòng 1 của sheet Products.');
  const data=Object.fromEntries([...headerMap].map(([h,col])=>[h,cells.get(col)||'']));
  if(!Object.values(data).some(Boolean)&&!issues.length)continue;
  if(result.some(r=>r.number===number))fail('Excel có số dòng trùng nhau.');
  result.push({number,data,issues});
  if(result.length>MAX_ROWS)fail('Mỗi lần nhập tối đa '+MAX_ROWS+' sản phẩm. Hãy chia thành các file Excel nhỏ hơn.');
 }
 if(!headerFound)fail('Sheet Products chưa có tiêu đề.');
 if(!result.length)fail('Sheet Products chưa có sản phẩm. Sheet Vi du chỉ để tham khảo.');
 return result.sort((a,b)=>a.number-b.number);
}
export function indexMedia(zip){
 const folders=new Map();if(!zip)return folders;
 for(const entry of zip.entries.values()){
  const parts=entry.name.split('/');
  if(parts.some(p=>p.startsWith('.')||p==='__MACOSX'))continue;
  if(parts.length===3&&parts[0].toLowerCase()==='images')parts.shift();
  if(parts.length!==2)continue;
  const [folder,name]=parts,key=folder.toLowerCase();
  const group=folders.get(key)||{images:[],videos:[],names:new Set(),duplicates:false};folders.set(key,group);
  if(group.names.has(name.toLowerCase()))group.duplicates=true;
  group.names.add(name.toLowerCase());
  const info={...entry,filename:name};
  if(/\.(jpe?g|png|webp)$/i.test(name))group.images.push(info);
  else if(/\.mp4$/i.test(name))group.videos.push(info);
 }
 for(const group of folders.values())group.images.sort((a,b)=>a.filename.localeCompare(b.filename,'en',{numeric:true,sensitivity:'base'}));
 return folders;
}
const normalized=s=>String(s??'').trim().toLowerCase();
const keyName=s=>normalized(s).replace(/\s+/g,' ');
export function buildPlan(rows,folders,products,{update=false,youtubeId}={}){
 const skuCounts=new Map(),nameCounts=new Map();
 for(const {data:d} of rows){const sku=normalized(d.sku),name=keyName(d.name);skuCounts.set(sku,(skuCounts.get(sku)||0)+1);nameCounts.set(name,(nameCounts.get(name)||0)+1)}
 const plan=[];let newCount=0;
 for(const row of rows){
  const d=row.data,errors=[...row.issues],warnings=[];
  const existing=products.find(p=>normalized(p.id)===normalized(d.sku));
  const nameMatch=products.find(p=>p.id!==existing?.id&&keyName(p.name)===keyName(d.name));
  const type=existing?'update':'add';
  const check=(field,max,required=false)=>{if((required&&!d[field])||d[field].length>max)errors.push(field+': '+(required?'bắt buộc, ':'')+'tối đa '+max+' ký tự.')};
  if(!/^[a-zA-Z0-9-]{1,80}$/.test(d.sku))errors.push('sku: 1–80 ký tự (chữ, số, dấu gạch nối).');
  if(skuCounts.get(normalized(d.sku))>1)errors.push('SKU trùng trong Excel.');
  check('name',120,true);check('category',50,true);check('description',700,true);check('details',5000);check('query',200);check('alt',200);check('affiliateUrl',2048);
  if(normalized(d.category)==='all gear')errors.push('All gear là danh mục hệ thống.');
  if(nameCounts.get(keyName(d.name))>1)errors.push('Tên sản phẩm trùng trong Excel.');
  if(d.affiliateUrl)try{const u=new URL(d.affiliateUrl);if(u.protocol!=='https:'||u.username||u.password||u.port||!['amazon.com','www.amazon.com','amzn.to','a.co'].includes(u.hostname))throw Error()}catch{errors.push('affiliateUrl: cần link HTTPS Amazon hợp lệ.')}
  let enabled=false;
  if(['true','1'].includes(normalized(d.enabled)))enabled=true;
  else if(d.enabled&&!['false','0'].includes(normalized(d.enabled)))errors.push('enabled: chỉ TRUE hoặc FALSE.');
  let review='',video=null;
  if(d.youtube_url&&d.video_file)errors.push('Chỉ chọn YouTube hoặc MP4, không điền cả hai.');
  if(d.youtube_url){try{review=youtubeId(d.youtube_url)}catch(e){errors.push(e.message)}}
  let images=[],keepImages=false;
  const group=folders.get(normalized(d.image_folder));
  if(!d.image_folder&&existing&&update){keepImages=true;warnings.push('Giữ ảnh hiện tại.')}
  else{
   if(!d.image_folder||/[\\/:\u0000-\u001f]/.test(d.image_folder)||d.image_folder.startsWith('.'))errors.push('image_folder: tên thư mục không hợp lệ.');
   if(!group||group.images.length<1||group.images.length>8)errors.push('Cần 1–8 ảnh trong thư mục '+(d.image_folder||'(chưa nhập)')+'.');
   if(group?.duplicates)errors.push('Thư mục có file trùng tên.');
   images=group?.images||[];
   if(images.some(e=>e.length<16||e.length>20*MB))errors.push('Mỗi ảnh phải hợp lệ và không quá 20 MB.');
  }
  if(d.video_file){
   if(/[\\/:]/.test(d.video_file)||!d.video_file.toLowerCase().endsWith('.mp4'))errors.push('video_file: nhập tên file MP4 trong thư mục ảnh.');
   video=group?.videos.find(e=>normalized(e.filename)===normalized(d.video_file))||null;
   if(!video||video.length<16||video.length>15*MB)errors.push('Không tìm thấy MP4 hợp lệ (tối đa 15 MB).');
  }
  const advanced={};
  for(const [key,max] of [['brand',70],['subcategory',70]])if(d[key]){check(key,max);advanced[key]=d[key]}
  if(d.price){const price=Number(d.price);if(!Number.isFinite(price)||price<0)errors.push('price: cần số USD không âm.');else advanced.price=price}
  if(d.featured){if(!['true','false','1','0'].includes(normalized(d.featured)))errors.push('featured: TRUE hoặc FALSE.');else advanced.featured=['true','1'].includes(normalized(d.featured))}
  let status=errors.length?'error':'ready',note='';
  if(existing&&!update){status='skip';note='SKU đã tồn tại — bỏ qua.'}
  else if(nameMatch){status='skip';note='Tên đã tồn tại với SKU '+nameMatch.id+' — bỏ qua.'}
  else if(!errors.length&&type==='add'&&products.length+newCount>=MAX_CATALOG){status='error';errors.push('Đã đạt giới hạn '+MAX_CATALOG+' sản phẩm.')}
  if(status==='ready'&&type==='add')newCount++;
  const item={...existing,...advanced,id:existing?.id||d.sku,name:d.name,category:d.category,description:d.description,details:d.details,affiliateUrl:d.affiliateUrl,query:d.query,alt:d.alt,youtubeId:review,video:'',enabled};
  plan.push({number:row.number,item,type,status,note,errors,warnings,images,video,keepImages,existing});
 }
 return plan;
}
export function applyBatch(catalog,items){
 const next=structuredClone(catalog);
 for(const item of items){
  const at=next.products.findIndex(p=>p.id===item.id);
  if(at<0)next.products.push(item);else next.products[at]=item;
 }
 return next;
}
