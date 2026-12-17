'use strict';
const $=id=>document.getElementById(id);
const defaults=['Pokémon','Naruto','Geek e Games','Dragon Ball','Action figures','Dragões e articulados','Chaveiros','Utilidades','Personalizados','Suportes gamer','Cozinha','Banheiro','Decoração','Organizadores','Jogos de tabuleiro'];
const icons={'Pokémon':'⚡','Naruto':'🍥','Geek e Games':'🎮','Dragon Ball':'✦','Action figures':'★','Dragões e articulados':'🐉','Chaveiros':'🔑','Utilidades':'⚙','Personalizados':'✧','Suportes gamer':'🎮','Cozinha':'🍴','Banheiro':'◈','Decoração':'✦','Organizadores':'▤','Jogos de tabuleiro':'♞'};
const cfg=window.GOYART_CONFIG||{}, base=String(cfg.supabaseUrl||'').replace(/\/$/,''), key=String(cfg.supabaseKey||'');
const online=base.startsWith('https://')&&!!key;
const localPreview=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const emptyState=()=>({categories:defaults.map((name,i)=>({id:'local-'+i,name})),products:[],settings:{whatsapp:''}});
let data=emptyState(), selected='all', session=null, isAdmin=false, loading=false, visibleLimit=24;
let featuredSignature='';
const localKey='goyart_catalog_v1';
const collator=new Intl.Collator('pt-BR',{sensitivity:'base'});
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function node(tag,cls,content){const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e;}
function status(msg='',err=false){$('adminStatus').textContent=msg;$('adminStatus').classList.toggle('error',err);}
function safeImage(url){try{const u=new URL(url);return u.protocol==='https:'||(!online&&/^data:image\/(png|jpeg|webp);base64,/.test(url));}catch{return false}}
function photo(p,cls='photo'){if(p.image_url&&safeImage(p.image_url)){const im=node('img',cls);im.src=p.image_url;im.alt=p.name;im.loading='lazy';im.onerror=()=>im.replaceWith(node('div',cls+' noPhoto',cls==='catThumb'?'✧':'Foto indisponível'));return im}return node('div',cls+' noPhoto','Foto ainda não cadastrada')}
async function request(path,options={},auth=false){
 const headers={apikey:key,...(options.headers||{})};
 if(auth){if(!session?.access_token)throw Error('Entre novamente.');headers.Authorization='Bearer '+session.access_token;}
 else if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
 const r=await fetch(base+path,{...options,headers});
 const t=await r.text();let result;try{result=JSON.parse(t)}catch{result=t}
 if(!r.ok){if(r.status===401&&auth){session=null;isAdmin=false;sessionStorage.removeItem('goyart_session');showAdmin();}throw Error(result?.message||result?.msg||result?.error_description||'Falha na conexão ('+r.status+').')}
 return result;
}
const json=(method,body)=>({method,headers:{'Content-Type':'application/json','Prefer':'return=representation'},body:JSON.stringify(body)});
async function load(){
 if(!online){if(!localPreview){$('catalogStatus').textContent='Catálogo em preparação.';$('adminOpen').hidden=true;render();return}try{const stored=localStorage.getItem(localKey);data=stored?JSON.parse(stored):emptyState()}catch{data=emptyState()}render();return}
 loading=true;$('catalogStatus').textContent='Carregando catálogo…';$('catalogStatus').classList.remove('error');
 try{const [categories,products,settings]=await Promise.all([request('/rest/v1/categories?select=*&order=name',{},isAdmin),request('/rest/v1/products?select=*&order=created_at.desc'+(isAdmin?'':'&published=eq.true'),{},isAdmin),request('/rest/v1/settings?id=eq.1&select=whatsapp',{},isAdmin)]);data={categories,products,settings:settings[0]||{whatsapp:''}};$('catalogStatus').textContent=''}
 catch(e){$('catalogStatus').textContent='Não foi possível carregar o catálogo. Confira a conexão e a configuração.';$('catalogStatus').classList.add('error');}
 finally{loading=false;render()}
}
function saveLocal(){localStorage.setItem(localKey,JSON.stringify(data))}
function categoryName(id){return data.categories.find(c=>c.id===id)?.name||'Sem categoria'}
function linkFor(p){const number=data.settings.whatsapp?.replace(/\D/g,'');return number?'https://wa.me/'+number+'?text='+encodeURIComponent(p?'Olá! Gostaria de solicitar um orçamento do modelo '+p.name+' da GOYART.':'Olá! Gostaria de informações sobre a GOYART.'):null}
function contact(p){const url=linkFor(p);if(url)window.open(url,'_blank','noopener,noreferrer');}
function renderFeatured(published){
 const eligible=published.filter(p=>safeImage(p.image_url));
 const pick=[], seen=new Set();
 const preferred=['geek e games','suportes gamer','pokemon','decoracao','cozinha','chaveiros'];
 for(const name of preferred){
   const p=eligible.find(p=>norm(categoryName(p.category_id))===name&&!seen.has(p.id));
   if(p){pick.push(p);seen.add(p.id);}
   if(pick.length===3)break;
 }
 for(const p of eligible){if(pick.length===3)break;if(!seen.has(p.id)){pick.push(p);seen.add(p.id);}}
 const signature=JSON.stringify(pick.map(p=>[p.id,p.image_url,p.name]));
 if(signature===featuredSignature)return;
 featuredSignature=signature;
 const section=$('heroShowcase');section.replaceChildren();section.hidden=!pick.length;
 section.closest('.hero').classList.toggle('hasShowcase',!!pick.length);
 for(const [i,p] of pick.entries()){
   const card=node('button','featureCard feature-'+i);card.type='button';card.setAttribute('aria-label','Ver '+p.name);
   const im=photo(p,'featurePhoto');if(im.tagName==='IMG'){im.loading='eager';if(i===0)im.fetchPriority='high';}
   card.append(im);const info=node('div','featureInfo');info.append(node('span','featureCategory',categoryName(p.category_id)),node('strong','',p.name));card.append(info);
   card.onclick=()=>showDetail(p);section.append(card);
 }
}
function render(){
 const published=data.products.filter(p=>p.published);
 const counts=new Map();for(const p of published)counts.set(p.category_id,(counts.get(p.category_id)||0)+1);
 const categories=data.categories.filter(c=>counts.has(c.id)).sort((a,b)=>collator.compare(a.name,b.name));
 if(selected!=='all'&&!categories.some(c=>c.id===selected))selected='all';
 renderFeatured(published);
 const cats=$('categories');cats.replaceChildren();
 for(const c of [{id:'all',name:'Todos os modelos'},...categories]){
  const b=node('button','category');b.type='button';b.setAttribute('aria-pressed',String(selected===c.id));
  const cover=published.find(p=>p.category_id===c.id&&safeImage(p.image_url));
  if(cover)b.append(photo(cover,'catThumb'));else b.append(node('span','catIcon',c.id==='all'?'▦':icons[c.name]||'✧'));
  b.append(node('span','categoryName',c.name),node('span','categoryCount',String(c.id==='all'?published.length:counts.get(c.id)||0)));
  b.onclick=()=>{selected=c.id;visibleLimit=24;render()};cats.append(b);
 }
 const q=norm($('search').value.trim());
 const matches=published.filter(p=>(selected==='all'||p.category_id===selected)&&norm([p.name,p.description,categoryName(p.category_id),p.material].join(' ')).includes(q));
 const sort=$('sortProducts').value;if(sort==='az'||sort==='za')matches.sort((a,b)=>collator.compare(a.name,b.name)*(sort==='az'?1:-1));
 $('clearFilter').hidden=selected==='all'&&!q;
 $('resultTitle').textContent=selected==='all'?'Todos os modelos':categoryName(selected);
 $('count').textContent=matches.length+' '+(matches.length===1?'modelo encontrado':'modelos encontrados');
 const wrap=$('products');wrap.replaceChildren();
 if(!matches.length&&!loading){const box=node('div','empty');box.append(node('strong','',q?'Nenhum resultado encontrado':'Novos modelos em breve'),node('p','',q?'Experimente outro termo ou escolha outra categoria.':'Estamos preparando as fotos e os modelos do catálogo.'));if(q||selected!=='all'){const reset=node('button','ghost','Limpar filtros');reset.onclick=resetFilters;box.append(reset)}wrap.append(box)}
 for(const p of matches.slice(0,visibleLimit)){
  const card=node('button','product');card.type='button';card.setAttribute('aria-label','Ver detalhes de '+p.name);
  const media=node('div','productMedia');media.append(photo(p));card.append(media);
  const b=node('div','productBody');b.append(node('span','tag',categoryName(p.category_id)),node('h3','',p.name));
  const bottom=node('div','productBottom');bottom.append(node('span','productNote','Sob encomenda'),node('span','viewModel','Ver modelo ↗'));b.append(bottom);card.append(b);card.onclick=()=>showDetail(p);wrap.append(card);
 }
 const shown=Math.min(visibleLimit,matches.length);$('moreWrap').hidden=matches.length<=visibleLimit;
 $('shownCount').textContent='Exibindo '+shown+' de '+matches.length+' modelos';
 for(const id of ['contact','navContact']){$(id).hidden=!linkFor();$(id).onclick=()=>contact();}
 if(isAdmin)renderAdmin();
}
function resetFilters(){selected='all';$('search').value='';visibleLimit=24;render();}
function showDetail(p){
 $('detailTitle').textContent=p.name;const d=$('detailBody');d.replaceChildren();
 const layout=node('div','detailLayout'),media=node('div','detailMedia'),info=node('div','detailProductInfo');
 media.append(photo(p,'photo detailPhoto'));info.append(node('span','tag',categoryName(p.category_id)),node('h3','detailProductTitle',p.name),node('span','detailAvailability','Feito sob encomenda'));
 if(p.material||p.size){const specs=node('dl','specs');if(p.material)specs.append(node('dt','','Material'),node('dd','',p.material));if(p.size)specs.append(node('dt','','Tamanho'),node('dd','',p.size));info.append(specs);}
 if(p.description)info.append(node('p','detailDescription',p.description));
 const b=node('button','primary detailAction',linkFor(p)?'Solicitar orçamento pelo WhatsApp ↗':'Contato ainda não configurado');b.disabled=!linkFor(p);b.onclick=()=>contact(p);info.append(b);layout.append(media,info);d.append(layout);$('detail').showModal();
}
async function checkAdmin(){try{const rows=await request('/rest/v1/catalog_admins?select=user_id',{},true);return Array.isArray(rows)&&rows.length>0}catch{return false}}
function showAdmin(){
 $('adminMode').textContent=online?'Área restrita. Entre com a conta autorizada no Supabase.':'Modo de prévia local: os dados são guardados apenas neste navegador e não ficam disponíveis para outros visitantes. Configure o Supabase antes de publicar.';
 $('loginForm').hidden=!online||isAdmin;$('adminPanel').hidden=!isAdmin;$('logout').hidden=!online;
 if(isAdmin)renderAdmin();
}
function row(text,buttons){const r=node('div','adminRow');r.append(node('span','',text));for(const [label,fn,cls] of buttons){const b=node('button','ghost '+(cls||''),label);b.type='button';b.onclick=fn;r.append(b)}return r}
function renderAdmin(){
 const list=$('adminProducts');list.replaceChildren();if(!data.products.length)list.append(node('p','hint','Nenhum modelo cadastrado.'));
 const adminQuery=norm($('adminSearch').value);
 for(const p of data.products.filter(p=>norm(p.name+' '+categoryName(p.category_id)).includes(adminQuery)))list.append(row(p.name+' • '+categoryName(p.category_id)+' • '+(p.published?'Visível':'Oculto'),[['Editar',()=>edit(p)],['Excluir',()=>removeProduct(p),'danger']]));
 const cl=$('adminCategories');cl.replaceChildren();for(const c of data.categories)cl.append(row(c.name,[['Renomear',()=>renameCategory(c)],['Excluir',()=>removeCategory(c),'danger']]));
 const select=$('productForm').elements.category_id,current=select.value;select.replaceChildren();for(const c of data.categories){const o=node('option','',c.name);o.value=c.id;select.append(o)}if([...select.options].some(o=>o.value===current))select.value=current;
 $('settingsForm').elements.whatsapp.value=data.settings.whatsapp||'';
}
function edit(p){const f=$('productForm');f.reset();f.hidden=false;$('formTitle').textContent=p?'Editar modelo':'Novo modelo';for(const k of ['id','name','category_id','material','size','description'])if(p?.[k]!=null)f.elements[k].value=p[k];f.elements.published.checked=p?p.published:true;f.scrollIntoView({behavior:'smooth',block:'start'});f.elements.name.focus()}
async function operate(fn,msg){status('Salvando…');try{await fn();await load();status(msg)}catch(e){status(e.message||'Não foi possível salvar.',true)}}
async function upload(file){if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Escolha JPG, PNG ou WebP de até 5 MB.');if(!online)return await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[file.type];const path=crypto.randomUUID()+'.'+ext;await request('/storage/v1/object/catalog-photos/'+path,{method:'POST',headers:{'Content-Type':file.type},body:file},true);return base+'/storage/v1/object/public/catalog-photos/'+path}
async function removeProduct(p){if(!confirm('Excluir '+p.name+'?'))return;await operate(async()=>{if(online)await request('/rest/v1/products?id=eq.'+encodeURIComponent(p.id),{method:'DELETE'},true);else{data.products=data.products.filter(x=>x.id!==p.id);saveLocal()}},'Modelo excluído.');}
async function renameCategory(c){const name=prompt('Novo nome da categoria:',c.name)?.trim();if(!name||name===c.name)return;await operate(async()=>{if(name.length>60)throw Error('Use até 60 caracteres.');if(data.categories.some(x=>x.id!==c.id&&norm(x.name)===norm(name)))throw Error('Categoria já existe.');if(online)await request('/rest/v1/categories?id=eq.'+encodeURIComponent(c.id),json('PATCH',{name}),true);else{c.name=name;saveLocal()}},'Categoria atualizada.')}
async function removeCategory(c){if(data.products.some(p=>p.category_id===c.id)){status('Mova ou exclua os modelos desta categoria antes.',true);return}if(!confirm('Excluir categoria '+c.name+'?'))return;await operate(async()=>{if(online)await request('/rest/v1/categories?id=eq.'+encodeURIComponent(c.id),{method:'DELETE'},true);else{data.categories=data.categories.filter(x=>x.id!==c.id);saveLocal()}},'Categoria excluída.')}
$('adminOpen').onclick=()=>{if(!online&&!localPreview)return;if(!online)isAdmin=true;showAdmin();$('admin').showModal()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('search').oninput=()=>{visibleLimit=24;render();};$('sortProducts').onchange=()=>{visibleLimit=24;render();};$('clearFilter').onclick=resetFilters;$('loadMore').onclick=()=>{visibleLimit+=24;render();};$('adminSearch').oninput=renderAdmin;$('newProduct').onclick=()=>edit();$('cancelProduct').onclick=()=>$('productForm').hidden=true;
$('loginForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;status('Entrando…');try{session=await request('/auth/v1/token?grant_type=password',json('POST',{email:f.elements.email.value,password:f.elements.password.value}));isAdmin=await checkAdmin();if(!isAdmin){session=null;throw Error('Esta conta não possui autorização administrativa.')}sessionStorage.setItem('goyart_session',JSON.stringify(session));f.reset();await load();showAdmin();status('Bem-vindo!')}catch(err){status(err.message,true)}};
$('logout').onclick=async()=>{try{await request('/auth/v1/logout',{method:'POST'},true)}catch{}session=null;isAdmin=false;sessionStorage.removeItem('goyart_session');await load();showAdmin();status('Você saiu.')};
$('productForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,old=data.products.find(p=>p.id===f.elements.id.value);const values={};for(const k of ['name','category_id','material','size','description'])values[k]=f.elements[k].value.trim();values.published=f.elements.published.checked;values.image_url=old?.image_url||'';const file=f.elements.photo.files[0];const btn=f.querySelector('[type=submit]');btn.disabled=true;await operate(async()=>{if(!values.name||!values.category_id)throw Error('Preencha nome e categoria.');if(file)values.image_url=await upload(file);if(online){await request('/rest/v1/products'+(old?'?id=eq.'+encodeURIComponent(old.id):''),json(old?'PATCH':'POST',values),true)}else{if(old)Object.assign(old,values);else data.products.unshift({...values,id:crypto.randomUUID()});saveLocal()}f.hidden=true;},'Modelo salvo.');btn.disabled=false};
$('categoryForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,name=f.elements.name.value.trim();await operate(async()=>{if(!name||data.categories.some(c=>norm(c.name)===norm(name)))throw Error('Informe uma categoria nova.');if(online)await request('/rest/v1/categories',json('POST',{name}),true);else{data.categories.push({name,id:crypto.randomUUID()});saveLocal()}f.reset()},'Categoria adicionada.')};
$('settingsForm').onsubmit=async e=>{e.preventDefault();const number=e.currentTarget.elements.whatsapp.value.trim();await operate(async()=>{if(number&&!/^\d{10,15}$/.test(number))throw Error('Informe apenas os números com DDI e DDD.');if(online)await request('/rest/v1/settings?id=eq.1',json('PATCH',{whatsapp:number}),true);else{data.settings.whatsapp=number;saveLocal()}},'Contato atualizado.')};
(async()=>{if(online){try{session=JSON.parse(sessionStorage.getItem('goyart_session'));if(session)isAdmin=await checkAdmin();if(!isAdmin){session=null;sessionStorage.removeItem('goyart_session')}}catch{session=null;isAdmin=false}}await load()})();
