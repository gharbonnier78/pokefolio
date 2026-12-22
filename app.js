let currentLang='fr';
let API=`https://api.tcgdex.net/v2/${currentLang}`;
let pageSize=48;
let catalogCardCount=0;
let activeResultCount=null;
let cards=[];
let page=1;
let hasNext=true;
let loadToken=0;
let activeFilter='all';
let queryValue='';
let searchTimer;
const detailCache=new Map();
const seenCards=new Map();
const setCache=new Map();
const englishCardCache=new Map();
let observedPullRates=[];
let pullRatesPromise=null;
let selectedSetId='';
let focusedCard=null;
const grid=document.querySelector('#card-grid');
const queryInput=document.querySelector('#search-input');
const empty=document.querySelector('#empty');
const pager=document.querySelector('#catalog-pager');
const watchKey='pokefolio-watchlist';
const watchDataKey='pokefolio-watchdata';
let watchlist=[];
let watchData={};
try{watchlist=JSON.parse(localStorage.getItem(watchKey)||'[]')}catch{watchlist=[]}
try{watchData=JSON.parse(localStorage.getItem(watchDataKey)||'{}')}catch{watchData={}}

function escapeHTML(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))}
function normalise(value){return String(value??'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function money(value){return window.PokeDisplay?window.PokeDisplay.format(value):Number.isFinite(value)?new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(value):'Prix indisponible'}
function finite(...values){return values.find(value=>typeof value==='number'&&Number.isFinite(value)&&value>0)??null}
function marketData(card){return card?.api?.pricing?.cardmarket??card?.api?.variants_detailed?.map(variant=>variant.pricing?.cardmarket).find(Boolean)??null}
function priceData(card){const market=marketData(card);if(!market)return{price:null,avg1:null,avg7:null,avg30:null,updated:null,change:null};const price=finite(market['trend-holo'],market.trend,market['avg-holo'],market.avg,market.low);const avg1=finite(market['avg1-holo'],market.avg1);const avg7=finite(market['avg7-holo'],market.avg7);const avg30=finite(market['avg30-holo'],market.avg30);const change=avg7&&avg30?((avg7-avg30)/avg30)*100:null;return{price,avg1,avg7,avg30,updated:market.updated,change}}
function formattedDate(value){if(!value)return'actualisation inconnue';let date;if(typeof value==='number'){const raw=String(value);if(raw.length===8)date=new Date(`${raw.slice(0,4)}-${raw.slice(4,6)}-${raw.slice(6,8)}T00:00:00`);else date=new Date(value>1e12?value:value*1000)}else date=new Date(value);return Number.isNaN(date?.getTime())?'actualisation inconnue':`relevé ${new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric'}).format(date)}`}
function signal(change){if(change===null)return'Prix à vérifier';if(change>=5)return'Prix en hausse courte';if(change<=-5)return'Sous la moyenne 30 j';return'Tendance stable'}
function toSavedCard(card){const api=card.api||{};return{id:card.id,name:api.name||card.name||'',number:api.localId||card.number||'',set:api.set?.name||card.set||'',image:api.image||card.image||'',icon:card.icon||'✦',tone:card.tone||'blue',api:{id:api.id||card.id,name:api.name||card.name||'',localId:api.localId||card.number||'',image:api.image||card.image||'',rarity:api.rarity||'',set:api.set?{name:api.set.name}:undefined,pricing:api.pricing,variants_detailed:api.variants_detailed}}}
function cardTemplate(card){const saved=watchlist.includes(card.id),price=priceData(card),api=card.api||{},cardName=api.name||card.name||card.id,name=escapeHTML(cardName),set=escapeHTML(api.set?.name||card.set||'Série inconnue'),rarity=escapeHTML(api.rarity||'Rareté à confirmer'),image=api.image?`${escapeHTML(api.image)}/low.webp`:'';const change=price.change,changeText=change===null?'—':`${change>0?'+':''}${change.toFixed(1).replace('.',',')} %`,changeClass=change===null?'':change>=0?'up':'down',q=encodeURIComponent(cardName);return`<article class="market-card"><div class="card-top"><span class="set-label">${set.toLocaleUpperCase('fr')}</span><button class="star-button ${saved?'saved':''}" data-watch="${escapeHTML(card.id)}" aria-label="${saved?'Retirer de':'Ajouter à'} ma watchlist">${saved?'★':'☆'}</button></div><button class="card-open" data-card-open="${escapeHTML(card.id)}"><span class="card-main"><span class="thumb ${card.tone||'blue'}">${image?`<img class="card-image" src="${image}" alt="${name}, carte Pokémon ${set}" loading="lazy" /><span class="thumb-fallback" hidden>Image indisponible</span>`:`<span class="thumb-fallback">Image indisponible</span>`}</span><span><span class="card-name">${name}</span><span class="card-meta">N° ${escapeHTML(api.localId||card.number||'—')}<br />${rarity}</span><span class="rarity">${escapeHTML(signal(change).toLocaleUpperCase('fr'))}</span></span></span><span class="price-row"><span><small>PRIX TENDANCE CARDMARKET</small><strong class="price">${money(price.price)}</strong><span class="change ${changeClass}">${changeText} <span>moy. 7 j / 30 j</span></span></span></span><span class="card-open-label">Voir la carte, sa courbe et les offres ↗</span></button><div class="card-risk"><span>${price.avg30?`Moyenne 30 j : ${money(price.avg30)}`:'Historique court indisponible'}</span><a href="${API}/cards/${encodeURIComponent(card.id)}" target="_blank" rel="noopener noreferrer">Source ↗</a></div><div class="market-links"><a href="https://www.cardmarket.com/fr/Pokemon/Products/Search?searchString=${q}" target="_blank" rel="noopener noreferrer">Acheter / vendre · Cardmarket ↗</a><a href="https://www.ebay.fr/sch/i.html?_nkw=${q}&_sacat=183454&LH_Sold=1&LH_Complete=1" target="_blank" rel="noopener noreferrer">Ventes terminées · eBay ↗</a></div><div class="price-date">${formattedDate(price.updated)}</div></article>`}
function updateAverage(){const values=cards.map(card=>priceData(card).change).filter(value=>value!==null),target=document.querySelector('#avg-change');if(!values.length){target.textContent='—';target.className='';return}const average=values.reduce((sum,value)=>sum+value,0)/values.length;target.textContent=`${average>0?'+':''}${average.toFixed(1).replace('.',',')} %`;target.className=average>=0?'positive':'negative'}
function refreshChartOptions(){const select=document.querySelector('#chart-card-select'),previous=select.value,options=new Map([...cards,...Object.values(watchData)].map(card=>[card.id,card]));select.innerHTML=options.size?[...options.values()].map(card=>`<option value="${escapeHTML(card.id)}">${escapeHTML(card.api?.name||card.name||card.id)} · ${escapeHTML(card.api?.set?.name||card.set||'')}</option>`).join(''):'<option value="">Aucune carte chargée</option>';if(options.has(previous))select.value=previous;drawPriceChart()}
function drawPriceChart(){const target=document.querySelector('#price-chart'),select=document.querySelector('#chart-card-select');if(!target||!select)return;const card=[...cards,...Object.values(watchData)].find(item=>item.id===select.value),data=priceData(card),series=[{label:'30 j',value:data.avg30},{label:'7 j',value:data.avg7},{label:'1 j',value:data.avg1}].filter(point=>point.value!==null);if(series.length<2){target.innerHTML='<span>Pas assez de moyennes Cardmarket pour tracer cette carte.</span>';target.setAttribute('aria-label','Pas assez de données de prix');return}const width=620,height=175,pad={l:48,r:20,t:16,b:30},min=Math.min(...series.map(point=>point.value)),max=Math.max(...series.map(point=>point.value)),range=max-min||Math.max(max*.08,.01),low=Math.max(0,min-range*.18),high=max+range*.18,points=series.map((point,index)=>({x:pad.l+index*(width-pad.l-pad.r)/(series.length-1),y:pad.t+(high-point.value)/(high-low)*(height-pad.t-pad.b),...point})),path=points.map((point,index)=>`${index?'L':'M'} ${point.x} ${point.y}`).join(' '),gridY=[0,1,2].map(i=>pad.t+i*(height-pad.t-pad.b)/2),grid=gridY.map(y=>`<line x1="${pad.l}" y1="${y}" x2="${width-pad.r}" y2="${y}" />`).join(''),labels=points.map(point=>`<text x="${point.x}" y="${height-7}" text-anchor="middle">${point.label}</text><circle cx="${point.x}" cy="${point.y}" r="4"/><text class="chart-value" x="${point.x}" y="${Math.max(12,point.y-11)}" text-anchor="middle">${money(point.value)}</text>`).join(''),axis=gridY.map((y,i)=>`<text x="${pad.l-8}" y="${y+3}" text-anchor="end">${money(high-i*(high-low)/2)}</text>`).join('');target.innerHTML=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Moyennes Cardmarket 30 jours, 7 jours et 1 jour pour ${escapeHTML(card.api?.name||card.name)}"><g class="chart-grid">${grid}</g><g class="chart-axis">${axis}</g><path class="chart-path" d="${path}"/>${labels}</svg>`;target.setAttribute('aria-label',`Moyennes Cardmarket pour ${card.api?.name||card.name}`)}
function updatePager(){pager.hidden=activeFilter==='watch';document.querySelector('#prev-page').disabled=page<=1;document.querySelector('#next-page').disabled=!hasNext;const pages=Number.isFinite(activeResultCount)?Math.ceil(activeResultCount/pageSize):null,label=queryValue?`Recherche « ${queryValue} » · page ${page}${pages?` / ${pages}`:''}`:`Page ${page}${pages?` / ${pages}`:''}`;document.querySelector('#page-status').textContent=`${label} · ${cards.length} carte${cards.length===1?'':'s'} affichée${cards.length===1?'':'s'}`;const summary=document.querySelector('#total-summary');if(summary)summary.textContent=`${new Intl.NumberFormat('fr-FR').format(catalogCardCount)} cartes indexées · ${cards.length} affichées ici`}
function rarityRank(card){const data=card.api||{},rarity=normalise(data.rarity||'');if(data.category==='Energy'||rarity.includes('energy'))return 99;const tiers=[['secret rare','secret'],['hyper rare','hyper'],['special illustration','special rare'],['ultra rare','ultra'],['illustration rare'],['super rare'],['double rare'],['radiant'],['amazing'],['rare holo'],['rare'],['uncommon'],['common']];const index=tiers.findIndex(tier=>tier.some(label=>rarity.includes(label)));return index<0?50:index}
function render(){const source=activeFilter==='watch'?Object.values(watchData):cards,query=normalise(document.querySelector('#collection-search')?.value||queryInput.value.trim()),sort=document.querySelector('#sort-select').value;let shown=source.filter(card=>{const data=card.api||{},p=priceData(card),nameMatches=normalise(`${card.name||''} ${card.set||''} ${card.number||''} ${data.name||''} ${data.set?.name||''} ${data.localId||''} ${data.rarity||''}`).includes(query),filterMatches=activeFilter==='all'||(activeFilter==='up'&&p.change!==null&&p.change>0)||(activeFilter==='down'&&p.change!==null&&p.change<0)||(activeFilter==='watch'&&watchlist.includes(card.id));return nameMatches&&filterMatches});if(sort==='rarity')shown.sort((a,b)=>rarityRank(a)-rarityRank(b));else if(sort==='price')shown.sort((a,b)=>(priceData(b).price??-1)-(priceData(a).price??-1));else if(sort==='risk')shown.sort((a,b)=>Math.abs(priceData(b).change??0)-Math.abs(priceData(a).change??0));else shown.sort((a,b)=>(priceData(a).change??Infinity)-(priceData(b).change??Infinity));grid.innerHTML=shown.map(cardTemplate).join('');grid.querySelectorAll('.card-image').forEach(image=>image.addEventListener('error',()=>{image.hidden=true;const fallback=image.nextElementSibling;if(fallback)fallback.hidden=false},{once:true}));grid.hidden=shown.length===0;empty.hidden=shown.length>0;document.querySelector('#watch-count').textContent=watchlist.length;document.querySelector('#watch-stat').textContent=watchlist.length;document.querySelector('#filter-watch-count').textContent=watchlist.length;document.querySelector('#total-count').textContent=catalogCardCount?new Intl.NumberFormat('fr-FR').format(catalogCardCount):'—';if(activeFilter==='watch')document.querySelector('#page-status').textContent=`${watchlist.length} carte${watchlist.length===1?'':'s'} dans ta watchlist`;else updatePager();updateAverage();updateAdvisor()}
function advisorCardName(card){return card.api?.name||card.name||card.id}
function advisorReason(card,mode,budget){const price=priceData(card),name=escapeHTML(advisorCardName(card)),rarity=escapeHTML(card.api?.rarity||'rareté non renseignée');if(mode==='budget')return`${money(price.price)} · dans ton budget de ${money(budget)}`;if(mode==='up'&&price.change!==null)return`hausse observée de ${price.change.toFixed(1).replace('.',',')} % sur 7 j / 30 j`;if(mode==='high')return`parmi les prix les plus élevés sous ton budget`;if(mode==='dip'&&price.change!==null)return`moyenne 7 j ${price.change<0?'en dessous':'au-dessus'} de la moyenne 30 j (${price.change>0?'+':''}${price.change.toFixed(1).replace('.',',')} %)`;if(mode==='rare')return`${rarity} · prix ${money(price.price)}`;if(price.change===null)return`${money(price.price)} · pas assez de moyennes pour comparer`;return`${money(price.price)} · écart 7 j / 30 j : ${price.change>0?'+':''}${price.change.toFixed(1).replace('.',',')} %`}
function analyzeAdvisor(prompt=''){const response=document.querySelector('#advisor-response'),results=document.querySelector('#advisor-results'),budget=Math.max(0,Number(document.querySelector('#advisor-budget').value)||0),mode=document.querySelector('#advisor-mode').value,unique=new Map([...Object.values(watchData),...seenCards.values(),...cards].map(card=>[card.id,card])),available=[...unique.values()].filter(card=>priceData(card).price!==null);let candidates=available.filter(card=>priceData(card).price<=budget);if(mode==='dip'){candidates=candidates.filter(card=>priceData(card).change!==null);candidates.sort((a,b)=>priceData(a).change-priceData(b).change)}else if(mode==='up'){candidates=candidates.filter(card=>priceData(card).change!==null&&priceData(card).change>0);candidates.sort((a,b)=>priceData(b).change-priceData(a).change)}else if(mode==='high')candidates.sort((a,b)=>priceData(b).price-priceData(a).price);else if(mode==='rare')candidates.sort((a,b)=>rarityRank(a)-rarityRank(b)||(priceData(a).price-priceData(b).price));else if(mode==='budget')candidates.sort((a,b)=>priceData(a).price-priceData(b).price);else candidates.sort((a,b)=>Math.abs(priceData(a).change??100)-Math.abs(priceData(b).change??100));candidates=candidates.slice(0,3);const lead=prompt?`Pour « ${prompt} », `:'';if(!unique.size){response.textContent=`${lead}charge d’abord une collection ou cherche un Pokémon. Je pourrai comparer les cartes affichées.`;results.innerHTML='';return}if(!available.length){response.textContent=`${lead}${unique.size} carte${unique.size>1?'s sont':' est'} chargée${unique.size>1?'s':''}, mais aucun prix Cardmarket exploitable n’est disponible. Je préfère te le dire plutôt que d’inventer une piste.`;results.innerHTML='';return}if(!candidates.length){response.textContent=mode==='dip'||mode==='up'?`${lead}je n’ai pas de moyennes 7 j / 30 j suffisantes pour trouver une tendance dans les cartes chargées.`:`${lead}je ne trouve pas de carte avec un prix renseigné sous ${money(budget)} dans les cartes visibles et ta watchlist. Augmente le budget ou charge une autre page.`;results.innerHTML='';return}const descriptions={budget:'Voici les cartes tarifées qui tiennent dans le budget choisi, classées par prix croissant.',dip:'Voici les cartes sous ton budget dont la moyenne 7 jours est la plus basse par rapport à leur moyenne 30 jours. Une baisse passée ne prédit pas une remontée.',up:'Voici les hausses passées les plus marquées sous ton budget. Une hausse passée ne prédit pas une hausse future.',high:'Voici les prix les plus élevés dans ton budget. Un prix élevé ne signifie pas que la carte va encore monter.',rare:'Voici les cartes tarifées au profil de rareté le plus élevé parmi celles sous ton budget. Vérifie la version exacte.',balanced:'Voici des cartes sous ton budget dont les moyennes 7 et 30 jours sont les plus proches : cela ne signifie pas qu’elles sont sans risque.'};response.textContent=`${lead}${descriptions[mode]} Analyse de ${available.length} carte${available.length>1?'s':''} avec un prix parmi les cartes parcourues et la watchlist.`;results.innerHTML=candidates.map(card=>`<button class="advisor-pick" type="button" data-advisor-open="${escapeHTML(card.id)}"><span class="advisor-pick-name">${escapeHTML(advisorCardName(card))}<small>${escapeHTML(card.api?.set?.name||card.set||'Collection inconnue')} · ${money(priceData(card).price)}</small></span><span class="advisor-pick-reason">${advisorReason(card,mode,budget)}<b>Voir la fiche ↗</b></span></button>`).join('')}
function updateAdvisor(){const response=document.querySelector('#advisor-response');if(!response)return;if(!cards.length&&!Object.keys(watchData).length){response.textContent='Charge une collection ou cherche un Pokémon : je comparerai les cartes visibles à ton budget.';return}analyzeAdvisor()}
function handleAdvisorQuestion(question){const normalized=normalise(question),euro=question.match(/(\d+(?:[,.]\d{1,2})?)\s*(?:€|euros?)/i),limit=question.match(/\b(?:budget|sous|moins de|max(?:imum)?)\s*(\d+(?:[,.]\d{1,2})?)/i);if(euro||limit)document.querySelector('#advisor-budget').value=window.PokeDisplay?.convert(Number((euro?.[1]||limit?.[1]).replace(',','.')),'EUR',window.PokeDisplay.currency())??Number((euro?.[1]||limit?.[1]).replace(',','.'));if(/baisse|recul|diminu|en retrait/.test(normalized))document.querySelector('#advisor-mode').value='dip';else if(/rare|secret|ultra|illustration/.test(normalized))document.querySelector('#advisor-mode').value='rare';else if(/hausse|augmente|monte|qui prend de la valeur/.test(normalized))document.querySelector('#advisor-mode').value='up';else if(/cher|prix eleve|plus couteu|valeur/.test(normalized))document.querySelector('#advisor-mode').value='high';else if(/budget|moins cher|sous \d|abordable/.test(normalized))document.querySelector('#advisor-mode').value='budget';else if(/stable|equilibre|risque/.test(normalized))document.querySelector('#advisor-mode').value='balanced';analyzeAdvisor(question)}
function refreshCalculatorOptions(){const select=document.querySelector('#card-select'),selected=select.value,options=new Map();[...cards,...Object.values(watchData)].forEach(card=>{if(!options.has(card.id))options.set(card.id,card)});select.innerHTML=options.size?[...options.values()].map(card=>`<option value="${escapeHTML(card.id)}">${escapeHTML(card.api?.name||card.name||card.id)} · ${money(priceData(card).price)}</option>`).join(''):'<option value="">Prix indisponibles</option>';if(options.has(selected))select.value=selected;calculateBudget();refreshChartOptions()}
function calculateBudget(){const budget=Math.max(0,window.PokeDisplay?.convert(Number(document.querySelector('#budget-input').value),window.PokeDisplay.currency(),'EUR')??(Number(document.querySelector('#budget-input').value)||0)),fee=Math.max(0,Number(document.querySelector('#fee-input').value)||0),card=[...cards,...Object.values(watchData)].find(item=>item.id===document.querySelector('#card-select').value),price=priceData(card).price;if(price===null){document.querySelector('#calc-count').textContent='Indisponible';document.querySelector('#calc-detail').textContent='Aucun prix Cardmarket fiable trouvé pour cette carte.';return}const cost=price*(1+fee/100),quantity=Math.floor(budget/cost),total=quantity*cost;document.querySelector('#calc-count').textContent=`${quantity} carte${quantity>1?'s':''}`;document.querySelector('#calc-detail').textContent=`Environ ${money(total)} frais estimés inclus · prix tendance ${money(price)}.`}


async function getDetails(id,refresh=false){
  if(!refresh && currentLang==='fr' && window.POKE_CARD_CACHE?.details[id])
    return window.POKE_CARD_CACHE.details[id];
  if(refresh)detailCache.delete(id);
  if(!detailCache.has(id)){
    const request=fetch(API+'/cards/'+encodeURIComponent(id),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)})
      .then(r=>{if(!r.ok)throw Error('Source indisponible');return r.json()})
      .catch(error=>{
        detailCache.delete(id);
        const saved=currentLang==='fr'?window.POKE_CARD_CACHE?.details[id]:null;
        if(saved&&!refresh)return saved;
        throw error;
      });
    detailCache.set(id,request);
  }
  return detailCache.get(id);
}
async function loadPageDetails(pageCards,token){
  let next=0,failures=0;
  const pending=pageCards.filter(c=>!c.api?.pricing && !c.api?.variants_detailed);
  const workers=Array.from({length:4},async()=>{
    while(next<pending.length && token===loadToken && failures<4){
      const card=pending[next++];
      try{
        const detail=await getDetails(card.id);
        if(token!==loadToken)return;
        card.api=detail;card.name=detail.name||card.name;card.set=detail.set?.name||card.set;
        if(watchlist.includes(card.id)){
          watchData[card.id]=toSavedCard(card);
          try{localStorage.setItem(watchDataKey,JSON.stringify(watchData))}catch{}
        }
      }catch{failures++}
    }
  });
  await Promise.all(workers);
}
async function loadCollections(){
  const select=document.querySelector('#set-select');
  let sets=currentLang==='fr'?window.POKE_CARD_CACHE?.sets:null;
  if(!sets){
    try{sets=await fetch(API+'/sets',{signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error();return r.json()})}
    catch{select.innerHTML='<option value="">Collections indisponibles</option>';return}
  }
  catalogCardCount=sets.reduce((n,s)=>n+(s.cardCount?.total||0),0);
  document.querySelector('#total-count').textContent=catalogCardCount.toLocaleString('fr-FR');
  sets=[...sets].sort((a,b)=>(window.POKE_RELEASES?.sets[b.id]?.releaseDate||'').localeCompare(window.POKE_RELEASES?.sets[a.id]?.releaseDate||''));
  select.innerHTML='<option value="">Toutes les collections</option>'+sets.map(s=>
    '<option value="'+escapeHTML(s.id)+'">'+escapeHTML(s.name)+' · '+(s.cardCount?.total||0)+' cartes</option>').join('');
}
async function loadCatalog(targetPage=1){
  const token=++loadToken;
  page=Math.max(1,targetPage);cards=[];hasNext=false;
  grid.innerHTML='';grid.hidden=true;empty.hidden=true;
  document.querySelector('#source-status').textContent='CHARGEMENT DU CATALOGUE';
  try{
    let all;
    if(currentLang==='fr' && window.POKE_CARD_CACHE?.cards){
      all=window.POKE_CARD_CACHE.cards.filter(c=>
        (!selectedSetId||c.set?.id===selectedSetId) &&
        (!queryValue||normalise(c.name+' '+c.localId+' '+c.set?.name).includes(normalise(queryValue))));
      if(!selectedSetId&&!queryValue){
        const details=window.POKE_CARD_CACHE.details;
        const rank=c=>(details[c.id]?2:0)+(c.image?1:0);
        all.sort((a,b)=>rank(b)-rank(a));
      }
    }else if(selectedSetId){
      const set=await fetch(API+'/sets/'+encodeURIComponent(selectedSetId),{signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error();return r.json()});
      all=(set.cards||[]).map(c=>({...c,set:{id:set.id,name:set.name}})).filter(c=>!queryValue||normalise(c.name).includes(normalise(queryValue)));
    }else{
      const params=new URLSearchParams({'pagination:page':String(page),'pagination:itemsPerPage':String(pageSize)});
      if(queryValue)params.set('name',queryValue);
      const briefs=await fetch(API+'/cards?'+params,{signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error();return r.json()});
      if(token!==loadToken)return;
      hasNext=briefs.length===pageSize;activeResultCount=null;
      cards=briefs.map(c=>({id:c.id,name:c.name,number:c.localId,api:c}));
    }
    if(token!==loadToken)return;
    if(all){
      activeResultCount=all.length;
      const start=(page-1)*pageSize;
      hasNext=start+pageSize<all.length;
      cards=all.slice(start,start+pageSize).map(c=>({
        id:c.id,name:c.name,number:c.localId,set:c.set?.name,
        api:currentLang==='fr'?(window.POKE_CARD_CACHE.details[c.id]||c):c
      }));
    }
    cards.forEach(c=>seenCards.set(c.id,c));
    const priced=cards.filter(c=>priceData(c).price!==null).length;
    document.querySelector('#source-status').textContent='CATALOGUE DISPONIBLE · '+priced+'/'+cards.length+' PRIX ENREGISTRÉS';
    render();refreshCalculatorOptions();
    await loadPageDetails(cards,token);
    if(token===loadToken){
      document.querySelector('#source-status').textContent='CATALOGUE DISPONIBLE · '+cards.filter(c=>priceData(c).price!==null).length+'/'+cards.length+' PRIX DISPONIBLES';
      render();refreshCalculatorOptions();
    }
  }catch{
    if(token!==loadToken)return;
    grid.hidden=true;empty.hidden=false;
    empty.querySelector('h3').textContent='Catalogue indisponible';
    empty.querySelector('p').textContent='Choisis Français pour consulter le catalogue enregistré.';
    document.querySelector('#source-status').textContent='SOURCE INDISPONIBLE';
  }
}
async function loadHero(){
  try{
    const card=await getDetails('sv03.5-199');
    document.querySelector('#hero-name').textContent=card.name;
    const price=priceData({api:card});
    document.querySelector('#hero-price').textContent=money(price.price);
    document.querySelector('#hero-change').textContent='Cardmarket · '+formattedDate(price.updated);
    if(card.image){
      const img=document.createElement('img');img.className='hero-real-image';
      img.src=card.image+'/high.webp';img.alt=card.name;
      document.querySelector('#hero-card-art').replaceChildren(img);
    }
  }catch{document.querySelector('#hero-price').textContent='Prix indisponible'}
}
function showCardOdds(card,details){const target=document.querySelector('#dialog-odds'),packs=Number(document.querySelector('#dialog-pack-count').value)||6,id=card.id;target.textContent='Recherche des ouvertures documentées pour cette extension…';window.PokeOdds.estimate(card,details,packs).then(text=>{if(focusedCard?.id===id)target.textContent=text}).catch(()=>{if(focusedCard?.id===id)target.textContent='Taux non disponible pour le moment.'})}
async function showCardDetail(id){const card=[...cards,...Object.values(watchData)].find(item=>item.id===id);if(!card)return;focusedCard=card;const dialog=document.querySelector('#card-dialog'),image=document.querySelector('#dialog-image'),fallback=document.querySelector('#dialog-image-fallback');dialog.showModal();document.querySelector('#dialog-title').textContent=card.api?.name||card.name||id;document.querySelector('#dialog-set').textContent=card.api?.set?.name||card.set||'Collection';document.querySelector('#dialog-price-value').textContent='Chargement du prix…';document.querySelector('#dialog-chart').innerHTML='<span>Chargement des moyennes…</span>';try{const data=await getDetails(id);card.api=data;seenCards.set(card.id,card);card.name=data.name||card.name;card.set=data.set?.name||card.set;card.number=data.localId||card.number;const price=priceData(card),change=price.change;document.querySelector('#dialog-title').textContent=data.name||card.name;document.querySelector('#dialog-set').textContent=`${data.set?.name||card.set||'Collection'} · N° ${data.localId||card.number||'—'} · ${data.rarity||'Rareté non renseignée'}`;const variants=data.variants||{},printing=[variants.firstEdition?'Première édition disponible':null,variants.holo?'Holo':null,variants.reverse?'Reverse':null,variants.normal?'Normale':null].filter(Boolean);document.querySelector('#dialog-printing').textContent=printing.length?`Versions référencées : ${printing.join(' · ')}`:'Variantes non précisées par la source';document.querySelector('#dialog-price-value').textContent=money(price.price);document.querySelector('#dialog-change').textContent=change===null?'Historique court indisponible':`${change>0?'+':''}${change.toFixed(1).replace('.',',')} % · moyenne 7 j / 30 j`;image.hidden=!data.image;fallback.hidden=!!data.image;if(data.image){image.src=`${data.image}/high.webp`;image.alt=`${data.name||'Carte Pokémon'} — ${data.set?.name||''}`;image.onerror=()=>{image.hidden=true;fallback.hidden=false}}const q=encodeURIComponent(`${data.name||card.name||id} ${data.set?.name||card.set||''}`.trim());document.querySelector('#dialog-liquidity').textContent='Le nombre d’offres et de ventes conclues n’est pas fourni dans la fiche. Ouvre les résultats et compare les annonces actives aux ventes terminées.';document.querySelector('#dialog-market-links').innerHTML=`<a href="https://www.cardmarket.com/fr/Pokemon/Products/Search?searchString=${q}" target="_blank" rel="noopener noreferrer">Offres · Cardmarket ↗</a><a href="https://www.ebay.fr/sch/i.html?_nkw=${q}&_sacat=183454&LH_Sold=1&LH_Complete=1" target="_blank" rel="noopener noreferrer">Ventes terminées · eBay ↗</a><a href="https://www.leboncoin.fr/recherche?text=${q}" target="_blank" rel="noopener noreferrer">Annonces locales · Leboncoin ↗</a>`;const source=document.querySelector('#dialog-source');source.href=`${API}/cards/${encodeURIComponent(id)}`;refreshCalculatorOptions();showCardOdds(card,data);const chartSelect=document.querySelector('#chart-card-select');if([...chartSelect.options].some(option=>option.value===id))chartSelect.value=id;drawPriceChart();document.querySelector('#dialog-chart').innerHTML=document.querySelector('#price-chart').innerHTML||'<span>Pas assez de moyennes Cardmarket pour cette carte.</span>'}catch{document.querySelector('#dialog-price-value').textContent='Prix indisponible';document.querySelector('#dialog-liquidity').textContent='Les informations détaillées ne sont pas accessibles pour le moment.'}}
function calculateOdds(){const denominator=document.querySelector('#odds-set').value==='30th'?19.5:102.5,packs=Math.max(1,Math.min(1000,Number(document.querySelector('#pack-count').value)||1)),probability=(1-Math.pow(1-1/denominator,packs))*100;document.querySelector('#odds-result').textContent=`${probability.toFixed(1).replace('.',',')} % de chance`}

document.querySelector('#search-form').addEventListener('submit',event=>{event.preventDefault();document.querySelector('#collection-search').value=queryInput.value.trim();queryValue=queryInput.value.trim();loadCatalog(1);document.querySelector('#market').scrollIntoView({behavior:'smooth'})});
queryInput.addEventListener('input',()=>{document.querySelector('#collection-search').value=queryInput.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{queryValue=queryInput.value.trim();loadCatalog(1)},350)});
document.querySelector('#collection-search').addEventListener('input',event=>{queryInput.value=event.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{queryValue=event.target.value.trim();loadCatalog(1)},350)});
document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{activeFilter=button.dataset.filter;document.querySelectorAll('[data-filter]').forEach(item=>item.classList.toggle('active',item===button));render()}));
document.querySelectorAll('[data-query]').forEach(button=>button.addEventListener('click',()=>{queryInput.value=button.dataset.query;document.querySelector('#collection-search').value=queryInput.value;queryValue=queryInput.value.trim();activeFilter='all';document.querySelectorAll('[data-filter]').forEach(item=>item.classList.toggle('active',item.dataset.filter==='all'));loadCatalog(1);document.querySelector('#market').scrollIntoView({behavior:'smooth'})}));
grid.addEventListener('click',event=>{const star=event.target.closest('[data-watch]');if(star){const id=star.dataset.watch,card=[...cards,...Object.values(watchData)].find(item=>item.id===id);if(watchlist.includes(id)){watchlist=watchlist.filter(item=>item!==id);delete watchData[id]}else{watchlist=[...new Set([...watchlist,id])];if(card)watchData[id]=toSavedCard(card)}try{localStorage.setItem(watchKey,JSON.stringify(watchlist));localStorage.setItem(watchDataKey,JSON.stringify(watchData))}catch{}render();refreshCalculatorOptions();return}const open=event.target.closest('[data-card-open]');if(open)showCardDetail(open.dataset.cardOpen)});
document.querySelector('#sort-select').addEventListener('change',render);
document.querySelector('#set-select').addEventListener('change',event=>{selectedSetId=event.target.value;queryInput.value='';document.querySelector('#collection-search').value='';queryValue='';activeFilter='all';document.querySelectorAll('[data-filter]').forEach(item=>item.classList.toggle('active',item.dataset.filter==='all'));loadCatalog(1)});
document.querySelector('#page-size').addEventListener('change',event=>{pageSize=Math.max(24,Number(event.target.value)||48);loadCatalog(1)});
document.querySelector('#language-select').addEventListener('change',event=>{currentLang=event.target.value;API=`https://api.tcgdex.net/v2/${currentLang}`;selectedSetId='';setCache.clear();detailCache.clear();seenCards.clear();document.querySelector('#set-select').value='';queryInput.value='';document.querySelector('#collection-search').value='';queryValue='';loadCollections();loadCatalog(1);loadHero()});
document.querySelector('#chart-card-select').addEventListener('change',drawPriceChart);
document.querySelector('#advisor-analyze').addEventListener('click',()=>analyzeAdvisor());
document.querySelector('#advisor-form').addEventListener('submit',event=>{event.preventDefault();const question=document.querySelector('#advisor-question'),text=question.value.trim();if(text){handleAdvisorQuestion(text);question.value=''}});
document.querySelector('#advisor-results').addEventListener('click',event=>{const button=event.target.closest('[data-advisor-open]');if(button)showCardDetail(button.dataset.advisorOpen)});
document.querySelectorAll('#advisor-budget,#advisor-mode').forEach(input=>input.addEventListener('change',()=>analyzeAdvisor()));
document.querySelector('#dialog-close').addEventListener('click',()=>document.querySelector('#card-dialog').close());
document.querySelector('#card-dialog').addEventListener('click',event=>{if(event.target===event.currentTarget)event.currentTarget.close()});
document.querySelector('#dialog-pack-count').addEventListener('input',()=>{if(focusedCard?.api)showCardOdds(focusedCard,focusedCard.api)});
document.querySelector('#prev-page').addEventListener('click',()=>{if(page>1)loadCatalog(page-1)});
document.querySelector('#next-page').addEventListener('click',()=>{if(hasNext)loadCatalog(page+1)});
document.querySelector('#clear-search').addEventListener('click',()=>{queryInput.value='';document.querySelector('#collection-search').value='';queryValue='';activeFilter='all';document.querySelectorAll('[data-filter]').forEach(item=>item.classList.toggle('active',item.dataset.filter==='all'));loadCatalog(1);queryInput.focus()});
document.querySelectorAll('#budget-input,#fee-input,#card-select').forEach(input=>input.addEventListener('input',calculateBudget));
document.querySelectorAll('#odds-set,#pack-count').forEach(input=>input.addEventListener('input',calculateOdds));
document.querySelector('#prev-page').disabled=true;
refreshCalculatorOptions();calculateOdds();window.PokeOdds.load();loadHero();
(async()=>{
  await loadCollections();
  const params=new URLSearchParams(location.search),set=params.get('set'),card=params.get('card');
  if(set && [...document.querySelector('#set-select').options].some(o=>o.value===set)){
    selectedSetId=set;document.querySelector('#set-select').value=set;
  }
  await loadCatalog(1);
  if(card){
    let item=window.POKE_CARD_CACHE?.cards.find(c=>c.id===card && (!selectedSetId||c.set?.id===selectedSetId));
    if(item && !cards.some(c=>c.id===card)){
      const matching=window.POKE_CARD_CACHE.cards.filter(c=>!selectedSetId||c.set?.id===selectedSetId);
      const position=matching.findIndex(c=>c.id===card);
      if(position>=0)await loadCatalog(Math.floor(position/pageSize)+1);
    }
    if(cards.some(c=>c.id===card))showCardDetail(card);
  }
})();
