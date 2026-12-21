(() => {
  const RATE_URL = 'https://www.poke-life.com/data/pull-rates.csv';
  let ratesPromise;
  const englishCards = new Map();

  function normalize(value) {
    return String(value ?? '').toLocaleLowerCase('en').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function parseCSVLine(line) {
    const cells = [];
    let cell = '';
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const character = line[index];
      if (character === '"') {
        if (quoted && line[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = !quoted;
      } else if (character === ',' && !quoted) {
        cells.push(cell);
        cell = '';
      } else cell += character;
    }
    cells.push(cell);
    return cells;
  }

  async function load() {
    if (!ratesPromise) {
      ratesPromise = fetch(RATE_URL, { headers: { Accept: 'text/csv' } })
        .then(response => {
          if (!response.ok) throw new Error(`Pull-rate source ${response.status}`);
          return response.text();
        })
        .then(csv => {
          const lines = csv.trim().split(/\r?\n/);
          const headers = parseCSVLine(lines.shift()).map(header => header.replace(/^\uFEFF/, ''));
          return lines.filter(Boolean).map(line => {
            const values = parseCSVLine(line);
            return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']));
          }).map(row => ({
            ...row,
            rate: Number(row.rate),
            cards_in_rarity: row.cards_in_rarity ? Number(row.cards_in_rarity) : null,
            ci95_lower: Number(row.ci95_lower) || null,
            ci95_upper: Number(row.ci95_upper) || null,
            packs: Number(row.packs) || null,
          })).filter(row => Number.isFinite(row.rate) && row.rate > 0);
        })
        .then(rows => {
          const status = document.querySelector('#pull-rate-status');
          if (status) status.textContent = `${rows.length} taux observés chargés · Poké Life, ouvertures vérifiées, licence CC BY 4.0.`;
          return rows;
        })
        .catch(() => {
          const status = document.querySelector('#pull-rate-status');
          if (status) status.textContent = 'La base de taux est momentanément inaccessible. Aucun pourcentage ne sera inventé.';
          return [];
        });
    }
    return ratesPromise;
  }

  async function getEnglishCard(id, card) {
    if (!englishCards.has(id)) {
      englishCards.set(id, fetch(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(id)}`, {
        headers: { Accept: 'application/json' },
      }).then(response => {
        if (!response.ok) throw new Error('English card not found');
        return response.json();
      }));
    }
    try {
      return await englishCards.get(id);
    } catch {
      return card;
    }
  }

  function tierKey(value) {
    const rarity = normalize(value);
    if (rarity.includes('rare holo vmax')) return 'vmax or vstar';
    if (rarity.includes('rare holo v')) return 'pokemon v';
    if (rarity.includes('rare rainbow')) return 'rainbow rare';
    if (rarity.includes('rare secret')) return 'gold secret';
    return rarity;
  }

  function percent(value, digits = 3) {
    return `${value.toLocaleString('fr-FR', { maximumFractionDigits: digits })} %`;
  }

  async function estimate(card, details, packCount = 6) {
    const rows = await load();
    if (!rows.length) return 'La base d’ouvertures est inaccessible. Les chances précises de cette carte ne sont pas disponibles.';

    const english = await getEnglishCard(card.id, details ?? card.api ?? card);
    const setName = english?.set?.name || details?.set?.name || card.set || '';
    const rarity = english?.rarity || details?.rarity || card.api?.rarity || '';
    const setRows = rows.filter(row => normalize(row.set_name) === normalize(setName));
    const match = setRows.find(row => tierKey(row.rarity) === tierKey(rarity));

    if (!match) {
      return `Pas d’échantillon public trouvé pour « ${setName} · ${rarity || 'rareté inconnue'} ». La source ne couvre pas toutes les extensions et raretés ; aucun taux n’est extrapolé.`;
    }

    const packs = Math.max(1, Math.min(1000, Number(packCount) || 1));
    const confidence = {
      high: 'confiance élevée dans cet échantillon',
      moderate: 'confiance moyenne dans cet échantillon',
      limited: 'échantillon limité',
      estimated: 'estimation de la source',
    }[match.confidence] || `confiance ${match.confidence}`;
    const tierRate = match.rate;
    const perPackTier = percent(tierRate * 100, 2);
    const packOdds = match.packs ? `${match.packs.toLocaleString('fr-FR')} boosters observés` : 'taille d’échantillon non indiquée';

    if (!match.cards_in_rarity) {
      const atLeastOneTier = (1 - Math.pow(1 - tierRate, packs)) * 100;
      return `${match.rarity} : ${perPackTier} par paquet pour toute la rareté. Sur ${packs} booster${packs > 1 ? 's' : ''}, environ ${percent(atLeastOneTier)} d’en obtenir au moins une. Chance de cette carte précise non calculable (nombre de cartes manquant). ${confidence} · ${packOdds}.`;
    }

    // The registry provides rarity hit rates and the number of cards in that tier.
    // Dividing evenly across the tier is an explicit estimate, not a published per-card odds figure.
    const oneCardRate = tierRate / match.cards_in_rarity;
    const atLeastOne = (1 - Math.pow(1 - oneCardRate, packs)) * 100;
    const lowRange = match.ci95_lower ? percent((match.ci95_lower / match.cards_in_rarity) * 100, 3) : null;
    const highRange = match.ci95_upper ? percent((match.ci95_upper / match.cards_in_rarity) * 100, 3) : null;
    const interval = lowRange && highRange ? ` Fourchette indicative par booster : ${lowRange} à ${highRange}.` : '';
    return `Estimation pour ${packs} booster${packs > 1 ? 's' : ''} : ${percent(atLeastOne)} de tirer au moins cette carte. Environ ${percent(oneCardRate * 100, 4)} par booster, en répartissant également le taux ${match.rarity} (${perPackTier}) entre ${match.cards_in_rarity} cartes. C’est une hypothèse, pas une cote officielle.${interval} ${confidence} · ${packOdds}.`;
  }

  window.PokeOdds = { load, estimate };
})();
