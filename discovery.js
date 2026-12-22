(() => {
  const releases=window.POKE_RELEASES||{sets:{},sealedDates:{}};
  const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const dateLabel=d=>d?new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')):'Date inconnue';
  const main=document.querySelector('#year-browser');
  if(main){try{
    const sets=window.POKE_CARD_CACHE?.sets||[];
    const years=[...new Set(sets.map(s=>releases.sets[s.id]?.releaseDate?.slice(0,4)||'unknown'))].sort((a,b)=>a==='unknown'?1:b==='unknown'?-1:Number(b)-Number(a));
    const yearSelect=document.querySelector('#release-year'),setSelect=document.querySelector('#release-set'),list=document.querySelector('#release-list'),summary=document.querySelector('#release-summary'),products=document.querySelector('#release-products'),cards=document.querySelector('#release-cards');
    years.forEach(y=>yearSelect.add(new Option(y==='unknown'?'Date inconnue':y,y)));
    function element(tag,text){const e=document.createElement(tag);e.textContent=text;return e}
    function showSet(id){
      setSelect.value=id;
      const s=sets.find(x=>x.id===id);if(!s)return;
      summary.textContent=s.name+' · '+dateLabel(releases.sets[id]?.releaseDate)+' · '+s.cardCount.total+' cartes référencées';
      const link=document.querySelector('#release-open');link.href='index.html?set='+encodeURIComponent(id);link.hidden=false;
      const groupNames=Object.keys(releases.sealedDates||{});
      const explicit={'sv03.5':'SV: Scarlet & Violet 151','30th':'ME: 30th Celebration','30th-c':'ME: 30th Celebration Classic Collection','me06':'ME06: Delta Reign'};
      const matches=[...(releases.sealedGroups?.[id]||[]),...groupNames.filter(n=>n===explicit[id]||normalize(n)===normalize(s.name))];
      const sealed=(window.POKE_SEALED_DATA?.products||[]).filter(p=>matches.includes(p.set));
      products.replaceChildren(element('h3','Produits scellés liés'));
      if(!sealed.length)products.append(element('p','Aucun produit associé avec certitude dans le catalogue.'));
      for(const p of sealed){
        const row=element('div','');row.className='release-product';
        if(p.image){const img=document.createElement('img');img.src=p.image;img.alt='';img.loading='lazy';row.append(img)}
        row.append(element('strong',p.name),element('span',p.price?window.PokeDisplay.format(p.price,'USD'):'Prix indisponible'));
        if(/^https:\/\/www\.tcgplayer\.com\//.test(p.url||'')){const a=element('a','Voir le marché ↗');a.href=p.url;a.target='_blank';a.rel='noopener noreferrer';row.append(a)}
        products.append(row);
      }
      cards.replaceChildren(element('h3','Cartes de la collection'));
      const all=(window.POKE_CARD_CACHE?.cards||[]).filter(c=>c.set?.id===id);
      let offset=0;
      const grid=document.createElement('div');grid.className='release-card-grid';cards.append(grid);
      const more=element('button','Afficher plus');more.type='button';cards.append(more);
      function add(){
        for(const c of all.slice(offset,offset+48)){
          const a=document.createElement('a');a.href='index.html?set='+encodeURIComponent(id)+'&card='+encodeURIComponent(c.id);
          if(c.image){const img=document.createElement('img');img.src=c.image+'/low.webp';img.alt='';img.loading='lazy';a.append(img)}
          const detail=window.POKE_CARD_CACHE.details[c.id];
          a.append(element('strong',c.name+' · '+c.localId),element('small',window.PokeDisplay.format(detail?.pricing?.cardmarket?.trend)));
          grid.append(a);
        }
        offset+=48;more.hidden=offset>=all.length;
      }
      more.onclick=add;add();
    }
    function showYear(){
      const y=yearSelect.value;
      const filtered=sets.filter(s=>(releases.sets[s.id]?.releaseDate?.slice(0,4)||'unknown')===y)
        .sort((a,b)=>(releases.sets[b.id]?.releaseDate||'').localeCompare(releases.sets[a.id]?.releaseDate||''));
      setSelect.replaceChildren();list.replaceChildren();
      filtered.forEach(s=>{
        setSelect.add(new Option(s.name+' · '+dateLabel(releases.sets[s.id]?.releaseDate),s.id));
        const b=element('button',s.name+' · '+dateLabel(releases.sets[s.id]?.releaseDate));b.type='button';b.onclick=()=>showSet(s.id);list.append(b);
      });
      if(filtered.length)showSet(filtered[0].id);
    }
    yearSelect.onchange=showYear;setSelect.onchange=()=>showSet(setSelect.value);showYear();
  }catch(error){const out=document.querySelector('#release-summary');if(out)out.textContent='Impossible de charger les collections : '+error.message}}
  // Show documented pull estimates beside cards when a detailed record exists.
  const grid=document.querySelector('#card-grid');
  if(grid && window.PokeOdds){
    const annotate=()=>{
      grid.querySelectorAll('[data-card-open]').forEach(button=>{
        if(button.dataset.oddsAdded)return;
        button.dataset.oddsAdded='1';
        const id=button.dataset.cardOpen,detail=window.POKE_CARD_CACHE?.details[id];
        const line=document.createElement('small');line.className='inline-odds';
        line.textContent='Taux de tirage dans la fiche';
        button.append(line);
        if(detail)window.PokeOdds.estimate({id,name:detail.name,set:detail.set?.name,api:detail},detail,1)
          .then(text=>{if(line.isConnected)line.textContent=text}).catch(()=>{});
      });
    };
    new MutationObserver(annotate).observe(grid,{childList:true});
    annotate();
  }
  const dialog=document.querySelector('#card-dialog');
  if(dialog){
    const panel=document.createElement('section');panel.className='dialog-chart-wrap';
    const title=document.createElement('h3');title.textContent='Prix selon la note PSA';
    const label=document.createElement('label');label.textContent='Note ';
    const grade=document.createElement('select');for(let i=1;i<=10;i++)grade.add(new Option('PSA '+i,String(i)));grade.value='10';label.append(grade);
    const note=document.createElement('p');note.textContent='Consulte les ventes par note sur PSA. Aucun prix PSA vérifié enregistré ici.';
    const a=document.createElement('a');a.textContent='Voir les ventes PSA ↗';a.href='https://www.psacard.com/AuctionPrices';a.target='_blank';a.rel='noopener noreferrer';
    const markets=document.createElement('p');
    const chartLink=document.createElement('a');chartLink.target='_blank';chartLink.rel='noopener noreferrer';
    chartLink.textContent='Courbe et offres sur Cardmarket ↗';markets.append(chartLink);
    const sold=document.createElement('a');sold.target='_blank';sold.rel='noopener noreferrer';sold.textContent='Ventes terminées eBay ↗';
    markets.append(document.createTextNode(' · '),sold);
    const psa=document.createElement('a');psa.href='https://www.psacard.com/AuctionPrices';psa.textContent='Base officielle PSA ↗';psa.target='_blank';psa.rel='noopener noreferrer';panel.append(title,label,note,a,document.createTextNode(' · '),psa,markets);dialog.querySelector('.dialog-info')?.append(panel);
    function update(){
      if(typeof focusedCard==='undefined'||!focusedCard)return;
      const query=(focusedCard.api?.name||focusedCard.name)+' '+(focusedCard.set||'');
      chartLink.href='https://www.cardmarket.com/fr/Pokemon/Products/Search?'+new URLSearchParams({searchString:query});
      sold.href='https://www.ebay.fr/sch/i.html?'+new URLSearchParams({_nkw:query,LH_Sold:'1',LH_Complete:'1'});
      note.textContent='Recherche pour '(focusedCard.api?.name||focusedCard.name)+' · PSA '+grade.value+'. Vérifie la langue et la version dans les résultats.';
      a.href='https://www.ebay.fr/sch/i.html?'+new URLSearchParams({_nkw:(focusedCard.api?.name||focusedCard.name)+' '+(focusedCard.set||'')+' PSA '+grade.value, LH_Sold:'1',LH_Complete:'1'});
      a.textContent='Ventes terminées eBay · PSA '+grade.value+' ↗';
    }
    grade.onchange=update;
    new MutationObserver(update).observe(dialog,{attributes:true,attributeFilter:['open']});
  }
})();
