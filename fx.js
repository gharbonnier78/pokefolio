(() => {
  const format = (n,c) => new Intl.NumberFormat('fr-FR',{style:'currency',currency:c}).format(n);
  window.pokeMoneyUSD = n => {
    const fx=window.POKE_FX;
    return fx?.rate > 0 ? format(n*fx.rate,'EUR')+' ≈ · '+format(n,'USD') : format(n,'USD');
  };
  window.pokeFxNote = window.POKE_FX ? 'Conversion indicative USD → EUR du '+window.POKE_FX.date+' · Frankfurter.' : 'Conversion indisponible.';
  async function refresh(){
    try{
      const response=await fetch('https://api.frankfurter.dev/v2/rate/usd/eur',{signal:AbortSignal.timeout(6000)});
      if(!response.ok)return;
      const fx=await response.json();
      if(fx.base==='USD' && fx.quote==='EUR' && Number.isFinite(fx.rate) && fx.rate>0){
        const changed=window.POKE_FX?.rate!==fx.rate || window.POKE_FX?.date!==fx.date;
        window.POKE_FX=fx;
        window.pokeFxNote='Conversion indicative USD → EUR du '+fx.date+' · Frankfurter. Les seuils d’alerte restent en USD.';
        if(changed)window.dispatchEvent(new Event('poke-fx-updated'));
      }
    }catch{}
  }
  refresh();
})();
