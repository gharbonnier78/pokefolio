(() => {
  // Charge Google AdSense seulement si un identifiant éditeur est configuré. Le message de consentement (RGPD) se règle dans AdSense > Confidentialité et messagerie.
  const id = (window.POKE_ADS || {}).publisherId;
  if (!/^ca-pub-\d{10,20}$/.test(id || '')) return;
  const meta = document.createElement('meta');
  meta.name = 'google-adsense-account'; meta.content = id;
  document.head.append(meta);
  const script = document.createElement('script');
  script.async = true; script.crossOrigin = 'anonymous';
  script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + id;
  document.head.append(script);
})();
