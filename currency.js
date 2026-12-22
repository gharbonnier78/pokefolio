(() => {
  const currencies=['EUR','USD','GBP','JPY','CHF'];
  const currency=()=>{try{const c=localStorage.getItem('pokefolio-currency');return currencies.includes(c)?c:'EUR'}catch{return 'EUR'}};
  const convert=(n,from,to)=>{
    const rates={EUR:1,...window.POKE_FX?.rates};
    return Number.isFinite(n)&&rates[from]>0&&rates[to]>0?n/rates[from]*rates[to]:null;
  };
  const format=(n,from='EUR')=>{
    if(!Number.isFinite(n))return 'Prix indisponible';
    const target=currency(),value=convert(n,from,target);
    return new Intl.NumberFormat('fr-FR',{style:'currency',currency:value===null?from:target}).format(value??n)+(value!==null&&target!==from?' ≈':'');
  };
  window.PokeDisplay={currencies,currency,convert,format};
  function init(){
    const header=document.querySelector('.topbar');
    if(header&&!header.querySelector('.currency-switch')){
      const label=document.createElement('label');label.className='currency-switch';
      const select=document.createElement('select');select.setAttribute('aria-label','Devise d’affichage');
      currencies.forEach(c=>select.add(new Option(c,c)));
      select.value=currency();label.append(select);header.append(label);
      select.addEventListener('change',()=>{try{localStorage.setItem('pokefolio-currency',select.value)}catch{return}location.reload()});
    }
    for(const id of ['advisor-budget','budget-input']){
      const input=document.getElementById(id);
      if(!input)continue;
      const field=input.parentElement,old=field.querySelector('span'),suffix=field.querySelector('small,.field-suffix');
      if(old)old.textContent=currency();
      if(suffix)suffix.textContent=currency();
      const value=convert(Number(input.value),'EUR',currency());
      if(value!==null)input.value=Number(value.toFixed(currency()==='JPY'?0:2));
    }
    document.getElementById('budget-input')?.dispatchEvent(new Event('input'));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
