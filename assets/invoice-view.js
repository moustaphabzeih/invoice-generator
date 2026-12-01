'use strict';
(() => {
  const root=document.getElementById('hai-pages'), status=document.getElementById('hai-export-status'), button=document.getElementById('hai-download');
  const payload=JSON.parse(document.getElementById('hai-data').textContent); let d=payload.invoice;
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const text=(tag,cls,value)=>{const n=el(tag,cls,value);n.dir='auto';return n;};
  const money=cents=>new Intl.NumberFormat('en-GB',{style:'currency',currency:d.currency}).format(cents/100);
  const date=iso=>iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4);
  const pages=[];
  function contact(cls,name,lines){
    const block=el('div',cls);block.append(text('strong','hai-contact-name',name));
    lines.filter(Boolean).forEach(line=>block.append(text('div','hai-contact-line',line)));
    return block;
  }
  function createPage(){
    const page=el('article','hai-sheet'), body=el('div','hai-sheet-body');
    const top=el('header','hai-invoice-top');
    top.append(contact('hai-seller',d.seller_name,[d.seller_phone,d.seller_email,d.seller_website,d.seller_address]),el('h1','hai-invoice-title','INVOICE'));
    const meta=el('section','hai-invoice-meta'), buyer=contact('hai-buyer',d.buyer_name,[d.buyer_phone,d.buyer_email,d.buyer_address]);
    buyer.prepend(el('div','hai-small-label','BILL TO'));
    const details=el('dl','hai-invoice-dates');
    [['DATE',date(d.date)],...(d.due?[['DUE DATE',d.due]]:[]),['CURRENCY',d.currency]].forEach(([label,value])=>details.append(el('dt','',label),text('dd','',value)));
    meta.append(buyer,details);
    const table=el('table','hai-invoice-table'), thead=el('thead'), tr=el('tr');
    ['Description','Qty','Price','Amount'].forEach(v=>tr.append(el('th','',v)));thead.append(tr);
    const tbody=el('tbody');table.append(thead,tbody);body.append(top,meta,table);page.append(body,el('footer','hai-sheet-footer'));
    if(payload.demo)page.append(el('div','hai-demo-label','DEMO · SAMPLE DATA'));
    root.append(page);const part={page,body,tbody,table};pages.push(part);return part;
  }
  const tooTall=part=>part.body.getBoundingClientRect().bottom>part.page.getBoundingClientRect().top+1052;
  function row(item){
    const r=el('tr');r.append(text('td','hai-product-name',item.description),el('td','',String(item.quantity)),el('td','',money(item.price)),el('td','',money(item.amount)));return r;
  }
  function summary(){
    const section=el('section','hai-invoice-end'), notes=el('div','hai-invoice-notes');
    if(d.notes){notes.append(el('h2','','Notes'),text('p','',d.notes));}
    if(d.status==='Paid')notes.append(el('div','hai-paid-stamp','Paid'));
    const totals=el('dl','hai-invoice-totals');
    const values=[['Subtotal',d.subtotal]];
    if(d.discount)values.push(['Discount',-d.discount]);
    if(d.delivery)values.push(['Delivery',d.delivery]);
    values.push(['Total',d.total],['Paid',d.paid]);
    values.forEach(([name,amount])=>totals.append(el('dt','',name),el('dd','',money(amount))));
    totals.append(el('dt','hai-balance-label','BALANCE DUE'),el('dd','hai-balance-value',money(d.balance)));
    if(d.status==='Partially paid')notes.append(el('p','hai-partial','Partially paid'));
    section.append(notes,totals);return section;
  }
  async function build(){
    if(document.fonts)await document.fonts.ready;
    let part=createPage();
    for(const item of d.items){
      const r=row(item);part.tbody.append(r);
      if(tooTall(part)){
        r.remove();part=createPage();part.tbody.append(r);
        if(tooTall(part))throw new Error('A product description is too tall for this page.');
      }
    }
    const end=summary();part.body.append(end);
    if(tooTall(part)){end.remove();part=createPage();part.table.remove();part.body.append(end);}
    if(tooTall(part))throw new Error('Shorten the address or notes before exporting.');
    pages.forEach((p,i)=>{p.page.querySelector('.hai-sheet-footer').append(el('span','','Thank you for your purchase.'),el('span','',`${i+1} / ${pages.length}`));});
    button.disabled=false;status.textContent='Ready to download.';
  }
  window.haiDownloadInvoice=async function(){
    button.disabled=true;status.textContent='Creating PDF…';
    try{
      if(!window.jspdf || !window.html2canvas)throw new Error('PDF libraries could not load. Reload this page.');
      const pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
      pdf.setProperties({title:payload.demo?'Demo invoice':'Invoice',subject:'Customer invoice',creator:'H&A Store'});
      // Each measured A4 sheet is captured separately, preserving whole rows and Arabic text.
      for(let i=0;i<pages.length;i++){
        status.textContent=`Creating PDF… ${i+1} / ${pages.length}`;
        const canvas=await window.html2canvas(pages[i].page,{scale:2,backgroundColor:'#ffffff',logging:false,useCORS:false,windowWidth:1100,scrollX:0,scrollY:-window.scrollY});
        if(i)pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg',0.97),'JPEG',0,0,210,297,undefined,'FAST');
        canvas.width=0;canvas.height=0;
      }
      pdf.save((payload.demo?'DEMO_':'')+'HA_Invoice_'+d.date+'.pdf');
      status.textContent='PDF downloaded.';
    }catch(error){status.textContent='Could not download PDF. '+error.message;}
    finally{button.disabled=false;}
  };
  window.haiSetInvoice=async function(data){d=data;root.replaceChildren();pages.length=0;button.disabled=true;await build();};
})();
