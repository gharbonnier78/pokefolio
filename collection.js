(() => {
  const key='pokefolio-owned-v1', $=id=>document.getElementById(id);
  const catalog=window.POKE_CARD_CACHE||{cards:[],details:{}};
  const cards=new Map(catalog.cards.map(c=>[c.id,c]));
  const money=n=>window.PokeDisplay?.format(n)??new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
  const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  let owned=[];
  try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))owned=saved.filter(x=>cards.has(x.id)&&Number.isFinite(x.cost)&&x.cost>=0&&Number.isInteger(x.quantity)&&x.quantity>0)}catch{}
  const persist=()=>{localStorage.setItem(key,JSON.stringify(owned));render()};
  const label=c=>[c.name,c.set?.name||'',c.localId||'',c.id].filter(Boolean).join(' · ');
  const price=id=>{const p=catalog.details[id]?.pricing?.cardmarket?.trend;return Number.isFinite(p)&&p>0?p:null};
  const select=$('owned-card');
  const search=document.createElement('input');
  search.type='search';search.placeholder='Chercher un nom, une série ou un numéro';
  search.setAttribute('aria-label','Rechercher une carte pour le classeur');
  select.before(search);
  function options(){
    const q=normalize(search.value);
    const matches=catalog.cards.filter(c=>normalize(label(c)).includes(q)).slice(0,100);
    select.replaceChildren(...matches.map(c=>new Option(label(c),c.id)));
  }
  search.addEventListener('input',options);options();
  function render(){
    const list=$('owned-list');list.replaceChildren();
    let cost=0,valuedCost=0,value=0,missing=0,count=0;
    owned.forEach((item,index)=>{
      const c=cards.get(item.id),p=price(item.id),row=document.createElement('div');
      row.className='owned-row';count+=item.quantity;cost+=item.cost*item.quantity;
      if(p===null)missing+=item.quantity;else{value+=p*item.quantity;valuedCost+=item.cost*item.quantity}
      const text=document.createElement('span');
      text.textContent=label(c)+' · '+item.quantity+' ex. · '+item.condition+(item.grade?' '+item.grade:'')+' · achat '+money(item.cost)+'/ex. · '+(p===null?'cote indisponible':money(p)+'/ex. (tendance)');
      const remove=document.createElement('button');remove.type='button';remove.textContent='Retirer';
      remove.addEventListener('click',()=>{owned.splice(index,1);persist()});
      row.append(text,remove);list.append(row);
    });
    $('owned-totals').textContent=count+' exemplaire(s) · coût total '+money(cost)+' · valeur indicative des cartes cotées '+money(value)+' · écart sur cartes cotées '+money(value-valuedCost)+(missing?' · '+missing+' sans cote':'')+'. Frais et grades exclus.';
    $('owned-export').disabled=!owned.length;
  }
  $('collection-form').addEventListener('submit',e=>{
    e.preventDefault();
    const id=select.value,inputCost=Number($('owned-cost').value),cost=window.PokeDisplay?.convert(inputCost,window.PokeDisplay.currency(),'EUR')??inputCost,quantity=Number($('owned-quantity').value);
    if(!cards.has(id)||!Number.isFinite(cost)||cost<0||!Number.isInteger(quantity)||quantity<1)return;
    owned.push({id,cost,quantity,condition:$('owned-condition').value,grade:$('owned-grade').value.trim()});
    persist();$('owned-status').textContent='Carte ajoutée au classeur.';
  });
  $('owned-export').addEventListener('click',()=>{
    const quote=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
    const rows=[['Carte','Identifiant','Quantité','État','Note','Coût unitaire EUR','Cote indicative EUR']];
    owned.forEach(x=>rows.push([cards.get(x.id).name,x.id,x.quantity,x.condition,x.grade,x.cost,price(x.id)??'']));
    const blob=new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(';')).join('\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='pokefolio-classeur.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  window.pokeCollection={export:()=>owned.slice(),import:items=>{
    if(!Array.isArray(items))return;
    for(const x of items)if(x&&cards.has(x.id)&&Number.isFinite(x.cost)&&x.cost>=0&&Number.isInteger(x.quantity)&&x.quantity>0&&x.quantity<=9999&&typeof x.condition==='string'&&!owned.some(y=>JSON.stringify(y)===JSON.stringify(x)))owned.push({id:x.id,cost:x.cost,quantity:x.quantity,condition:x.condition.slice(0,40),grade:String(x.grade||'').slice(0,20)});
    persist();
  }};
  const costInput=$('owned-cost'),costLabel=document.querySelector('label[for="owned-cost"]');
  if(costLabel && window.PokeDisplay)costLabel.textContent='Prix d’achat unitaire ('+window.PokeDisplay.currency()+')';
  render();
})();
