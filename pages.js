(() => {
  const page = document.body.dataset.page;
  document.querySelectorAll('.topbar nav a').forEach(a => {
    if (a.getAttribute('href') === (location.pathname.split('/').pop() || 'index.html')) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if (page === 'watchlist') {
    const heading = document.querySelector('.market-heading h2');
    heading.textContent = 'Ma watchlist';
    const intro = heading.nextElementSibling;
    if (intro) intro.textContent = 'Retrouve les cartes que tu as enregistrées sur cet appareil.';
    activeFilter = 'watch';
    render();
  }
  const refresh=document.querySelector('#refresh-card-price');
  refresh.addEventListener('click',async()=>{
    if(!focusedCard)return;
    const card=focusedCard;
    refresh.disabled=true;
    refresh.textContent='Actualisation…';
    try{
      const data=await getDetails(card.id,true);
      card.api=data;
      const price=priceData(card);
      document.querySelector('#dialog-price-value').textContent=money(price.price);
      document.querySelector('#dialog-change').textContent=formattedDate(price.updated);
      refresh.textContent='Actualiser le prix';
      render();refreshCalculatorOptions();
    }catch{refresh.textContent='Source indisponible · réessayer'}
    finally{refresh.disabled=false}
  });
})();
