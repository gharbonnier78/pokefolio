(() => {
  const alertKey='pokefolio-sealed-alerts-v1';
  const status=document.querySelector('#backup-status');
  document.querySelector('#backup-export').addEventListener('click',()=>{
    try{
      const backup={format:'pokefolio-backup-1',watchlist,watchData,
        collection:window.pokeCollection?.export()||[],
        alerts:JSON.parse(localStorage.getItem(alertKey)||'[]')};
      const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;link.download='pokefolio-sauvegarde.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      status.textContent='Sauvegarde préparée.';
    }catch{status.textContent='Impossible de préparer la sauvegarde.'}
  });
  const input=document.querySelector('#backup-file');
  document.querySelector('#backup-import').addEventListener('click',()=>input.click());
  input.addEventListener('change',async()=>{
    try{
      const file=input.files[0];
      if(!file||file.size>20*1024*1024)throw Error();
      const data=JSON.parse(await file.text());
      if(data.format!=='pokefolio-backup-1'||!Array.isArray(data.watchlist)||
         !data.watchData||typeof data.watchData!=='object'||!Array.isArray(data.alerts))throw Error();
      const ids=data.watchlist.filter(id=>typeof id==='string' && /^[a-zA-Z0-9.!_%+-]{1,100}$/.test(id));
      const merged={...watchData};
      for(const id of ids){
        const c=data.watchData[id];
        if(c && c.id===id && typeof c.name==='string' && !merged[id])merged[id]=toSavedCard(c);
      }
      const existing=JSON.parse(localStorage.getItem(alertKey)||'[]');
      const alerts=Array.isArray(existing)?existing.slice():[];
      for(const a of data.alerts){
        if(a && typeof a.id==='string' && ['average','target','unit'].includes(a.rule) &&
          !alerts.some(x=>x.id===a.id&&x.rule===a.rule&&x.target===a.target&&x.units===a.units))
          alerts.push(a);
      }
      const list=[...new Set([...watchlist,...ids])];
      localStorage.setItem(watchKey,JSON.stringify(list));
      localStorage.setItem(watchDataKey,JSON.stringify(merged));
      localStorage.setItem(alertKey,JSON.stringify(alerts));
      window.pokeCollection?.import(data.collection);
      location.reload();
    }catch{status.textContent='Fichier illisible ou stockage indisponible. Vérifie la sauvegarde.'}
    finally{input.value=''}
  });
})();
