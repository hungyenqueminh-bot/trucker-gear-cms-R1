(function(){
'use strict';
const C=window.TG6,$=id=>document.getElementById(id);
const el=(tag,cls='',txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const button=(txt,cls,fn)=>{const b=el('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b};
const link=(txt,href,cls='')=>{const a=el('a',cls,txt);a.href=href;return a};
const media=new Map(),saved=new Set(),compared=new Set(),clicks=new Map();
let db=null,articles=[],route=C.routes(location.hash),lastGear='#gear',limit=12,activeDetail=null,toastTimer;
const products=()=>db?.products||[], visible=()=>products().filter(p=>p.enabled!==false), get=id=>visible().find(p=>p.id===id);
const imgURL=url=>url||'';
function photo(url,alt='',cls=''){const i=el('img',cls);i.alt=alt;i.loading='lazy';i.src=imgURL(url);return i}
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2400)}
function nav(r){const h=typeof r==='string'?r:C.hashFor(r);if(location.hash===h){render();window.scrollTo({top:0,behavior:'instant'})}else location.hash=h}
try { for(const [id,count] of JSON.parse(sessionStorage.getItem('tg61-clicks')||'[]'))clicks.set(id,count); }catch{}
function amazon(p){
 clicks.set(p.id,(clicks.get(p.id)||0)+1);
 try{sessionStorage.setItem('tg61-clicks',JSON.stringify([...clicks]))}catch{}
 window.open(C.affiliate(p,db.settings),'_blank','noopener,noreferrer');
}
$('closeZoom').onclick=()=>$('zoomDialog').close();
function toggleSave(id){if(saved.has(id)){saved.delete(id);toast('Removed from saved gear')}else{saved.add(id);toast('Saved for later')}if(route.saved)renderGear();refreshControls()}
function toggleCompare(id){if(compared.has(id))compared.delete(id);else if(compared.size<3)compared.add(id);else return toast('Compare up to 3 products at a time');if(route.page==='compare')renderCompare();refreshControls()}
function saveButton(p){const b=button('♡','save-btn',()=>toggleSave(p.id));b.dataset.save=p.id;b.setAttribute('aria-label','Save '+p.name);return b}
function compareButton(p){const b=button('+ Compare','compare-toggle',()=>toggleCompare(p.id));b.dataset.compare=p.id;return b}
function refreshControls(){
 $('savedCount').textContent=saved.size;$('compareCount').textContent=compared.size;
 for(const b of document.querySelectorAll('[data-save]')){let on=saved.has(b.dataset.save);b.textContent=on?'♥':'♡';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
 for(const b of document.querySelectorAll('[data-compare]')){let on=compared.has(b.dataset.compare);b.textContent=on?'✓ Added':'+ Compare';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
 $('compareTray').hidden=!compared.size||route.page==='compare';$('trayCompare').textContent='Compare ('+compared.size+') →';$('trayCompare').disabled=compared.size<2;
 $('trayItems').replaceChildren(...[...compared].map(id=>{let p=get(id),x=el('div','tray-item');if(p)x.append(photo(p.image,p.alt),el('span','',C.shortTitle(p)),button('×','tray-remove',()=>toggleCompare(id)));return x}));
 document.body.classList.toggle('tray-open',!$('compareTray').hidden);
}
function clearCompare(){compared.clear();if(route.page==='compare')renderCompare();refreshControls()}
$('trayClear').onclick=$('clearCompare').onclick=clearCompare;
$('trayCompare').onclick=()=>nav('#compare');$('compareHead').onclick=()=>compared.size>=2?nav('#compare'):toast('Choose 2–3 products using + Compare');
const gearHref=(o={})=>C.hashFor({page:'gear',...o});
const productHref=p=>C.hashFor({page:'product',id:p.id});
function card(p){
 const x=el('article','product-card'),cover=el('div','card-photo'),a=link('',productHref(p),'product-image-link');a.append(photo(p.image,p.alt||p.name));cover.append(a,el('span','photo-note',p.alt?.startsWith('Illustrative')?'ILLUSTRATIVE PHOTO':'PRODUCT PHOTO'),saveButton(p));
 if(p.featured)cover.append(el('span','featured-badge','FEATURED'));
 const content=el('div','card-body'),h=el('h3');h.append(link(C.shortTitle(p),productHref(p)));content.append(el('span','card-category',C.inferSub(p)==='Other'?C.categoryOf(p):C.inferSub(p)),h,el('p','card-desc',p.description));
 const specs=C.specRows(p).slice(0,2);if(specs.length){const tags=el('div','card-spec');for(const [k,v] of specs)tags.append(el('span','',k+': '+v+'  '));content.append(tags)}
 if(C.priceOf(p)!==null)content.append(el('p','card-category','Reference price: $'+C.priceOf(p).toFixed(2)));
 const actions=el('div','card-actions');actions.append(button(C.actionLabel(p)+' ↗','cta',()=>amazon(p)),compareButton(p));content.append(actions);x.append(cover,content);return x
}
const catNames=()=>[...new Set([...C.CATEGORY_ORDER,...visible().map(C.categoryOf)])];
const categoryImages={'Roadside':0,'Cab comfort':3,'Technology':1,'Safety':4,'Truck accessories':0,'Trucker lifestyle':2};
function rigCard(a){const x=el('article','rig-card'),ln=link('','/article.html?id='+encodeURIComponent(a.id),'rig-image');ln.append(photo(a.image,a.alt||a.title));const b=el('div','rig-body');b.append(el('span','eyebrow',a.brand),link(a.title,ln.href,'rig-title'),el('p','',a.excerpt),link('READ THE STORY →',ln.href,'rig-read'));x.append(ln,b);return x}
function home(){
 $('heroPhoto').style.backgroundImage='url("'+imgURL(db.settings.hero)+'")';
 $('categoryGrid').replaceChildren(...catNames().map(c=>{
 const item=visible().find(p=>C.categoryOf(p)===c),fallback=products()[categoryImages[c]||0],a=link('',gearHref({category:c}),'category-tile');
 a.append(photo(item?.image||(c==='Truck accessories'?db.settings.peterbilt:c==='Trucker lifestyle'?db.settings.kenworth:fallback?.image)||db.settings.hero,c));
 const b=el('div','category-copy');b.append(el('strong','',c),el('small','',visible().filter(p=>C.categoryOf(p)===c).length+' items →'));a.append(b);return a}));
 const featured=visible().filter(p=>p.featured).slice(0,8);$('featuredSection').hidden=!featured.length;$('featuredGrid').replaceChildren(...featured.map(card));
 for(const key of ['peterbilt','kenworth']){const node=$(key+'Image');node.src=db.settings[key];node.closest('a').hidden=!articles.some(a=>a.enabled!==false&&a.brand?.toLowerCase()===key)}
 const rigs=articles.filter(a=>a.enabled!==false);$('rigsSection').hidden=!rigs.length;$('rigGrid').replaceChildren(...rigs.filter(a=>!['peterbilt-379-389','kenworth-w900'].includes(a.id)).map(rigCard))
}
for(const id of ['rigsNav','heroRigs','footerRigs'])$(id).onclick=e=>{e.preventDefault();if(route.page!=='home')nav('#home');setTimeout(()=>$('rigsSection').scrollIntoView({behavior:'smooth'}),50)};
function filterRoute(change){limit=12;nav({...route,page:'gear',...change})}
function listOptions(c){return [...new Set([...(C.TAXONOMY[c]||[]),...visible().filter(p=>C.categoryOf(p)===c).map(C.inferSub)])]}
function renderGear(){
 $('catalogHeading').textContent=route.saved?'SAVED GEAR.':route.category?route.category.toUpperCase()+'.':'SHOP TRUCKER GEAR.';
 $('catalogCrumb').textContent=route.saved?'Saved gear':route.category||'Shop gear';$('sort').value=route.sort;
 const side=$('sideCats');side.replaceChildren();
 const all=button('All gear · '+visible().length,'cat-filter'+(!route.category?' active':''),()=>filterRoute({category:'',subcategory:''}));side.append(all);
 for(const c of catNames()){const row=button(c+' · '+visible().filter(p=>C.categoryOf(p)===c).length,'cat-filter'+(route.category===c?' active':''),()=>filterRoute({category:c,subcategory:''}));side.append(row);
 if(route.category===c){const subs=el('div','sub-filters');for(const s of listOptions(c))subs.append(button(s+' · '+visible().filter(p=>C.categoryOf(p)===c&&C.inferSub(p)===s).length,'sub-filter'+(route.subcategory===s?' active':''),()=>filterRoute({subcategory:route.subcategory===s?'':s})));side.append(subs)}}
 const mobile=$('mobileFilters');mobile.replaceChildren();const cat=el('select');cat.setAttribute('aria-label','Category');cat.append(new Option('All categories',''),...catNames().map(c=>new Option(c,c)));cat.value=route.category;cat.onchange=()=>filterRoute({category:cat.value,subcategory:''});mobile.append(cat);
 if(route.category){const sub=el('select');sub.setAttribute('aria-label','Subcategory');sub.append(new Option('All subcategories',''),...listOptions(route.category).map(s=>new Option(s,s)));sub.value=route.subcategory;sub.onchange=()=>filterRoute({subcategory:sub.value});mobile.append(sub)}
 const extra=el('div','sub-filters');extra.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:12px 0';
 const brand=el('select');brand.setAttribute('aria-label','Brand');brand.append(new Option('All brands',''),...[...new Set(visible().map(C.brandOf).filter(Boolean))].sort().map(b=>new Option(b,b)));brand.value=route.brand;brand.onchange=()=>filterRoute({brand:brand.value});
 const budget=el('select');budget.setAttribute('aria-label','Price range');budget.append(new Option('Any price',''),...[[0,25],[25,50],[50,100],[100,200],[200,Infinity]].map(([a,b])=>new Option(b===Infinity?'$200+':'$'+a+' – $'+b,a+':'+b)));budget.value=route.budget;budget.onchange=()=>filterRoute({budget:budget.value});extra.append(brand,budget);$('v61Filters').replaceChildren(extra);
 const chips=$('filterChips');chips.replaceChildren();
 for(const [key,value] of [['brand',route.brand],['budget',route.budget],['q',route.q],['category',route.category],['subcategory',route.subcategory],['saved',route.saved?'Saved only':'']])if(value)chips.append(button(value+' ×','filter-chip',()=>filterRoute(key==='category'?{category:'',subcategory:''}:{[key]:key==='saved'?false:''})));
 const items=C.filterProducts(products(),route,saved);if(route.sort==='popular')items.sort((a,b)=>(clicks.get(b.id)||0)-(clicks.get(a.id)||0));$('resultsCount').textContent=items.length+' '+(items.length===1?'item':'items');$('catalogGrid').replaceChildren(...items.slice(0,limit).map(card));$('emptyResults').hidden=!!items.length;$('loadMore').hidden=items.length<=limit;refreshControls()
}
$('sort').onchange=()=>filterRoute({sort:$('sort').value});$('clearFilters').onclick=$('resetSearch').onclick=()=>{limit=12;nav('#gear')};$('loadMore').onclick=()=>{limit+=12;renderGear()};
function rich(parent,val){let list=null;for(let raw of String(val||'').split(/\r?\n/)){const t=raw.trim();if(!t){list=null;continue}
 let n;if(/^[-•]\s+/.test(t)){if(!list){list=el('ul');parent.append(list)}n=el('li');list.append(n);raw=t.replace(/^[-•]\s+/,'')}else{list=null;if(/^#{2,3}\s/.test(t)){n=el('h3');raw=t.replace(/^#{2,3}\s+/,'')}else if(/^\*\*[^*]+\*\*$/.test(t)){n=el('h3');raw=t.slice(2,-2)}else{n=el('p');raw=t}parent.append(n)}
 for(const [i,part] of raw.split('**').entries())n.append(i%2?el('strong','',part):document.createTextNode(part));
 }}
function block(title){const b=el('section','detail-section');b.append(el('h2','',title));return b}
function affiliateNotice(){return el('p','affiliate-note','As an Amazon Associate I earn from qualifying purchases. We may earn a commission at no extra cost to you.')}
function renderDetail(){
 const p=get(route.id),crumb=$('detailCrumb'),out=$('detailContent');out.replaceChildren();crumb.replaceChildren(link('← Back to gear',lastGear),el('span','', ' / '));
 if(!p){out.append(el('div','empty','This product is no longer available.'));return}
 activeDetail=p;crumb.append(link(C.categoryOf(p),gearHref({category:C.categoryOf(p)})),el('span','', ' / '+C.inferSub(p)));
 const layout=el('div','detail-grid'),gallery=el('div','detail-gallery'),stage=el('div','detail-photo'),imgs=p.images?.length?p.images:[p.image],hero=photo(imgs[0],p.alt||p.name,'gallery-main');hero.loading='eager';stage.append(hero);let i=0;
 const count=el('span','gallery-count','1 / '+imgs.length),thumbs=el('div','thumbs');
 function showImg(j){i=(j+imgs.length)%imgs.length;hero.src=imgURL(imgs[i]);count.textContent=(i+1)+' / '+imgs.length;[...thumbs.children].forEach((b,k)=>{b.classList.toggle('active',k===i);b.setAttribute('aria-pressed',k===i)})}
 if(imgs.length>1){stage.append(button('‹','gallery-btn gallery-prev',()=>showImg(i-1)),button('›','gallery-btn gallery-next',()=>showImg(i+1)));imgs.forEach((u,j)=>{const b=button('','gallery-thumb',()=>showImg(j));b.setAttribute('aria-label','View image '+(j+1));b.append(photo(u,'Image '+(j+1)));thumbs.append(b)})}
 const zoom=()=>{$('zoomPhoto').src=hero.src;$('zoomDialog').showModal()};stage.append(count,button('⛶','zoom-btn',zoom));hero.onclick=zoom;let sx=0;stage.addEventListener('touchstart',e=>sx=e.touches[0].clientX,{passive:true});stage.addEventListener('touchend',e=>{let dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>45)showImg(i+(dx<0?1:-1))},{passive:true});gallery.append(stage,thumbs);showImg(0);
 const info=el('div','detail-info');info.append(el('p','eyebrow',C.categoryOf(p)+' / '+C.inferSub(p)),el('h1','',p.name),el('p','detail-summary',p.description));
 if(C.priceOf(p)!==null)info.append(el('p','', 'Reference price: $'+C.priceOf(p).toFixed(2)));
 const points=C.textLines(p.keyFeatures);if(points.length){const ul=el('ul','key-list');points.forEach(x=>ul.append(el('li','',x)));info.append(el('h3','','Key features'),ul)}
 for(const [title,value] of [['Best for',p.bestFor],['Compatibility',p.compatibility]])if(value){const x=el('div','fit-box');x.append(el('b','',title),el('p','',value));info.append(x)}
 const buy=el('div','purchase-box');buy.append(button(C.actionLabel(p)+' ↗','cta',()=>amazon(p)),affiliateNotice());info.append(buy);
 const actions=el('div','detail-secondary');actions.append(saveButton(p),compareButton(p),button('↗ Share','outline-btn',async()=>{try{await navigator.clipboard.writeText(location.href);toast('Link copied')}catch{prompt('Copy product link:',location.href)}}));info.append(actions);layout.append(gallery,info);out.append(layout);
 const specs=C.specRows(p);if(specs.length){const section=block('Specifications'),table=el('table','spec-table');for(const [k,v] of specs){const tr=el('tr');tr.append(el('th','',k),el('td','',v));table.append(tr)}section.append(table);out.append(section)}
 if(p.details){const section=block('Product details');rich(section,p.details);out.append(section)}
 if(p.video||p.youtubeId){const section=block('Video review');if(p.video){const v=el('video','detail-review-video');v.controls=true;v.preload='metadata';v.src=imgURL(p.video);section.append(v)}else{const a=link('Watch review on YouTube ↗','https://www.youtube.com/watch?v='+encodeURIComponent(p.youtubeId),'outline-btn');a.target='_blank';a.rel='noopener noreferrer';section.append(a,el('p','caption','Opens YouTube in a new tab.'))}out.append(section)}
 const rel=C.related(p,products());if(rel.length){const section=block('Related gear'),grid=el('div','product-grid');grid.append(...rel.map(card));section.append(grid);out.append(section)}
 $('mobileName').textContent=C.shortTitle(p);$('mobileAmazon').onclick=()=>amazon(p);$('mobileCTA').hidden=false;document.body.classList.add('detail-open');
}
function renderArticle(){const out=$('articleContent');out.replaceChildren();const a=articles.find(x=>x.id===route.id&&x.enabled!==false);if(!a)return out.append(el('p','','Article not available.'));out.append(el('p','eyebrow',a.brand+' · '+a.model),el('h1','',a.title),el('p','article-excerpt',a.excerpt),photo(a.image,a.alt,'article-photo'));const body=el('div','rich-text');rich(body,a.body);out.append(body);if(a.sources?.length){const x=block('Sources');for(const s of a.sources){try{let u=new URL(s.url);if(u.protocol!=='https:')continue;const l=link(s.label||s.url,u.href);l.target='_blank';l.rel='noopener noreferrer';const p=el('p');p.append(l);x.append(p)}catch{}}out.append(x)}if(a.affiliateUrl){const aLink=link(a.affiliateLabel||'Browse on Amazon',C.affiliate({affiliateUrl:a.affiliateUrl,name:a.title},db.settings),'cta');aLink.target='_blank';aLink.rel='noopener noreferrer sponsored';out.append(aLink,affiliateNotice())}}
function renderCompare(){
 const list=[...compared].map(get).filter(Boolean),out=$('compareContent');out.replaceChildren();$('compareBack').href=lastGear;
 if(list.length<2){out.append(el('div','empty','Select at least two products to compare.'),link('Browse gear',lastGear,'cta'));return}
 const wrap=el('div','compare-table-wrap'),t=el('table','compare-table'),row=(name,fn)=>{const r=el('tr');r.append(el('th','',name));for(const p of list){const td=el('td');const value=fn(p);if(value instanceof Node)td.append(value);else td.textContent=value||'Not provided';r.append(td)}t.append(r)};
 row('Product',p=>{const x=el('div','compare-product');x.append(photo(p.image,p.alt),link(C.shortTitle(p),productHref(p)),button('Remove','muted-btn',()=>toggleCompare(p.id)));return x});row('Category',p=>C.categoryOf(p)+' / '+C.inferSub(p));row('Overview',p=>p.description);row('Best for',p=>p.bestFor);row('Compatibility',p=>p.compatibility);row('Key features',p=>C.textLines(p.keyFeatures).join(' • '));
 const keys=[...new Set(list.flatMap(p=>C.specRows(p).map(x=>x[0])))];for(const k of keys)row(k,p=>C.specRows(p).find(x=>x[0]===k)?.[1]);row('Amazon',p=>button(C.actionLabel(p)+' ↗','cta',()=>amazon(p)));wrap.append(t);out.append(wrap,affiliateNotice());
}
function render(){
 route=C.routes(location.hash);for(const id of ['loading','home','gear','detail','article','compare'])$(id+'View').hidden=true;
 $('mobileCTA').hidden=true;document.body.classList.remove('detail-open');activeDetail=null;
 if(!db){$('loadingView').hidden=false;return}
 const id={home:'home',gear:'gear',product:'detail',article:'article',compare:'compare'}[route.page];$(id+'View').hidden=false;
 $('topCategories').replaceChildren(...catNames().map(c=>link(c,gearHref({category:c}),route.category===c?'active':'')));
 $('searchInput').value=route.page==='gear'?route.q:'';
 if(route.page==='home')home();else if(route.page==='gear'){lastGear=C.hashFor(route);renderGear()}else if(route.page==='product')renderDetail();else if(route.page==='article')renderArticle();else renderCompare();
 const socials=$('socialLinks');socials.replaceChildren();for(const k of ['youtube','facebook'])try{const u=new URL(db.settings[k]);if(u.protocol==='https:'){const a=link(k[0].toUpperCase()+k.slice(1),u.href);a.target='_blank';a.rel='noopener noreferrer';socials.append(a)}}catch{}
 refreshControls();document.title=(activeDetail?.name||'Trucker Gear V6')+' | Trucker Gear'
}
window.addEventListener('hashchange',()=>{limit=12;$('suggestions').hidden=true;render();window.scrollTo({top:0,behavior:'instant'})});
$('headerSearch').onsubmit=e=>{e.preventDefault();$('suggestions').hidden=true;nav({page:'gear',q:$('searchInput').value.trim()})};
$('searchInput').addEventListener('input',()=>{const q=$('searchInput').value.trim(),box=$('suggestions');box.replaceChildren();if(!db){box.hidden=true;return}if(!q){box.hidden=true;if(route.page==='gear'){route={...route,q:''};try{history.replaceState(null,'',C.hashFor(route))}catch{}lastGear=C.hashFor(route);renderGear()}return}
 const hits=C.filterProducts(products(),{q}).slice(0,5);for(const p of hits){const a=link('',productHref(p),'suggestion');a.append(photo(p.image,p.alt),el('span','',C.shortTitle(p)));a.onclick=()=>{lastGear=gearHref({q});box.hidden=true};box.append(a)}box.append(link('View all results for “'+q+'”',gearHref({q}),'suggest-all'));box.hidden=false;
 if(route.page==='gear'){route={...route,q};try{history.replaceState(null,'',C.hashFor(route))}catch{}lastGear=C.hashFor(route);limit=12;renderGear()}
});document.addEventListener('click',e=>{if(!$('headerSearch').contains(e.target))$('suggestions').hidden=true});document.addEventListener('keydown',e=>{if(e.key==='Escape')$('suggestions').hidden=true});
async function loadStore(){
 try{
 const response=await fetch('/api/catalog',{cache:'no-store'});
 if(!response.ok)throw Error('Catalog unavailable');
 db=await response.json();C.applyTaxonomy(db.settings.taxonomy);render();
 }catch{$('loadingView').replaceChildren(el('p','','The gear catalog could not be loaded.'),button('Try again','cta',loadStore));return}
 try{const response=await fetch('/api/articles');if(response.ok){articles=(await response.json()).articles;render()}}catch{}
}
loadStore();
})();
