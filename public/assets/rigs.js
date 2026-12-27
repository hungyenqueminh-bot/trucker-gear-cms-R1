'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const asset=p=>location.protocol==='file:'&&p.startsWith('/assets/')?p.slice(1):p;
 const href=a=>'article.html?id='+encodeURIComponent(a.id);
 const make=(tag,value,cls)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n};
 function minutes(a){return a.minutes||Math.max(1,Math.ceil((a.body||'').trim().split(/\s+/).length/220))}
 function card(a){
  const link=make('a',null,'rig-article-card');link.href=href(a);
  const pic=make('div',null,'rig-article-photo'),img=make('img');img.src=asset(a.image);img.alt=a.alt||a.title;img.loading='lazy';pic.append(img);
  const content=make('div',null,'rig-article-content');
  const meta=make('div',null,'rig-article-meta');meta.append(make('span',a.brand),make('span',minutes(a)+' min read'));
  content.append(meta,make('h3',a.title),make('p',a.excerpt),make('span','Read story →','rig-article-read'));link.append(pic,content);return link;
 }
 function renderBody(node,body){
  node.replaceChildren();let paragraph=[],list=null;
  const flush=()=>{if(paragraph.length){node.append(make('p',paragraph.join(' ')));paragraph=[]}list=null};
  for(const raw of body.split(/\r?\n/)){const line=raw.trim();if(!line){flush();continue}
   const h=/^(#{2,3})\s+(.+)$/.exec(line);
   if(h){flush();node.append(make(h[1].length===2?'h2':'h3',h[2]));continue}
   const bullet=/^[-*]\s+(.+)$/.exec(line);
   if(bullet){if(paragraph.length)flush();if(!list){list=make('ul');node.append(list)}list.append(make('li',bullet[1]));continue}
   if(list)flush();paragraph.push(line)
  }flush();
 }
 function initHome(data){
  const stories=data.articles.filter(a=>a.enabled!==false),filters=$('rigFilters'),grid=$('rigArticleGrid');let active='All stories';
  const brands=['All stories',...new Set(stories.map(a=>a.brand))];
  const render=()=>{
   filters.replaceChildren();
   for(const brand of brands){const b=make('button',brand,'filter'+(brand===active?' active':''));b.type='button';b.setAttribute('aria-pressed',String(brand===active));b.addEventListener('click',()=>{active=brand;render()});filters.append(b)}
   const shown=stories.filter(a=>active==='All stories'||a.brand===active);grid.replaceChildren(...shown.map(card));
   $('rigArticleStatus').textContent=shown.length?shown.length+' '+(shown.length===1?'story':'stories'):'No stories in this collection yet.';
  };render();
 }
 function renderArticle(data){
  const a=data.article;if(!a){$('articleStatus').textContent='This story is no longer available.';return}
  document.title=a.title+' | Trucker Gear';const desc=document.querySelector('meta[name="description"]');if(desc)desc.setAttribute('content',a.excerpt);
  $('storyCrumb').textContent=a.brand;$('storyBrand').textContent=[a.brand,a.model].filter(Boolean).join(' / ');$('storyTitle').textContent=a.title;$('storyExcerpt').textContent=a.excerpt;$('storyTime').textContent=' · '+minutes(a)+' min read';
  const img=$('storyImage');img.src=asset(a.image);img.alt=a.alt||a.title;$('storyImageNote').hidden=!a.image.startsWith('/assets/');
  renderBody($('storyBody'),a.body);
  const sources=$('storySourceList');sources.replaceChildren();for(const source of a.sources||[]){const li=make('li'),l=make('a',source.label||source.url);l.href=source.url;l.target='_blank';l.rel='noopener noreferrer';li.append(l);sources.append(li)}
  $('storySources').hidden=!sources.children.length;
  $('storyAffiliate').hidden=!a.affiliateUrl;$('storyDisclosure').hidden=!a.affiliateUrl;
  if(a.affiliateUrl){$('storyAffiliate').href=a.affiliateUrl;$('storyAffiliate').textContent=a.affiliateLabel||'Check on Amazon ↗'}
  const related=(data.related||[]).filter(x=>x.enabled!==false);$('storyRelatedGrid').replaceChildren(...related.map(card));$('storyRelatedSection').hidden=!related.length;
  $('articleView').hidden=false;$('articleStatus').hidden=true;
 }
 function demoData(id,brand){const all=(window.TG_RIG_SEED||[]).filter(x=>x.enabled!==false);if(!id&&!brand)return{articles:all};const candidates=brand?all.filter(a=>a.brand.trim().toLowerCase()===brand.trim().toLowerCase()):all;const article=(id?candidates.find(a=>a.id===id):undefined)||(brand?candidates[0]:undefined);return{article,related:all.filter(a=>a.id!==article?.id).slice(0,3)}}
 const isHome=!!$('rigArticleGrid');
 const isArticle=!!$('articleView');
 if(!isHome&&!isArticle)return;
 const load=async()=>{try{
  const qs=new URLSearchParams(location.search),id=isArticle?qs.get('id'):null,brand=isArticle?qs.get('brand'):null;
  if(isArticle&&!id&&!brand){$('articleStatus').textContent='Choose a story from The Rigs.';return}
  let data;
  if(location.protocol==='file:')data=demoData(id,brand);
  else{const params=new URLSearchParams();if(id)params.set('id',id);if(brand)params.set('brand',brand);const r=await fetch('/api/articles'+(params.toString()?'?'+params.toString():''),{cache:'no-store'});if(r.status===404&&isArticle){$('articleStatus').textContent=brand?'No published story for this truck brand yet. Return to The Rigs for more stories.':'This story is no longer available.';return}if(!r.ok)throw Error('Unavailable');data=await r.json()}
  if(isHome)initHome(data);else renderArticle(data);
 }catch(e){$(isHome?'rigArticleStatus':'articleStatus').textContent='Stories are temporarily unavailable. Please refresh in a moment.'}};
 if(isHome&&typeof IntersectionObserver!=='undefined'){
  const target=$('rigArticles');const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}},{rootMargin:'240px'});observer.observe(target);
 }else load();
})();
