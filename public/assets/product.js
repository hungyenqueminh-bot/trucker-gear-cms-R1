'use strict';
const $=id=>document.getElementById(id);
const asset=path=>location.protocol==='file:'&&path.startsWith('/assets/')?path.slice(1):path;
let images=[],index=0,product=null;
const detailHref=p=>'product.html?id='+encodeURIComponent(p.id);
function linkFor(p,settings){
 if(p.affiliateUrl)return p.affiliateUrl;
 const url=new URL('https://www.amazon.com/s');url.searchParams.set('k',p.query||p.name);
 if(settings.trackingId)url.searchParams.set('tag',settings.trackingId);
 return url.href;
}
function selectImage(i){
 index=(i+images.length)%images.length;
 const image=$('mainImage');image.src=asset(images[index]);image.alt=(product.alt||product.name)+(images.length>1?' — image '+(index+1):'');
 $('imageCount').textContent=(index+1)+' / '+images.length;
 for(const [j,t] of [...$('thumbnails').children].entries())t.setAttribute('aria-pressed',String(j===index));
}
function render(data){
 const id=new URLSearchParams(location.search).get('id');
 product=data.products.find(p=>p.id===id&&p.enabled!==false);
 if(!product){$('detailStatus').textContent='This product is no longer available. Return to All gear to browse our current selection.';return}
 const p=product;document.title=p.name+' | Trucker Gear';
 $('crumbCat').textContent=p.category;$('crumbName').textContent=p.name;
 $('productName').textContent=p.name;$('detailCategory').textContent=p.category;
 $('productSummary').textContent=p.description;
 $('productDescription').textContent=p.details||p.description;
 $('amazonCheckout').href=linkFor(p,data.settings);
 if(!p.affiliateUrl){$('amazonCheckout').firstChild.textContent='Find on Amazon ';document.querySelector('.amazon-box-heading').textContent='Explore options on Amazon'}
 images=Array.isArray(p.images)&&p.images.length?p.images.slice(0,8):[p.image];
 $('illustrationNote').hidden=!images.some(x=>/^\/assets\/gear-\d+\.webp$/.test(x));
 const thumbs=$('thumbnails');
 for(const [j,path] of images.entries()){
  const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Show image '+(j+1));b.setAttribute('aria-pressed','false');
  const img=document.createElement('img');img.src=asset(path);img.alt='';b.append(img);b.addEventListener('click',()=>selectImage(j));thumbs.append(b);
 }
 const multi=images.length>1;
 $('prevImage').hidden=!multi;$('nextImage').hidden=!multi;$('imageCount').hidden=!multi;thumbs.hidden=!multi;
 selectImage(0);
 if(p.video){
  const v=document.createElement('video');v.controls=true;v.preload='metadata';v.playsInline=true;v.poster=asset(images[0]);v.src=p.video;
  v.addEventListener('error',()=>{$('reviewFallback').hidden=false;$('reviewFallback').textContent='The video could not play. Try a different browser or refresh the page.'});
  $('reviewMedia').append(v);$('reviewSection').hidden=false;$('reviewJump').hidden=false;
 }else if(/^[A-Za-z0-9_-]{11}$/.test(p.youtubeId||'')){
  // Load the external player only when the visitor asks to play.
  const b=document.createElement('button');b.type='button';b.className='review-play';b.textContent='▶  Play YouTube review';
  b.addEventListener('click',()=>{const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+p.youtubeId+'?autoplay=1';frame.title='Review of '+p.name;frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';$('reviewMedia').replaceChildren(frame)});
  $('reviewMedia').append(b);const a=document.createElement('a');a.href='https://www.youtube.com/watch?v='+p.youtubeId;a.rel='noopener noreferrer';a.target='_blank';a.textContent='Watch on YouTube ↗';$('reviewFallback').append(a);$('reviewFallback').hidden=false;$('reviewSection').hidden=false;$('reviewJump').hidden=false;
 }
 const related=data.products.filter(g=>g.id!==p.id&&g.enabled!==false).sort((a,b)=>Number(b.category===p.category)-Number(a.category===p.category)).slice(0,3);
 for(const g of related){const a=document.createElement('a');a.className='related-card';a.href=detailHref(g);const img=document.createElement('img');img.src=asset(g.image);img.alt=g.alt||g.name;img.loading='lazy';const name=document.createElement('strong');name.textContent=g.name;const cat=document.createElement('small');cat.textContent=g.category;a.append(img,cat,name);$('relatedProducts').append(a)}
 $('relatedSection').hidden=!related.length;$('detailStatus').hidden=true;$('productDetail').hidden=false;
}
$('prevImage').addEventListener('click',()=>selectImage(index-1));$('nextImage').addEventListener('click',()=>selectImage(index+1));
$('zoomImage').addEventListener('click',()=>{const img=$('largeImage');img.src=$('mainImage').src;img.alt=$('mainImage').alt;$('imageDialog').showModal()});
$('closeZoom').addEventListener('click',()=>$('imageDialog').close());
$('imageDialog').addEventListener('click',e=>{if(e.target===$('imageDialog'))$('imageDialog').close()});
$('detailYear').textContent=new Date().getFullYear();
(async()=>{try{if(location.protocol==='file:'){render(window.TG_SEED);return}const r=await fetch('/api/catalog',{cache:'no-store'});if(!r.ok)throw Error('Unavailable');render(await r.json())}catch{$('detailStatus').textContent='The gear catalog is temporarily unavailable. Please refresh in a moment.'}})();
