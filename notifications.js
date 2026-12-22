(() => {
  const page=document.body.dataset.page;
  const key='pokefolio-sealed-alerts-v1';
  const read=()=>{try{const a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a:[]}catch{return []}};
  const money=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'USD'}).format(n);
  const data=window.POKE_SEALED_DATA||{products:[]};
  const products=new Map(data.products.map(p=>[p.id,p]));
  const matches=a=>{
    const p=products.get(a.id);
    if(!p||!Number.isFinite(p.price)||p.price<=0)return null;
    let threshold=a.target,measured=p.price;
    if(a.rule==='average'){
      const h=(p.history||[]).filter(x=>x.date!==data.updated&&Number.isFinite(x.price)&&x.price>0);
      if(!h.length)return null;
      threshold=h.reduce((s,x)=>s+x.price,0)/h.length;
    }else if(a.rule==='unit')measured/=Math.max(1,Number(a.units)||1);
    else if(a.rule!=='target')return null;
    if(!Number.isFinite(threshold)||threshold<=0)return null;
    return measured<threshold?{p,measured,threshold}:null;
  };
  const nav=document.querySelector('.topbar nav');
  const link=document.createElement('a');link.href='notifications.html';nav.append(link);
  const panel=document.querySelector('.notifications-panel');
  const update=()=>{
    const hits=read().map(matches).filter(Boolean);
    link.textContent='Notifications ('+hits.length+')';
    if(page==='notifications')link.setAttribute('aria-current','page');
    const list=document.querySelector('#notification-list');
    if(!list||page!=='notifications')return;
    list.replaceChildren();
    if(!hits.length){
      const p=document.createElement('p');p.textContent='Aucun seuil franchi pour le dernier relevé. Crée une alerte dans Produits scellés.';list.append(p);return;
    }
    hits.forEach(({p,measured,threshold})=>{
      const row=document.createElement('article');row.className='owned-row';
      const text=document.createElement('span');
      text.textContent=p.name+' · '+money(measured)+' comparés à '+money(threshold)+' · relevé '+(data.updated||'inconnu');
      const action=document.createElement('a');action.href='scelles.html';action.textContent='Voir les produits →';
      row.append(text,action);list.append(row);
    });
  };
  window.addEventListener('storage',update);
  window.addEventListener('poke-alerts-changed',update);
  update();
})();
