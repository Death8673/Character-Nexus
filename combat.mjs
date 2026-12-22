// Pure combat, rest, resource, fighting style, and cantrip scaling helpers.
export const HIT_DICE = ['d6', 'd8', 'd10', 'd12'];

export const COMBAT_TOGGLES = [
  { id: 'rage', label: 'Rage', shortNote: 'B/P/S resistance · +STR melee dmg' },
  { id: 'mageArmor', label: 'Mage Armor', shortNote: 'Unarmored AC = 13 + DEX' },
  { id: 'shieldSpell', label: 'Shield (spell)', shortNote: '+5 AC until next turn' },
  { id: 'bladesong', label: 'Bladesong', shortNote: '+INT AC (min +1) · +10 ft. speed' },
  { id: 'haste', label: 'Haste', shortNote: '+2 AC · 2× speed · DEX save adv.' },
  { id: 'bless', label: 'Bless', shortNote: '+1d4 attacks & saves' },
];

export const defaultUsedSlots = () => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, pact: 0 });
export const defaultUsedHitDice = () => ({ d6: 0, d8: 0, d10: 0, d12: 0 });
export const defaultDeathSaves = () => ({ successes: 0, failures: 0 });

const nonNegInt = (v) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function sanitizeUsedSlots(raw) {
  const out = defaultUsedSlots();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const k of Object.keys(out)) out[k] = nonNegInt(raw[k]);
  return out;
}

export function sanitizeUsedHitDice(raw) {
  const out = defaultUsedHitDice();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const k of HIT_DICE) out[k] = nonNegInt(raw[k]);
  return out;
}

export function sanitizeUsedResources(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof k === 'string' && k) {
      const n = nonNegInt(v);
      if (n > 0) out[k] = n;
    }
  }
  return out;
}

export function sanitizeActiveToggles(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof k === 'string' && k && v === true) out[k] = true;
  }
  return out;
}

export function sanitizeDeathSaves(raw) {
  const out = defaultDeathSaves();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  out.successes = Math.min(3, nonNegInt(raw.successes));
  out.failures = Math.min(3, nonNegInt(raw.failures));
  return out;
}

export function rageDamage(barbarianLevel) {
  const n = Number(barbarianLevel || 0);
  if (n >= 16) return 4;
  if (n >= 9) return 3;
  return 2;
}

export function computeHitDice(c, cls) {
  const totals = { d6: 0, d8: 0, d10: 0, d12: 0 };
  (c.classes || []).forEach((x, i) => {
    const die = Number(cls[i]?.hitDie || 0);
    const n = Number(x.level || 0);
    const key = 'd' + die;
    if (key in totals && n > 0) totals[key] += n;
  });
  const usedMap = sanitizeUsedHitDice(c.usedHitDice);
  const pools = [];
  for (const die of HIT_DICE) {
    if (totals[die] > 0) {
      const used = Math.min(totals[die], usedMap[die]);
      pools.push({
        die,
        size: Number(die.slice(1)),
        total: totals[die],
        used,
        remaining: totals[die] - used,
      });
    }
  }
  return pools;
}

