(() => {
  window.pokeFxNote=()=> 'Conversion indicative Frankfurter · '+(window.POKE_FX?.date||'date inconnue')+'. Prix sources conservés dans leur devise.';
  async function refresh(){
    try{
      const response=await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,GBP,JPY,CHF',{signal:AbortSignal.timeout(6000)});
      if(!response.ok)return;
      const data=await response.json();
      if(data.base==='EUR' && ['USD','GBP','JPY','CHF'].every(c=>Number.isFinite(data.rates?.[c])&&data.rates[c]>0)){
        window.POKE_FX=data;
        window.dispatchEvent(new Event('poke-fx-updated'));
      }
    }catch{}
  }
  refresh();
})();
