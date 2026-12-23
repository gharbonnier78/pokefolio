(() => {
  // Notifications d’alertes sur tous les appareils : chaque personne reçoit un « sujet » ntfy privé et aléatoire.
  const KEY = 'pokefolio-ntfy-topic';
  const valid = t => /^pokefolio-[0-9a-f]{20}$/.test(t || '');
  window.pokeNtfyTopic = () => {
    let topic = null;
    try { topic = localStorage.getItem(KEY); } catch {}
    if (!valid(topic)) {
      const bytes = crypto.getRandomValues(new Uint8Array(10));
      topic = 'pokefolio-' + [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
      try { localStorage.setItem(KEY, topic); } catch {}
    }
    return topic;
  };
  const form = document.getElementById('sealed-alert-form');
  if (!form) return;
  const topic = window.pokeNtfyTopic();
  const panel = document.createElement('div');
  panel.className = 'push-panel';
  const title = document.createElement('h3');
  title.textContent = 'Notifications sur tous tes appareils';
  const help = document.createElement('p');
  help.textContent = 'Un service vérifie tes alertes toutes les 6 heures, même site fermé. Pour être prévenu, chaque personne doit s’abonner une fois : installe l’application gratuite ntfy (sans compte), puis clique sur « S’abonner », ou colle ce sujet dans l’app. Sur ordinateur, ouvre ntfy.sh/app. Ne partage pas ce sujet. Connecte-toi à ton compte pour que tes alertes soient enregistrées.';
  const code = document.createElement('code');
  code.textContent = topic;
  const open = document.createElement('a');
  open.href = 'https://ntfy.sh/' + topic; open.target = '_blank'; open.rel = 'noopener'; open.textContent = 'Ouvrir dans le navigateur ↗';
  const copy = document.createElement('button');
  copy.type = 'button'; copy.textContent = 'Copier le sujet';
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(topic); copy.textContent = 'Copié ✓'; } catch { copy.textContent = 'Copie impossible'; } });
  const test = document.createElement('button');
  test.type = 'button'; test.textContent = 'Envoyer une notification test';
  test.addEventListener('click', async () => {
    test.textContent = 'Envoi…';
    try {
      const r = await fetch('https://ntfy.sh/' + topic, { method: 'POST', body: 'Test Pokéfolio : les notifications fonctionnent.', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, signal: AbortSignal.timeout(8000) });
      test.textContent = r.ok ? 'Test envoyé ✓' : 'Échec du test';
    } catch { test.textContent = 'Échec du test'; }
  });
  const sub = document.createElement('a');
  sub.href = 'ntfy://ntfy.sh/' + topic; sub.className = 'push-main'; sub.textContent = 'S’abonner dans l’app ntfy';
  const install = document.createElement('a');
  install.href = 'https://docs.ntfy.sh/subscribe/phone/'; install.target = '_blank'; install.rel = 'noopener'; install.textContent = 'Installer ntfy (gratuit) ↗';
  const web = document.createElement('a');
  web.href = 'https://ntfy.sh/app'; web.target = '_blank'; web.rel = 'noopener'; web.textContent = 'Ou sur ordinateur : ntfy.sh/app ↗';
  const row = document.createElement('div'); row.className = 'push-row'; row.append(sub, install, web, copy, test, open);
  panel.append(title, help, code, row);
  form.after(panel);
})();
