'use strict';
const seed=window.TG_SEED;
const filters=document.querySelector('.filters'), products=document.querySelector('#products'), search=document.querySelector('#search');
const status=document.querySelector('#resultCount'), error=document.querySelector('#catalogError');
let gear=[],settings=seed.settings,current='All gear';
const defaults=['Roadside','Cab comfort','Technology','Safety'];
function asset(path){return location.protocol==='file:'&&path.startsWith('/assets/')?path.slice(1):path}
function amazonLink(item){
 if(item.affiliateUrl)return item.affiliateUrl;
 const url=new URL('https://www.amazon.com/s');
 url.searchParams.set('k',item.query||item.name);
 if(settings.trackingId)url.searchParams.set('tag',settings.trackingId);
 return url.href;
}
function applyCatalog(data){
 settings=data.settings;gear=data.products.filter(p=>p.enabled!==false);
 const src=asset(settings.hero);
 document.querySelector('.hero-photo').style.backgroundImage='url("'+src+'")';
 document.querySelector('#peterbiltImage').src=asset(settings.peterbilt);
 document.querySelector('#kenworthImage').src=asset(settings.kenworth);
 const socials=document.querySelector('#socials');socials.replaceChildren();
 for(const [key,name] of [['youtube','YouTube'],['facebook','Facebook']]){
  if(settings[key]){const link=document.createElement('a');link.href=settings[key];link.target='_blank';link.rel='noopener noreferrer';link.textContent=name+' ↗';socials.append(link)}
 }
 socials.hidden=!socials.children.length;
 render();
}
function filterTo(category){current=category;search.value='';render()}
function render(){
 const categories=['All gear',...new Set([...defaults,...gear.map(g=>g.category)])];
 filters.replaceChildren();
 for(const c of categories){
  const b=document.createElement('button');b.type='button';b.className='filter'+(c===current?' active':'');b.textContent=c;b.setAttribute('aria-pressed',String(c===current));b.addEventListener('click',()=>filterTo(c));filters.append(b)
 }
 const term=search.value.trim().toLowerCase();
 const list=gear.filter(g=>(current==='All gear'||current===g.category)&&[g.name,g.category,g.description,g.query].join(' ').toLowerCase().includes(term));
 products.replaceChildren();status.textContent=list.length+' '+(list.length===1?'item':'items');
 if(!list.length){
  const empty=document.createElement('div');empty.className='empty';empty.textContent='No matching gear. Try another search or category.';products.append(empty);return;
 }
 for(const g of list){
  const el=document.createElement('article');el.className='product';
  const detailUrl='product.html?id='+encodeURIComponent(g.id);
  const photo=document.createElement('a');photo.className='product-image';photo.href=detailUrl;photo.setAttribute('aria-label','View details for '+g.name);
  const img=document.createElement('img');img.className='product-tile';img.src=asset(g.image);img.alt=g.alt||g.name;img.loading='lazy';photo.append(img);
  const tag=document.createElement('div');tag.className='tag';tag.textContent=g.category;photo.append(tag);
  const info=document.createElement('div');info.className='product-info';
  const h=document.createElement('h3');const titleLink=document.createElement('a');titleLink.href=detailUrl;titleLink.textContent=g.name;h.append(titleLink);
  const p=document.createElement('p');p.textContent=g.description;
  const a=document.createElement('a');a.className='product-link';a.href=amazonLink(g);a.target='_blank';a.rel='noopener noreferrer sponsored';a.textContent='Check on Amazon';
  const icon=document.createElement('span');icon.textContent='↗';icon.setAttribute('aria-hidden','true');a.append(icon);
  const detail=document.createElement('a');detail.className='details-link';detail.href=detailUrl;detail.textContent='View product details →';
  info.append(h,p,a,detail);el.append(photo,info);products.append(el);
 }
}
search.addEventListener('input',render);
document.querySelectorAll('[data-category]').forEach(a=>a.addEventListener('click',()=>filterTo(a.dataset.category)));
const menu=document.querySelector('#menuBtn'),links=document.querySelector('#navlinks');
menu.addEventListener('click',()=>{const open=links.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');menu.textContent=open?'×':'☰'});
links.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{links.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation');menu.textContent='☰'}));
document.querySelector('#year').textContent=new Date().getFullYear();
(async()=>{
 if(location.protocol==='file:'){applyCatalog(seed);return}
 status.textContent='Loading gear…';
 try{const r=await fetch('/api/catalog',{cache:'no-store'});if(!r.ok)throw Error('Catalog unavailable');applyCatalog(await r.json());}
 catch(e){status.textContent='';error.hidden=false;error.textContent='The gear catalog is temporarily unavailable. Please refresh the page in a moment.';}
})();
