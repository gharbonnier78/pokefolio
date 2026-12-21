(() => {
  const links=window.POKE_PARTNERS||{};
  const names={cardmarket:'Cardmarket',ebay:'eBay',bangerpack:'Bangerpack'};
  const valid=(key)=>{
    try{
      const url=new URL(links[key]);
      const hosts={cardmarket:'cardmarket.com',ebay:'ebay.fr',bangerpack:'bangerpack.com'};
      return url.protocol==='https:' && (url.hostname===hosts[key]||url.hostname.endsWith('.'+hosts[key]))?url.href:null;
    }catch{return null}
  };
  const enabled=Object.keys(names).filter(k=>valid(k));
  if(!enabled.length)return;
  const panel=document.createElement('section');
  panel.className='partner-panel';
  const heading=document.createElement('h2');heading.textContent='Boutiques partenaires';
  const note=document.createElement('p');note.textContent='Ces liens affiliés peuvent rémunérer Pokéfolio lors d’un achat éligible.';
  panel.append(heading,note);
  for(const key of enabled){
    const link=document.createElement('a');link.href=valid(key);link.textContent=names[key]+' ↗';
    link.target='_blank';link.rel='sponsored noopener noreferrer';panel.append(link,document.createTextNode(' '));
  }
  document.querySelector('main').append(panel);
})();
