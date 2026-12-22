(() => {
  const history=window.POKE_CARD_HISTORY||{};
  const dialog=document.querySelector('#card-dialog');
  const panel=document.createElement('section');
  panel.className='dialog-chart-wrap';
  const title=document.createElement('h3');
  title.textContent='Historique des relevés';
  const note=document.createElement('p');
  const link=document.createElement('a');
  link.textContent='Ouvrir la fiche publique ↗';
  const chart=document.createElement('div');
  panel.append(title,note,chart,link);
  dialog.querySelector('.dialog-info').append(panel);
  const format=n=>window.PokeDisplay?.format(n)??new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
  function display(){
    const url=window.POKE_CARD_PAGES?.[focusedCard?.id];
    link.hidden=!url;
    if(url)link.href=url;
    const points=(history[focusedCard?.id]||[]).filter(p=>Number.isFinite(p.price)&&p.price>0)
      .sort((a,b)=>a.date.localeCompare(b.date));
    chart.replaceChildren();
    note.textContent=points.length+' relevé(s) Cardmarket, affichage dans la devise choisie. Prix tendance observés, sans détail des ventes.';
    if(points.length<2){
      chart.textContent=points.length?'Premier relevé · '+points[0].date+' · '+format(points[0].price)+'. La courbe apparaîtra après un autre relevé.':'Aucun relevé enregistré pour cette carte.';
      return;
    }
    const min=Math.min(...points.map(p=>p.price)),max=Math.max(...points.map(p=>p.price));
    const start=Date.parse(points[0].date),end=Date.parse(points.at(-1).date);
    const coords=points.map(p=>[12+276*(Date.parse(p.date)-start)/(end-start||1),
      108-88*(p.price-min)/(max-min||1)]);
    const path=coords.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join(' ');
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 300 125');svg.setAttribute('role','img');
    svg.setAttribute('aria-label','Évolution des prix tendance enregistrés');
    const line=document.createElementNS(ns,'path');
    for(const [k,v] of Object.entries({d:path,fill:'none',stroke:'currentColor','stroke-width':'3'}))line.setAttribute(k,v);
    svg.append(line);chart.append(svg);
    const caption=document.createElement('p');
    caption.textContent=points[0].date+' · '+format(points[0].price)+' → '+points.at(-1).date+' · '+format(points.at(-1).price);
    chart.append(caption);
  }
  new MutationObserver(()=>{if(dialog.open)display()}).observe(dialog,{attributes:true,attributeFilter:['open']});
})();
