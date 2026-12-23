(() => {
  const $ = id => document.getElementById(id);
  const catalog = window.POKE_SEALED_DATA || { products: [] };
  const products = catalog.products || [];
  const storageKey = 'pokefolio-sealed-alerts-v1';
  let alerts = [];
  try { alerts = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch {}
  if (!Array.isArray(alerts)) alerts = [];
  let selected = null, limit = 24;
  const usd = n => window.PokeDisplay ? window.PokeDisplay.format(n,'USD') : window.pokeMoneyUSD ? window.pokeMoneyUSD(n) : new Intl.NumberFormat('fr-FR', {style:'currency', currency:'USD'}).format(n);
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const save = () => { try { const topic = window.pokeNtfyTopic ? window.pokeNtfyTopic() : null; if (topic) alerts.forEach(a => { a.topic = topic; }); localStorage.setItem(storageKey, JSON.stringify(alerts)); window.dispatchEvent(new Event('poke-alerts-changed')); } catch {} };
  const price = p => typeof p?.price === 'number' && p.price > 0 ? p.price : null;
  const history = p => (p.history || []).filter(x => Number.isFinite(x.price) && x.price > 0).sort((a,b) => a.date.localeCompare(b.date));
  const average = p => { const h = history(p).filter(x=>x.date!==catalog.updated); return h.length ? h.reduce((s,x) => s+x.price,0)/h.length : null; };
  const matches = a => {
    const p = products.find(x => x.id === a.id), current = price(p);
    if (!current) return false;
    const threshold = a.rule === 'target' || a.rule === 'unit' ? a.target : average(p);
    const measured = a.rule === 'unit' ? current / Math.max(1, a.units || 1) : current;
    return threshold !== null && measured < threshold;
  };
  function chart(p) {
    const h = history(p);
    if (h.length < 2) return '<span>Courbe disponible après deux relevés à des dates différentes.</span>';
    const min = Math.min(...h.map(x=>x.price)), max = Math.max(...h.map(x=>x.price)), range = max-min || 1;
    const start=Date.parse(h[0].date), end=Date.parse(h.at(-1).date);
    const points = h.map(x => [12+(Date.parse(x.date)-start)*276/(end-start || 1), 105-(x.price-min)*86/range]);
    const path = points.map(([x,y],i) => (i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join(' ');
    return '<svg viewBox="0 0 300 125" role="img" aria-label="Évolution des prix enregistrés"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="'+points.at(-1)[0]+'" cy="'+points.at(-1)[1]+'" r="4" fill="currentColor"/></svg>';
  }
  const fxNote=document.createElement('p');
  fxNote.className='sealed-source';
  const updateFxNote=()=>{fxNote.textContent=window.pokeFxNote?.()||'Conversion indisponible.'};
  document.querySelector('.sealed-source').after(fxNote);
  updateFxNote();
  window.addEventListener('poke-fx-updated',()=>{updateFxNote();render();if(selected)choose(selected)});
  function choose(p) {
    selected = p;
    const match=Object.entries(releases.sealedGroups||{}).find(([,groups])=>groups.includes(p.set));
    showRelated(match?.[0]||'',p);
    const jump=$('sealed-cards-jump');if(jump)jump.hidden=false;
    $('sealed-title').textContent = p.name;
    const avg = average(p);
    $('sealed-price').textContent = (price(p) ? usd(price(p)) : 'Prix indisponible') + (avg ? ' · moyenne '+usd(avg) : '');
    $('sealed-chart').innerHTML = chart(p);
    const h = history(p);
    $('sealed-chart-note').textContent = h.length ? h[0].date+' → '+h.at(-1).date+' · '+h.length+' relevé(s)' : 'Aucun relevé disponible.';
    $('sealed-alert-add').disabled = false;
    const units = p.name.match(/(?:[0-9]+)\s*(?:pack|booster)/i);
    $('sealed-units').value = units ? parseInt(units[0],10) : 1;
    const link = $('sealed-buy');
    link.hidden = !/^https:\/\/(www\.)?tcgplayer\.com\//i.test(p.url || '');
    if (!link.hidden) link.href = p.url;
  }
  const releases=window.POKE_RELEASES||{sets:{},sealedGroups:{}};
  let relatedId='',relatedOffset=0,relatedObserver,relatedProduct;
  function showRelated(id,product){
    const panel=$('sealed-related'),grid=$('sealed-related-grid'),more=$('sealed-related-more');
    if(!panel||!grid)return;
    if(id===relatedId && product===relatedProduct)return;
    relatedId=id;relatedProduct=product;relatedOffset=0;grid.replaceChildren();relatedObserver?.disconnect();
    panel.hidden=false;
    const set=window.POKE_CARD_CACHE?.sets.find(s=>s.id===id);
    $('sealed-related-title').textContent=set?'Cartes · '+set.name:'Cartes du paquet';
    const booster=product?.type==='booster';
    $('sealed-related-note').textContent=!set?'Aucune liste de cartes associée avec certitude à ce produit.':
      'Liste de l’extension associée. '+(booster?'Certaines cartes peuvent être absentes de ce booster selon sa version.':'Ce coffret peut contenir plusieurs boosters ou des promos. Leur contenu exact peut varier.')+
      ' Les taux sont des estimations issues d’ouvertures documentées.';
    more.hidden=true;if(!id)return;
    const allCards=(window.POKE_CARD_CACHE?.cards||[]).filter(c=>c.set?.id===id);
    const packDefinitions=releases.sets[id]?.boosters||[];
    const namedPack=packDefinitions.find(b=>b.name && product?.name.toLowerCase().includes(b.name.toLowerCase()));
    const cards=namedPack?allCards.filter(c=>!window.POKE_CARD_CACHE.details[c.id]?.boosters || window.POKE_CARD_CACHE.details[c.id].boosters.some(b=>b.id===namedPack.id)):allCards;
    if(namedPack)$('sealed-related-note').textContent+=' Les cartes connues sont filtrées pour '+namedPack.name+'. Les autres restent à vérifier.';
    const loadOdds=async el=>{
      const c=el._card,line=el.querySelector('small');
      try{
        const detail=window.POKE_CARD_CACHE.details[c.id]||await fetch('https://api.tcgdex.net/v2/fr/cards/'+encodeURIComponent(c.id),{signal:AbortSignal.timeout(10000)}).then(r=>{if(!r.ok)throw Error();return r.json()});
        const packs=Math.max(1,Math.min(1000,Number($('related-packs')?.value)||1));
        const text=await window.PokeOdds.estimate({...c,api:detail},detail,packs);
        line.textContent=text;
      }catch{line.textContent='Taux indisponible.'}
    };
    if('IntersectionObserver' in window)relatedObserver=new IntersectionObserver(entries=>{
      entries.forEach(e=>{if(e.isIntersecting){relatedObserver.unobserve(e.target);loadOdds(e.target)}});
    },{rootMargin:'100px'});
    function add(){
      for(const c of cards.slice(relatedOffset,relatedOffset+24)){
        const a=document.createElement('a');a.href='index.html?set='+encodeURIComponent(id)+'&card='+encodeURIComponent(c.id);
        if(c.image){const img=document.createElement('img');img.src=c.image+'/low.webp';img.alt='';img.loading='lazy';a.append(img)}
        const name=document.createElement('strong');name.textContent=c.name+' · '+c.localId;
        const line=document.createElement('small');line.textContent='Taux en attente';
        a.append(name,line);
        const price=document.createElement('span'),amount=window.POKE_CARD_CACHE.details[c.id]?.pricing?.cardmarket?.trend;
        price.textContent=window.PokeDisplay?.format(amount)||'Prix indisponible';a.append(price);grid.append(a);
        a._card=c;a._loadOdds=()=>loadOdds(a);
        if(relatedObserver)relatedObserver.observe(a);else loadOdds(a);
      }
      relatedOffset+=24;more.hidden=relatedOffset>=cards.length;
    }
    $('related-packs').onchange=()=>{
      grid.querySelectorAll('a').forEach(a=>{if(a.getBoundingClientRect().bottom>=0 && a.getBoundingClientRect().top<innerHeight)a._loadOdds()});
    };
    more.onclick=add;add();
  }
  function render() {
    const q = norm($('sealed-search').value), type = $('sealed-type').value;
    const dates=window.POKE_RELEASES?.sealedDates||{};
    const filtered = products.filter(p => (!type || p.type === type) && norm(p.name+' '+p.set).includes(q))
      .sort((a,b)=>(dates[b.set]||'').localeCompare(dates[a.set]||''));
    const grid = $('sealed-grid'); grid.replaceChildren();
    filtered.slice(0,limit).forEach(p => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'sealed-item';
      const image = document.createElement('img'); image.alt = ''; image.loading = 'lazy';
      if (p.image && /^https:\/\//.test(p.image)) image.src = p.image;
      const name = document.createElement('strong'); name.textContent = p.name;
      const cost = document.createElement('span'); cost.textContent = price(p) ? usd(price(p)) : 'Prix indisponible';
      button.append(image,name,cost); button.addEventListener('click',()=>choose(p));
      const alert=document.createElement('button');alert.type='button';alert.className='quick-alert';alert.textContent='Créer une alerte';
      alert.addEventListener('click',()=>{choose(p);$('sealed-alert-form').scrollIntoView({behavior:'smooth',block:'center'});$('sealed-rule').focus()});
      const tile=document.createElement('div');tile.append(button,alert);grid.append(tile);
    });
    $('sealed-more').hidden = limit >= filtered.length;
    $('sealed-status').textContent = products.length ? filtered.length+' produit(s) · relevé du '+catalog.updated+' · source TCGplayer en USD' : 'Catalogue indisponible. Lance la synchronisation des données.';
  }
  function renderAlerts() {
    const container = $('sealed-alerts'); container.replaceChildren();
    if (!alerts.length) { container.textContent = 'Aucune alerte créée.'; return; }
    alerts.forEach(a => {
      const row = document.createElement('div'); row.className = 'sealed-alert-row';
      const p = products.find(x=>x.id===a.id), hit = matches(a);
      const text = document.createElement('span');
      text.textContent = (p?.name || a.name)+' · '+(a.rule==='unit'?'sous '+usd(a.target)+' / booster':a.rule==='target'?'sous '+usd(a.target):'sous la moyenne')+' · '+(hit?'ALERTE : seuil franchi':!p?'Produit indisponible':'En attente');
      if (hit) text.className = 'sealed-hit';
      const remove = document.createElement('button'); remove.type='button'; remove.textContent='Supprimer';
      remove.addEventListener('click',()=>{alerts=alerts.filter(x=>x!==a);save();renderAlerts()});
      row.append(text,remove);
      if(hit && p){
        const draft=document.createElement('a');
        const subject='Pokéfolio : seuil de prix atteint';
        const body=p.name+'\nPrix marché : '+usd(p.price)+'\nRelevé : '+catalog.updated+'\nVérifie le prix et les frais sur la boutique.\n'+(p.url||'');
        draft.href='mailto:?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
        draft.textContent='Préparer un e-mail';
        row.append(draft);
      }
      container.append(row);
      if (hit && a.notify && 'Notification' in window && Notification.permission==='granted' && !a.wasHit) {
        try { new Notification('Pokéfolio', {body: text.textContent}); } catch {}
      }
      a.wasHit = hit;
    }); save();
  }
  $('sealed-search').addEventListener('input',()=>{limit=24;render()});

  $('sealed-cards-jump')?.addEventListener('click',()=>$('sealed-related').scrollIntoView({behavior:'smooth',block:'start'}));
  $('sealed-type').addEventListener('change',()=>{limit=24;render()});
  $('sealed-more').addEventListener('click',()=>{limit+=24;render()});
  const targetLabel=$('sealed-target-label');
  if(targetLabel && window.PokeDisplay)targetLabel.firstChild.textContent='Prix cible en '+window.PokeDisplay.currency()+' · converti en USD pour le suivi ';
  $('sealed-rule').addEventListener('change',()=>{
    const rule=$('sealed-rule').value;
    $('sealed-target-label').hidden=rule==='average';
    $('sealed-units-label').hidden=rule!=='unit';
  });
  $('sealed-alert-form').addEventListener('submit',async e=>{
    e.preventDefault(); if (!selected) return;
    const rule=$('sealed-rule').value, input=Number($('sealed-target').value);
    const target=window.PokeDisplay?.convert(input,window.PokeDisplay.currency(),'USD')??input;
    const units=Math.floor(Number($('sealed-units').value));
    if (rule!=='average' && !(target>0)) return;
    if (rule==='unit' && !(units>0)) return;
    let notify=$('sealed-notify').checked;
    if (notify && 'Notification' in window) {
      try { notify=(await Notification.requestPermission())==='granted'; } catch { notify=false; }
    } else notify=false;
    alerts.push({id:selected.id,name:selected.name,rule,target,units,notify,wasHit:false});save();renderAlerts();
  });
  async function refreshPublished() {
    if (location.protocol==='file:') {
      $('sealed-status').textContent='Dernier relevé publié : '+(catalog.updated || 'indisponible')+'. Actualise les fichiers avec le script de synchronisation.';
      renderAlerts(); return;
    }
    try {
      const response=await fetch('sealed-data.js', {cache:'no-store'});
      if (!response.ok) throw new Error('Données indisponibles');
      const raw=await response.text(), prefix='window.POKE_SEALED_DATA = ';
      if (!raw.startsWith(prefix)) throw new Error('Format inconnu');
      const next=JSON.parse(raw.slice(prefix.length).trim().replace(/;$/, ''));
      if (!Array.isArray(next.products)) throw new Error('Catalogue invalide');
      products.splice(0,products.length,...next.products); catalog.updated=next.updated;
      if (selected) {
        const updated=products.find(p=>p.id===selected.id);
        if (updated) choose(updated);
        else {selected=null; $('sealed-alert-add').disabled=true; $('sealed-title').textContent='Produit indisponible';}
      }
      render(); renderAlerts();
    } catch {
      $('sealed-status').textContent='Actualisation indisponible. Dernier relevé affiché : '+(catalog.updated || 'inconnu')+'.';
    }
  }
  $('sealed-refresh').addEventListener('click',refreshPublished);
  if (location.protocol!=='file:') setInterval(refreshPublished, 60*60*1000);
  render(); renderAlerts();
})();