export function computeClassResources(c, cls, mods) {
  const usedMap = sanitizeUsedResources(c.usedResources);
  const list = [];
  const push = (r) => {
    const used = r.unlimited ? 0 : Math.min(r.max, usedMap[r.id] || 0);
    list.push({
      shortRestRecover: 0,
      pool: false,
      unit: '',
      unlimited: false,
      ...r,
      used,
      remaining: r.unlimited ? Infinity : Math.max(0, r.max - used),
    });
  };

  let hasClericCD = false;
  let hasPaladinCD = false;

  (c.classes || []).forEach((x, i) => {
    const name = String(cls[i]?.name || '').toLowerCase();
    const n = Number(x.level || 0);
    if (n < 1) return;

    if (name === 'barbarian') {
      const unlimited = c.edition === '2014' && n >= 20;
      const max = unlimited ? null : (n < 3 ? 2 : n < 6 ? 3 : n < 12 ? 4 : n < 17 ? 5 : 6);
      push({
        id: 'rage',
        name: 'Rage',
        source: 'Barbarian',
        max,
        unlimited,
        rest: 'long',
        shortRestRecover: c.edition === '2024' ? 1 : 0,
      });
    }

    if (name === 'fighter') {
      const swMax = c.edition === '2024' ? (n >= 10 ? 4 : n >= 4 ? 3 : 2) : 1;
      push({ id: 'second-wind', name: 'Second Wind', source: 'Fighter', max: swMax, rest: 'short' });
      if (n >= 2) {
        push({ id: 'action-surge', name: 'Action Surge', source: 'Fighter', max: n >= 17 ? 2 : 1, rest: 'short' });
      }
      if (n >= 9) {
        push({ id: 'indomitable', name: 'Indomitable', source: 'Fighter', max: n >= 17 ? 3 : n >= 13 ? 2 : 1, rest: 'long' });
      }
    }

    if (name === 'monk' && n >= 2) {
      push({
        id: 'ki',
        name: c.edition === '2024' ? 'Focus Points' : 'Ki Points',
        source: 'Monk',
        max: n,
        rest: 'short',
      });
    }

    if (name === 'cleric' && n >= 2) {
      hasClericCD = true;
      const max = c.edition === '2024' ? (n >= 18 ? 4 : n >= 6 ? 3 : 2) : (n >= 18 ? 3 : n >= 6 ? 2 : 1);
      push({ id: 'channel-divinity-cleric', name: 'Channel Divinity', source: 'Cleric', max, rest: 'short' });
    }

    if (name === 'paladin') {
      push({ id: 'lay-on-hands', name: 'Lay on Hands', source: 'Paladin', max: n * 5, rest: 'long', pool: true, unit: 'HP' });
      if (n >= 3) {
        hasPaladinCD = true;
        const max = c.edition === '2024' ? (n >= 11 ? 3 : 2) : 1;
        push({ id: 'channel-divinity-paladin', name: 'Channel Divinity', source: 'Paladin', max, rest: 'short' });
      }
    }

    if (name === 'bard') {
      push({
        id: 'bardic-inspiration',
        name: 'Bardic Inspiration',
        source: 'Bard',
        max: Math.max(1, Number(mods?.cha || 0)),
        rest: n >= 5 ? 'short' : 'long',
      });
    }

    if (name === 'sorcerer' && n >= 2) {
      push({ id: 'sorcery-points', name: 'Sorcery Points', source: 'Sorcerer', max: n, rest: 'long' });
    }

    if (name === 'druid' && n >= 2) {
      const max = c.edition === '2024' ? (n >= 17 ? 4 : n >= 6 ? 3 : 2) : 2;
      push({ id: 'wild-shape', name: 'Wild Shape', source: 'Druid', max, rest: 'short' });
    }
  });

  if (hasClericCD && hasPaladinCD) {
    for (const r of list) {
      if (r.id === 'channel-divinity-cleric') r.name = 'Channel Divinity (Cleric)';
      if (r.id === 'channel-divinity-paladin') r.name = 'Channel Divinity (Paladin)';
    }
  }

  return list;
}

export function applyShortRest(c, d) {
  c.usedResources = sanitizeUsedResources(c.usedResources);
  c.usedSlots = sanitizeUsedSlots(c.usedSlots);
  const restored = [];

  for (const r of d.classResources || []) {
    if (r.unlimited) continue;
    const prev = Math.min(r.max, c.usedResources[r.id] || 0);
    if (prev <= 0) continue;
    if (r.rest === 'short') {
      delete c.usedResources[r.id];
      restored.push(r.name);
    } else if (r.shortRestRecover > 0) {
      const rec = Math.min(prev, r.shortRestRecover);
      const next = prev - rec;
      if (next > 0) c.usedResources[r.id] = next;
      else delete c.usedResources[r.id];
      restored.push(`${r.name} (+${rec})`);
    }
  }

  if ((d.pactPools || []).length > 0 && c.usedSlots.pact > 0) {
    c.usedSlots.pact = 0;
    restored.push('Pact Magic slots');
  }

  const summary = restored.length
    ? 'Short rest complete — restored: ' + restored.join(', ') + '.'
    : 'Short rest complete — all short-rest resources were already full.';
  return { restored, summary };
}

