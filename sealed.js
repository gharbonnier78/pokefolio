(() => {
  const $ = id => document.getElementById(id);
  const catalog = window.POKE_SEALED_DATA || { products: [] };
  const products = catalog.products || [];
  const storageKey = 'pokefolio-sealed-alerts-v1';
  let alerts = [];
  try { alerts = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch {}
  if (!Array.isArray(alerts)) alerts = [];
  let selected = null, limit = 24;
  const usd = n => window.pokeMoneyUSD ? window.pokeMoneyUSD(n) : new Intl.NumberFormat('fr-FR', {style:'currency', currency:'USD'}).format(n);
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const save = () => { try { localStorage.setItem(storageKey, JSON.stringify(alerts)); } catch {} };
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
  const updateFxNote=()=>{fxNote.textContent=window.pokeFxNote||'Conversion indisponible.'};
  document.querySelector('.sealed-source').after(fxNote);
  updateFxNote();
  window.addEventListener('poke-fx-updated',()=>{updateFxNote();render();if(selected)choose(selected)});
  function choose(p) {
    selected = p;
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
  function render() {
    const q = norm($('sealed-search').value), type = $('sealed-type').value;
    const filtered = products.filter(p => (!type || p.type === type) && norm(p.name+' '+p.set).includes(q));
    const grid = $('sealed-grid'); grid.replaceChildren();
    filtered.slice(0,limit).forEach(p => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'sealed-item';
      const image = document.createElement('img'); image.alt = ''; image.loading = 'lazy';
      if (p.image && /^https:\/\//.test(p.image)) image.src = p.image;
      const name = document.createElement('strong'); name.textContent = p.name;
      const cost = document.createElement('span'); cost.textContent = price(p) ? usd(price(p)) : 'Prix indisponible';
      button.append(image,name,cost); button.addEventListener('click',()=>choose(p)); grid.append(button);
    });
    $('sealed-more').hidden = limit >= filtered.length;
    $('sealed-status').textContent = products.length ? filtered.length+' produit(s) · relevé du '+catalog.updated+' · prix TCGplayer en USD' : 'Catalogue indisponible. Lance la synchronisation des données.';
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
  $('sealed-type').addEventListener('change',()=>{limit=24;render()});
  $('sealed-more').addEventListener('click',()=>{limit+=24;render()});
  $('sealed-rule').addEventListener('change',()=>{
    const rule=$('sealed-rule').value;
    $('sealed-target-label').hidden=rule==='average';
    $('sealed-units-label').hidden=rule!=='unit';
  });
  $('sealed-alert-form').addEventListener('submit',async e=>{
    e.preventDefault(); if (!selected) return;
    const rule=$('sealed-rule').value, target=Number($('sealed-target').value);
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
