(() => {
  const config=window.POKE_SUPABASE||{};
  const ready=/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url||'') && /^(sb_publishable_|eyJ)/.test(config.publishableKey||'');
  const keys=['pokefolio-watchlist','pokefolio-watchdata','pokefolio-owned-v1','pokefolio-sealed-alerts-v1'];
  const button=document.querySelector('.topbar .avatar');
  if(!button)return;
  button.textContent='Compte';button.setAttribute('aria-label','Ouvrir mon compte');
  const dialog=document.createElement('dialog');dialog.className='account-dialog';
  dialog.innerHTML=`<button type="button" class="account-close" aria-label="Fermer">×</button>
    <h2>Mon compte</h2><p class="account-status" role="status"></p>
    <form class="account-form">
      <label>Action<select name="mode"><option value="login">Se connecter</option><option value="register">Créer un compte</option></select></label>
      <label class="account-name" hidden>Identifiant<input name="name" minlength="3" maxlength="40" autocomplete="nickname"></label>
      <label>E-mail<input name="email" type="email" required autocomplete="email"></label>
      <label>Mot de passe<input name="password" type="password" minlength="8" required autocomplete="current-password"></label>
      <label class="account-confirm" hidden>Répéter le mot de passe<input name="confirm" type="password" autocomplete="new-password"></label>
      <button type="submit">Se connecter</button>
    </form>
    <div class="account-signed" hidden><p class="account-user"></p><button class="account-sync" type="button">Synchroniser mes données</button><button class="account-logout" type="button">Se déconnecter</button></div>`;
  document.body.append(dialog);
  const form=dialog.querySelector('form'),status=dialog.querySelector('.account-status'),signed=dialog.querySelector('.account-signed');
  let client=null,user=null,loading=false;
  const message=t=>status.textContent=t;
  button.onclick=()=>dialog.showModal();
  dialog.querySelector('.account-close').onclick=()=>dialog.close();
  function mode(){
    const register=form.elements.mode.value==='register';
    for(const [selector,name] of [['.account-name','name'],['.account-confirm','confirm']]){
      dialog.querySelector(selector).hidden=!register;form.elements[name].required=register;
      form.elements[name].disabled=!register;
    }
    form.elements.password.autocomplete=register?'new-password':'current-password';
    form.querySelector('button').textContent=register?'Créer un compte':'Se connecter';
  }
  form.elements.mode.onchange=mode;mode();
  function showUser(u){
    user=u;form.hidden=!!u;signed.hidden=!u;
    button.textContent=u?'Mon compte':'Compte';
    dialog.querySelector('.account-user').textContent=u?(u.user_metadata?.display_name||u.email||'Compte connecté'):'';
  }
  const snapshot=()=>Object.fromEntries(keys.map(k=>{try{return [k,JSON.parse(localStorage.getItem(k)|| (k==='pokefolio-watchdata'?'{}':'[]'))]}catch{return [k,null]}}));
  async function sync(){
    if(!client||!user||loading)return;
    loading=true;
    try{
      const {data,error}=await client.from('pokefolio_data').select('data').eq('user_id',user.id).maybeSingle();
      if(error)throw error;
      const remote=data?.data||{},local=snapshot();
      if(Object.keys(remote).length){
        // Éviter d'écraser les données locales sans choix explicite.
        if(!confirm('Remplacer les favoris, le classeur et les alertes de cet appareil par ceux du compte ? Annule pour conserver les données locales.')){message('Synchronisation annulée.');return}
        for(const k of keys)if(remote[k]!==undefined)localStorage.setItem(k,JSON.stringify(remote[k]));
        message('Données du compte récupérées.');location.reload();
      }else{
        const result=await client.from('pokefolio_data').upsert({user_id:user.id,data:local,updated_at:new Date().toISOString()});
        if(result.error)throw result.error;
        message('Données de cet appareil enregistrées dans ton compte.');
      }
    }catch{message('Synchronisation impossible. Vérifie la configuration et la connexion.')}finally{loading=false}
  }
  dialog.querySelector('.account-sync').onclick=sync;
  dialog.querySelector('.account-logout').onclick=async()=>{if(client){const {error}=await client.auth.signOut();if(error){message('Déconnexion impossible.');return}showUser(null);message('Déconnecté.')}};
  form.onsubmit=async e=>{
    e.preventDefault();if(!client){message('Supabase doit être configuré avant de continuer.');return}
    const email=form.elements.email.value.trim(),password=form.elements.password.value,name=form.elements.name.value.trim(),register=form.elements.mode.value==='register';
    if(register && password!==form.elements.confirm.value){message('Les mots de passe diffèrent.');return}
    form.querySelector('button').disabled=true;
    try{
      const result=register?await client.auth.signUp({email,password,options:{data:{display_name:name},emailRedirectTo:'https://gharbonnier78.github.io/pokefolio/'}}):await client.auth.signInWithPassword({email,password});
      if(result.error)throw result.error;
      form.elements.password.value='';form.elements.confirm.value='';
      if(result.data.session){showUser(result.data.user);message('Connecté. Tu peux synchroniser tes données.')}
      else message('Vérifie ton e-mail pour confirmer ton compte.');
    }catch{message('Connexion impossible. Vérifie tes informations ou confirme ton e-mail.')}finally{form.querySelector('button').disabled=false}
  };
  async function init(){
    if(!ready){message('Configuration Supabase nécessaire.');return}
    try{
      const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2');
      client=createClient(config.url,config.publishableKey);
      const {data,error}=await client.auth.getSession();if(error)throw error;
      showUser(data.session?.user||null);
      client.auth.onAuthStateChange((_event,session)=>showUser(session?.user||null));
    }catch{message('Service de connexion indisponible.')}
  }
  init();
})();