export function applyLongRest(c, d) {
  c.usedResources = sanitizeUsedResources(c.usedResources);
  c.usedSlots = sanitizeUsedSlots(c.usedSlots);
  c.usedHitDice = sanitizeUsedHitDice(c.usedHitDice);
  c.deathSaves = sanitizeDeathSaves(c.deathSaves);
  const restored = [];

  if (c.currentHP !== null && c.currentHP < d.hp) {
    restored.push(`HP (${c.currentHP} → ${d.hp})`);
  }
  c.currentHP = d.hp;

  const anySlotsUsed = Object.values(c.usedSlots).some((n) => n > 0);
  c.usedSlots = defaultUsedSlots();
  if (anySlotsUsed) restored.push('all spell slots');

  const restoredRes = [];
  for (const r of d.classResources || []) {
    if (!r.unlimited && (c.usedResources[r.id] || 0) > 0) restoredRes.push(r.name);
  }
  c.usedResources = {};
  if (restoredRes.length) restored.push(...restoredRes);

  const totalDice = (d.hitDice || []).reduce((s, h) => s + h.total, 0);
  let budget = Math.max(1, Math.floor(totalDice / 2));
  let recoveredDice = 0;
  for (const die of ['d12', 'd10', 'd8', 'd6']) {
    const used = c.usedHitDice[die] || 0;
    if (used > 0 && budget > 0) {
      const take = Math.min(used, budget);
      c.usedHitDice[die] = used - take;
      budget -= take;
      recoveredDice += take;
    }
  }
  if (recoveredDice > 0) {
    restored.push(`${recoveredDice} Hit ${recoveredDice === 1 ? 'Die' : 'Dice'}`);
  }

  if (c.deathSaves.successes > 0 || c.deathSaves.failures > 0) {
    restored.push('death saves');
  }
  c.deathSaves = defaultDeathSaves();

  const summary = restored.length
    ? 'Long rest complete — restored: ' + restored.join(', ') + '.'
    : 'Long rest complete — HP, slots, Hit Dice, and resources were already full.';
  return { restored, summary };
}

const STYLE_MAP = {
  defense: 'defense',
  archery: 'archery',
  dueling: 'dueling',
  'thrown weapon fighting': 'thrown',
};

function matchFightingStyle(rawName) {
  if (!rawName || typeof rawName !== 'string') return null;
  const cleaned = rawName
    .trim()
    .toLowerCase()
    .replace(/^fighting\s+style\s*[:\-–—]\s*/, '')
    .replace(/^fighting\s+style\s*\((.+)\)$/, '$1')
    .trim();
  return STYLE_MAP[cleaned] || null;
}

export function detectFightingStyles(c, creation, activeFeats) {
  const found = new Set();
  const check = (name) => {
    const s = matchFightingStyle(name);
    if (s) found.add(s);
  };
  for (const f of c.features || []) check(f);
  for (const f of creation?.features || []) check(f?.name);
  for (const f of activeFeats || []) check(f?.name);
  return [...found];
}

export function cantripTier(totalLevel) {
  const l = Math.max(1, Number(totalLevel || 1));
  if (l >= 17) return 4;
  if (l >= 11) return 3;
  if (l >= 5) return 2;
  return 1;
}

const CANTRIP_DMG_RE = /\b(\d+)d(\d+)\s+(acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder)\b/i;

export function scaleCantrip(spellRecord, totalLevel) {
  if (!spellRecord || Number(spellRecord.level) !== 0) return null;
  const tier = cantripTier(totalLevel);
  const name = String(spellRecord.name || '').trim();
  if (/^eldritch\s+blast$/i.test(name)) {
    return {
      tier,
      beams: tier,
      base: '1d10 force',
      damageType: 'force',
      scaled: `${tier} ${tier === 1 ? 'beam' : 'beams'} of 1d10 force`,
    };
  }
  const text = Array.isArray(spellRecord.details) ? spellRecord.details.join(' ') : String(spellRecord.details || '');
  const m = text.match(CANTRIP_DMG_RE);
  if (!m) return null;
  const baseCount = Number(m[1]);
  const die = Number(m[2]);
  const damageType = m[3].toLowerCase();
  if (!baseCount || !die) return null;
  return {
    tier,
    base: `${baseCount}d${die} ${damageType}`,
    damageType,
    scaled: `${baseCount * tier}d${die} ${damageType}`,
  };
}
