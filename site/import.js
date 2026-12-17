'use strict';
(() => {
 const el=id=>document.getElementById(id);
 let entries=[], urls=[], busy=false;
 const clearUrls=()=>{for(const url of urls) URL.revokeObjectURL(url);urls=[];};
 function update(){
  const checked=entries.filter(x=>x.checkbox.checked).length;
  el('importCount').textContent=checked+' de '+entries.length+' selecionados';
  el('importStart').disabled=busy||!checked||!el('importRights').checked||!isAdmin||!online;
 }
 function message(msg,error=false){el('importStatus').textContent=msg;el('importStatus').style.color=error?'#ffadad':'';}
 el('importFiles').addEventListener('change',async()=>{
  if(busy)return;
  clearUrls();entries=[];el('importRows').replaceChildren();el('importPreview').hidden=true;el('importRights').checked=false;el('importPublish').checked=false;
  try{
   const files=[...el('importFiles').files], manifest=files.find(f=>f.name==='catalogo.json');
   if(!manifest)throw Error('Selecione a pasta que contém catalogo.json e fotos.');
   const raw=JSON.parse(await manifest.text());if(!Array.isArray(raw.produtos)||raw.produtos.length>300)throw Error('Arquivo de catálogo inválido.');
   const photos=new Map(files.filter(f=>f.type==='image/webp'||f.type==='image/jpeg'||f.type==='image/png').map(f=>[f.name,f]));
   for(const p of raw.produtos){
    if(typeof p.nome!=='string'||!p.nome.trim()||p.nome.length>100||typeof p.categoria!=='string'||!p.categoria.trim()||p.categoria.length>60)throw Error('Dados de produto inválidos.');
    const file=photos.get(p.foto);if(!file||file.size>5*1024*1024)throw Error('Foto ausente ou inválida: '+p.nome);
    const row=node('label','importRow'), checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.setAttribute('aria-label','Selecionar '+p.nome);
    const url=URL.createObjectURL(file);urls.push(url);const img=node('img');img.src=url;img.alt='';img.loading='lazy';
    const title=node('span','',p.nome);title.append(node('small','',p.categoria+' · '+(p.editada?'Imagem ilustrativa editada':'Referência original')));
    row.append(checkbox,img,title);el('importRows').append(row);checkbox.addEventListener('change',update);entries.push({p,file,checkbox});
   }
   el('importPreview').hidden=false;message(online?'Revise as imagens e selecione os produtos.':'Importação disponível após configurar o Supabase e entrar como administrador.');update();
  }catch(e){clearUrls();entries=[];el('importRows').replaceChildren();message(e.message,true);el('importPreview').hidden=false;update();}
 });
 el('selectImport').onclick=()=>{if(!busy){entries.forEach(x=>x.checkbox.checked=true);update();}};
 el('clearImport').onclick=()=>{if(!busy){entries.forEach(x=>x.checkbox.checked=false);update();}};
 el('importRights').onchange=update;
 el('importStart').onclick=async()=>{
  if(busy||!isAdmin||!online||!el('importRights').checked)return;
  const chosen=entries.filter(x=>x.checkbox.checked);if(!chosen.length)return;
  const publish=el('importPublish').checked;
  if(!confirm('Importar '+chosen.length+' modelos '+(publish?'visíveis no catálogo':'como ocultos')+'? Os existentes com mesmo nome e categoria serão preservados.'))return;
  busy=true;update();const locked=[el('importFiles'),el('selectImport'),el('clearImport'),el('importRights'),el('importPublish'),el('logout'),...entries.map(x=>x.checkbox)];locked.forEach(x=>x.disabled=true);
  const progress=el('importProgress');progress.hidden=false;progress.max=chosen.length;progress.value=0;let added=0,skipped=0,failures=[];
  try{
   // Fresh database state, not a stale local snapshot.
   const [categories,products]=await Promise.all([request('/rest/v1/categories?select=*',{},true),request('/rest/v1/products?select=id,name,category_id',{},true)]);
   for(const {p,file,checkbox} of chosen){
    message('Importando '+(progress.value+1)+' de '+chosen.length+': '+p.nome);
    try {
     let c=categories.find(c=>norm(c.name)===norm(p.categoria));
     if(!c){const rows=await request('/rest/v1/categories',json('POST',{name:p.categoria}),true);c=rows[0];if(!c?.id)throw Error('Categoria não criada.');categories.push(c);}
     if(products.some(x=>x.category_id===c.id&&norm(x.name)===norm(p.nome))){skipped++;checkbox.checked=false;continue;}
     const image_url=await upload(file);
     const values={name:p.nome,category_id:c.id,material:'',size:'',description:String(p.descricao||'Imagem ilustrativa de referência. Consulte material, tamanho, cores e disponibilidade.').slice(0,1200),image_url,published:publish};
     const rows=await request('/rest/v1/products',json('POST',values),true);
     if(!rows?.[0]?.id)throw Error('Cadastro não confirmado.');
     products.push(rows[0]);added++;checkbox.checked=false;
    }catch(e){failures.push(p.nome+': '+e.message);}
    finally{progress.value++;}
   }
   await load();
   message('Concluído: '+added+' importados, '+skipped+' já existentes, '+failures.length+' falharam.'+(failures.length?' '+failures.join(' | '):''),!!failures.length);
  }catch(e){message('Importação interrompida: '+e.message,true);}
  finally{busy=false;locked.forEach(x=>x.disabled=false);update();}
 };
})();
