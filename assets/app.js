'use strict';
(() => {
  const $=id=>document.getElementById(id), form=$('invoice-form');
  const key='wassef-invoice-studio-v1';
  const fields=['seller_name','seller_phone','seller_email','seller_website','seller_address','buyer_name','buyer_phone','buyer_email','buyer_address','date','due','currency','discount','delivery','paid','notes'];
  let currentId=null, timer, renderBusy=false, pendingRender=null;
  const read=(suffix,fallback)=>{try{const value=localStorage.getItem(key+suffix);return value?JSON.parse(value):fallback;}catch(_){return fallback;}};
  const write=(suffix,value)=>{try{localStorage.setItem(key+suffix,JSON.stringify(value));return true;}catch(_){return false;}};
  const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Beirut',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const defaults=()=>({seller_name:'Wassef bzeih',seller_phone:'+1 (780) 667-6607',seller_email:'',seller_website:'hmastore.com',seller_address:'',buyer_name:'',buyer_phone:'',buyer_email:'',buyer_address:'',date:today(),due:'On receipt',currency:'EUR',discount:'0.00',delivery:'0.00',paid:'0.00',notes:'',paidFull:false,items:[{description:'',quantity:'1',price:'0.00'}]});
  const element=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;};
  const money=(n,currency)=>new Intl.NumberFormat('en-GB',{style:'currency',currency}).format(n/100);
  function message(text,error=false){const box=$('app-message');box.textContent=text;box.hidden=!text;box.classList.toggle('error',error);}
  function cents(value,label,strict){
    if(typeof value!=='string'||!/^(0|[1-9]\d{0,6})(\.\d{1,2})?$/.test(value)){
      if(strict)throw new Error(`Check ${label}. Use a positive amount with up to two decimals.`);return 0;
    }
    const [whole,fraction='']=value.split('.');return Number(whole)*100+Number(fraction.padEnd(2,'0'));
  }
  function addItem(data={description:'',quantity:'1',price:'0.00'}){
    if($('items-editor').children.length>=100){message('You can add up to 100 products to an invoice.',true);return;}
    const row=element('div','product-editor'), heading=element('div','product-title'), remove=element('button','product-remove','×');
    remove.type='button';remove.setAttribute('aria-label','Remove product');heading.append(element('span','','PRODUCT'),remove);
    const descLabel=element('label','','Description'), desc=element('input');desc.type='text';desc.required=true;desc.maxLength=180;desc.placeholder='Product, colour, size…';desc.value=String(data.description??'');desc.dir='auto';desc.dataset.field='description';descLabel.append(desc);
    const pricing=element('div','product-pricing');
    for(const [name,label,min,max,step] of [['quantity','Qty','1','9999','1'],['price','Unit price','0','9999999.99','0.01']]){
      const l=element('label','',label),input=element('input');input.type='number';input.min=min;input.max=max;input.step=step;input.required=true;input.inputMode=name==='quantity'?'numeric':'decimal';input.value=String(data[name]??(name==='quantity'?'1':'0.00'));input.dataset.field=name;l.append(input);pricing.append(l);
    }
    const amount=element('p','product-amount');amount.append(element('span','','Amount'),element('strong','','—'));
    row.append(heading,descLabel,pricing,amount);$('items-editor').append(row);
    remove.addEventListener('click',()=>{if($('items-editor').children.length>1){row.remove();changed();}});
    updateItemButtons();return row;
  }
  function updateItemButtons(){
    const rows=[...$('items-editor').children];
    rows.forEach((row,i)=>{row.querySelector('.product-title span').textContent='PRODUCT '+(i+1);row.querySelector('.product-remove').disabled=rows.length===1;});
    $('product-count').textContent=rows.length+' '+(rows.length===1?'item':'items');$('add-product').disabled=rows.length>=100;
  }
  function rawData(){
    const r=Object.fromEntries(fields.map(k=>[k,$(k).value]));
    r.items=[...$('items-editor').children].map(row=>Object.fromEntries([...row.querySelectorAll('[data-field]')].map(i=>[i.dataset.field,i.value])));
    r.paidFull=$('paid-full').checked;return r;
  }
  function invoice(raw,strict=false){
    const d={};
    for(const name of fields)d[name]=String(raw[name]??'').trim();
    if(!['EUR','USD'].includes(d.currency)){if(strict)throw new Error('Choose a supported currency.');d.currency='EUR';}
    if(strict&&(!d.seller_name||!d.buyer_name))throw new Error('Add the sender and customer names.');
    d.seller_name=d.seller_name||'Your name';d.buyer_name=d.buyer_name||'Customer name';
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||Number.isNaN(new Date(d.date+'T12:00:00Z').getTime())||new Date(d.date+'T12:00:00Z').toISOString().slice(0,10)!==d.date){if(strict)throw new Error('Choose a valid invoice date.');d.date=today();}
    if(!Array.isArray(raw.items)||!raw.items.length||raw.items.length>100)throw new Error('Add between 1 and 100 products.');
    d.subtotal=0;d.items=raw.items.map((r,i)=>{
      const description=String(r.description??'').trim();
      if(strict&&!description)throw new Error('Add a description for product '+(i+1)+'.');
      let quantity=/^[1-9]\d{0,3}$/.test(r.quantity)?Number(r.quantity):1;
      if(strict&&!/^[1-9]\d{0,3}$/.test(r.quantity))throw new Error('Product quantities must be whole numbers from 1 to 9999.');
      const price=cents(r.price,'unit price for product '+(i+1),strict),amount=quantity*price;
      d.subtotal+=amount;return {description:description||'Product description',quantity,price,amount};
    });
    d.discount=cents(raw.discount,'discount',strict);d.delivery=cents(raw.delivery,'delivery',strict);
    if(strict&&d.discount>d.subtotal)throw new Error('The discount cannot exceed the product subtotal.');
    if(!strict)d.discount=Math.min(d.discount,d.subtotal);
    d.total=d.subtotal-d.discount+d.delivery;
    if(d.total>999999999||d.subtotal>999999999)throw new Error('The invoice total exceeds the supported limit.');
    d.paid=raw.paidFull?d.total:cents(raw.paid,'amount paid',strict);
    if(strict&&d.paid>d.total)throw new Error('The paid amount cannot exceed the invoice total.');
    if(!strict)d.paid=Math.min(d.paid,d.total);
    d.balance=d.total-d.paid;d.status=d.total>0&&d.balance===0?'Paid':d.paid>0?'Partially paid':'Unpaid';return d;
  }
  function apply(raw){
    const r={...defaults(),...raw};
    for(const name of fields)$(name).value=typeof r[name]==='string'?r[name]:defaults()[name];
    if(!['EUR','USD'].includes($('currency').value))$('currency').value='EUR';
    $('paid-full').checked=r.paidFull===true;$('paid').disabled=$('paid-full').checked;
    $('items-editor').replaceChildren();
    (Array.isArray(r.items)&&r.items.length?r.items:defaults().items).slice(0,100).forEach(it=>addItem(it&&typeof it==='object'?it:{}));
  }
  async function renderLatest(d){
    pendingRender=d;
    if(renderBusy){while(renderBusy)await new Promise(resolve=>setTimeout(resolve,25));return;}
    renderBusy=true;
    try{while(pendingRender){const next=pendingRender;pendingRender=null;await window.haiSetInvoice(next);}}
    finally{renderBusy=false;}
  }
  function syncPreview(){
    updateItemButtons();const raw=rawData();
    try{
      const d=invoice(raw);
      if(raw.paidFull){$('paid').value=(d.paid/100).toFixed(2);raw.paid=$('paid').value;}
      $('total-preview').textContent=money(d.total,d.currency);$('balance-preview').textContent=money(d.balance,d.currency);
      [...$('items-editor').children].forEach((r,i)=>r.querySelector('.product-amount strong').textContent=money(d.items[i].amount,d.currency));
      renderLatest(d).catch(e=>message('Preview could not be prepared: '+e.message,true));
    }catch(e){message(e.message,true);$('hai-download').disabled=true;}
    const saved=write('-draft',{id:currentId,data:raw});
    write('-seller',Object.fromEntries(['seller_name','seller_phone','seller_email','seller_address','seller_website','currency'].map(k=>[k,raw[k]])));
    $('draft-status').textContent=saved?'Draft saved in this browser':'Local saving unavailable';
  }
  function changed(){message('');clearTimeout(timer);timer=setTimeout(syncPreview,180);}
  function validate(){
    let valid;
    try{valid=invoice(rawData(),true);}catch(e){message(e.message,true);setTab(false);return null;}
    if(!form.checkValidity()){
      setTab(false);[...form.querySelectorAll(':invalid')].forEach(i=>{const d=i.closest('details');if(d)d.open=true;});form.reportValidity();message('Check the highlighted fields before continuing.',true);return null;
    }
    return valid;
  }
  function setTab(preview){document.body.classList.toggle('preview-active',preview);$('edit-tab').setAttribute('aria-selected',String(!preview));$('preview-tab').setAttribute('aria-selected',String(preview));}
  function savedRecords(){const list=read('-saved',[]);return Array.isArray(list)?list.filter(r=>r&&typeof r.id==='string'&&r.data&&typeof r.data==='object'):[];}
  function renderSaved(){
    const all=savedRecords(),q=$('saved-search').value.trim().toLocaleLowerCase();$('saved-count').textContent=String(all.length);$('saved-list').replaceChildren();
    const records=all.filter(r=>(String(r.data.buyer_name)+' '+String(r.data.date)).toLocaleLowerCase().includes(q));
    if(!records.length)$('saved-list').append(element('p','empty-saved',all.length?'No matching invoices.':'No saved invoices yet. Save your first invoice from the editor.'));
    for(const r of records){
      const row=element('div','saved-row'),info=element('div','saved-info'),actions=element('div','saved-actions');
      info.append(element('strong','',String(r.data.buyer_name||'Customer')));
      let summary=String(r.data.date||'');try{const d=invoice(r.data);summary+=' · '+money(d.total,d.currency)+' · '+d.status;}catch(_){}
      info.append(element('small','',summary));
      const open=element('button','','Open'),remove=element('button','delete-saved','Delete');open.type=remove.type='button';
      open.addEventListener('click',()=>{apply(r.data);currentId=r.id;syncPreview();$('saved-dialog').close();setTab(false);message('Saved invoice opened. Save again after making changes.');});
      remove.addEventListener('click',()=>{
        if(!confirm('Delete this invoice from this browser? Downloaded PDFs are kept.'))return;
        if(!write('-saved',savedRecords().filter(x=>x.id!==r.id))){message('Could not update saved invoices in this browser.',true);return;}
        if(currentId===r.id)currentId=null;renderSaved();
      });
      actions.append(open,remove);row.append(info,actions);$('saved-list').append(row);
    }
  }
  form.addEventListener('input',changed);form.addEventListener('change',changed);
  $('paid-full').addEventListener('change',()=>{$('paid').disabled=$('paid-full').checked;syncPreview();});
  $('add-product').addEventListener('click',()=>{const row=addItem();if(row)row.querySelector('input').focus();changed();});
  form.addEventListener('submit',e=>{
    e.preventDefault();if(!validate())return;clearTimeout(timer);syncPreview();
    const all=savedRecords(),data=rawData(),id=currentId||crypto.randomUUID();
    const updated=[{id,data,updated:new Date().toISOString()},...all.filter(r=>r.id!==id)];
    if(!write('-saved',updated)){message('Could not save in this browser. Download the PDF to keep a copy.',true);return;}
    currentId=id;write('-draft',{id,data});renderSaved();message('Invoice saved in this browser. You can find it in Saved invoices.');
  });
  $('hai-download').addEventListener('click',async()=>{
    const d=validate();if(!d)return;clearTimeout(timer);message('');$('hai-download').disabled=true;
    try{await renderLatest(d);await window.haiDownloadInvoice();}catch(e){message('Could not create the PDF. '+e.message,true);}
    finally{$('hai-download').disabled=false;}
  });
  $('hai-print').addEventListener('click',async()=>{const d=validate();if(!d)return;clearTimeout(timer);await renderLatest(d);window.print();});
  $('new-invoice').addEventListener('click',()=>{
    const r=rawData();if((r.buyer_name||r.items.some(i=>i.description))&&!confirm('Start a new invoice? This replaces the current draft. Saved invoices are kept.'))return;
    const seller=Object.fromEntries(['seller_name','seller_phone','seller_email','seller_address','seller_website','currency'].map(k=>[k,r[k]]));
    apply({...defaults(),...seller});currentId=null;syncPreview();setTab(false);message('New invoice ready. Your sender details have been kept.');
  });
  $('saved-open').addEventListener('click',()=>{renderSaved();$('saved-dialog').showModal();});$('saved-close').addEventListener('click',()=>$('saved-dialog').close());$('saved-search').addEventListener('input',renderSaved);
  $('edit-tab').addEventListener('click',()=>setTab(false));$('preview-tab').addEventListener('click',()=>{setTab(true);clearTimeout(timer);syncPreview();});
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();form.requestSubmit();}});
  const seller=read('-seller',{}),draft=read('-draft',null);
  apply({...defaults(),...(seller&&typeof seller==='object'?seller:{}),...(draft?.data&&typeof draft.data==='object'?draft.data:{})});
  currentId=typeof draft?.id==='string'?draft.id:null;renderSaved();syncPreview();
})();
