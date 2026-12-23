(() => {
  // Bouton de don discret, affiché uniquement si un lien https est configuré dans support-config.js.
  const config = window.POKE_SUPPORT || {};
  let url;
  try { url = new URL(config.url); } catch { return; }
  if (url.protocol !== 'https:') return;
  const bar = document.createElement('aside');
  bar.className = 'support-bar';
  const text = document.createElement('p');
  text.textContent = 'Pokéfolio est gratuit et sans publicité intrusive. Si le site t’aide, tu peux le soutenir.';
  const link = document.createElement('a');
  link.href = url.href; link.target = '_blank'; link.rel = 'noopener sponsored'; link.textContent = config.label || 'Soutenir Pokéfolio';
  bar.append(text, link);
  const footer = document.querySelector('footer');
  if (footer) footer.before(bar); else document.body.append(bar);
})();
