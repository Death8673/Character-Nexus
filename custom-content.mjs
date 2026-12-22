// In-app custom content: pure helpers for the dedicated local custom pack.
// Nothing here touches the DOM or IndexedDB, so it can be unit-tested directly.
import { normalizePack, AB } from './rules.mjs';

export const CUSTOM_PACK_ID = 'local-custom-entries';
export const CUSTOM_PACK_NAME = 'My custom content';
export const CATEGORIES = ['classes', 'subclasses', 'races', 'backgrounds', 'feats', 'spells', 'items'];
export const FEAT_TYPES = ['origin', 'general', 'fighting-style', 'epic-boon'];
export const SPELL_SCHOOLS = ['Abjuration', 'Conjuration', 'Divination', 'Enchantment', 'Evocation', 'Illusion', 'Necromancy', 'Transmutation'];
export const ITEM_TYPES = ['Weapon', 'Armor', 'Shield', 'Wondrous Item', 'Ring', 'Potion', 'Scroll', 'Wand', 'Rod', 'Staff', 'Ammunition', 'Equipment'];
export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact', 'Varies'];
export const CASTER_TYPES = [['', 'No spellcasting'], ['full', 'Full caster'], ['half', 'Half caster (from level 1)'], ['half-late', 'Half caster (from level 2)'], ['third', 'Third caster (from level 3)'], ['pact', 'Pact magic']];

const clean = (v) => String(v ?? '').trim();
export const slugify = (s) => clean(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'entry';
export const splitDetails = (text) => String(text ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
export const isCustomId = (id) => typeof id === 'string' && id.startsWith('local:');
export const customPackOf = (packs) => packs.find((p) => p.id === CUSTOM_PACK_ID) || null;
export const customEntryFor = (packs, id) => customPackOf(packs)?.entries.find((e) => e.id === id) || null;

export function uniqueCustomId(category, edition, name, taken = new Set()) {
  const base = 'local:' + category + ':' + edition + ':' + slugify(name);
  let id = base, n = 2;
  while (taken.has(id)) id = base + '-' + n++;
  return id;
}

// Upsert into the dedicated pack; returns a new packs array (custom pack kept last).
export function upsertCustom(packs, entry) {
  const pack = customPackOf(packs);
  const entries = [...(pack?.entries || []).filter((e) => e.id !== entry.id), entry];
  const next = { id: CUSTOM_PACK_ID, name: CUSTOM_PACK_NAME, entries };
  return [...packs.filter((p) => p.id !== CUSTOM_PACK_ID), next];
}
// Remove one custom entry / enrichment; drops the pack entirely when it becomes empty.
export function removeCustom(packs, id) {
  const pack = customPackOf(packs);
  if (!pack) return packs;
  const entries = pack.entries.filter((e) => e.id !== id);
  const rest = packs.filter((p) => p.id !== CUSTOM_PACK_ID);
  return entries.length ? [...rest, { ...pack, entries }] : rest;
}
const stripRuntime = ({ approval, local, ...rest }) => rest;
export function exportCustomPack(packs) {
  return { schema: 1, name: CUSTOM_PACK_NAME, entries: (customPackOf(packs)?.entries || []).map(stripRuntime) };
}

// Merge an enrich:true record onto the built-in record it extends.
export function mergeEnrichment(prior, x) {
  const addsText = Array.isArray(x.details) && x.details.some((t) => clean(t));
  const unlocks = !!x.builder || addsText;
  return {
    ...prior, ...x,
    approval: prior.approval === 'reference-only' && unlocks ? 'unverified' : prior.approval,
    referenceOnly: unlocks ? false : prior.referenceOnly,
    local: true, enrichedBy: 'custom',
  };
}

// Combine built-in records with local packs. Other packs keep their existing
// last-one-wins behaviour; the dedicated custom pack is applied last and its
// enrich:true records merge onto the record they extend (so later imports can
// never hide them, and reverting restores the built-in record exactly).
export function combineCatalogue(base, packs) {
  const merged = new Map();
  for (const e of base) merged.set(e.id, e);
  for (const p of packs) if (p.id !== CUSTOM_PACK_ID) for (const e of p.entries || []) merged.set(e.id, e);
  for (const p of packs) if (p.id === CUSTOM_PACK_ID) for (const e of p.entries || []) {
    const prior = merged.get(e.id);
    merged.set(e.id, e.enrich && prior ? mergeEnrichment(prior, e) : e);
  }
  return [...merged.values()];
}

// Slot progressions are plain mechanical tables used to give custom caster classes spell slots.
const FULL = [[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 3, 1, 1, 1], [4, 3, 3, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 3, 3, 2, 2, 1]];
const HALF = [[], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2]];
const HALF_EARLY = [[2], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2]];
const THIRD = [[], [], [2], [3], [3], [3], [4, 2], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1]];
const PACT_SLOTS = [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4];
const PACT_LEVEL = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5];
export function casterLevels(type, cantrips = true) {
  if (!CASTER_TYPES.some(([v]) => v === type) || !type) return null;
  return Array.from({ length: 20 }, (_, i) => {
    const level = i + 1;
    const sc = {};
    if (type === 'pact') {
      for (let s = 1; s <= 5; s++) sc['spell_slots_level_' + s] = s === PACT_LEVEL[i] ? PACT_SLOTS[i] : 0;
      sc.cantrips_known = cantrips ? (level >= 10 ? 4 : level >= 4 ? 3 : 2) : 0;
    } else {
      const row = { full: FULL, half: HALF_EARLY, 'half-late': HALF, third: THIRD }[type][i];
      for (let s = 1; s <= 9; s++) sc['spell_slots_level_' + s] = row[s - 1] || 0;
      if (type === 'full' || type === 'third') sc.cantrips_known = cantrips ? (level >= 10 ? 4 : level >= 4 ? 3 : 2) : 0;
    }
    return { level, spellcasting: sc };
  });
}

const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

// Build a pack record from editor form values. Returns {entry, errors}.
// form: {mode:'new'|'edit'|'enrich', id, name, category, edition, source, rights, details, ...category fields}
// ctx: {takenIds:Set, prior: existing record being enriched/edited (optional)}
export function buildCustomEntry(form, ctx = {}) {
  const errors = [];
  const mode = form.mode || 'new';
  const enrich = mode === 'enrich';
  const prior = ctx.prior || null;
  const category = enrich && prior ? prior.category : form.category;
  const edition = enrich && prior ? prior.edition : form.edition;
  const name = enrich && prior ? prior.name : clean(form.name);
  if (!CATEGORIES.includes(category)) errors.push('Choose a category.');
  if (!['2014', '2024'].includes(edition) && !(enrich && edition === 'unknown')) errors.push('Choose the 2014 or 2024 edition.');
  if (!name) errors.push('Enter a name.');
  const details = splitDetails(form.details);
  if (enrich && !details.length) errors.push('Add at least one line of rules text.');
  const entry = {
    id: enrich && prior ? prior.id : mode === 'edit' && form.id ? form.id : uniqueCustomId(category, edition, name, ctx.takenIds || new Set()),
    name, category, edition,
    source: clean(form.source) || 'Custom homebrew',
    rights: clean(form.rights) || 'Author-owned',
    details,
  };
  if (enrich) entry.enrich = true;

  if (category === 'classes') {
    const hitDie = Number(form.hitDie);
    const saves = [...new Set(form.saves || [])].filter((a) => AB.includes(a));
    if (enrich && prior) {
      entry.hitDie = [6, 8, 10, 12].includes(hitDie) ? hitDie : prior.hitDie;
      entry.saves = saves.length ? saves : prior.saves;
    } else {
      entry.hitDie = hitDie;
      entry.saves = saves;
      if (![6, 8, 10, 12].includes(hitDie)) errors.push('Choose a hit die (d6, d8, d10 or d12).');
      if (saves.length !== 2) errors.push('Choose exactly two saving throws.');
    }
    const caster = form.casterType || '';
    const ability = clean(form.casting);
    if (caster) {
      if (!AB.includes(ability)) errors.push('Choose the spellcasting ability.');
      entry.casting = ability;
      entry.casterType = caster;
      entry.builder = { ...(prior?.builder || {}), levels: casterLevels(caster, form.cantrips !== false) };
    } else if (!enrich) {
      entry.casting = null;
    } else if (ability) entry.casting = ability;
  }

  if (category === 'subclasses') {
    const parent = clean(form.parent) || (enrich && prior ? prior.parent : '');
    if (!parent) errors.push('Choose or type the parent class.');
    if (parent) entry.parent = parent;
  }

  if (category === 'spells') {
    const level = form.level === '' || form.level === undefined || form.level === null ? (enrich && prior ? prior.level : NaN) : Number(form.level);
    if (!Number.isInteger(level) || level < 0 || level > 9) errors.push('Spell level must be 0 (cantrip) to 9.');
    entry.level = level;
    for (const k of ['school', 'castingTime', 'range', 'duration', 'components']) if (clean(form[k])) entry[k] = clean(form[k]);
    entry.ritual = !!form.ritual;
    entry.concentration = !!form.concentration;
    const classes = [...new Set((form.classes || (enrich && prior?.classes) || []).map(clean).filter(Boolean))];
    entry.classes = classes;
    if (!classes.length && !enrich) errors.push('Choose at least one class that can cast this spell.');
    if (!classes.length && enrich) delete entry.classes;
  }

  if (category === 'items') {
    if (clean(form.itemType)) entry.itemType = clean(form.itemType);
    if (clean(form.rarity)) entry.rarity = clean(form.rarity);
    entry.attunement = !!form.attunement;
  }

  if (category === 'feats') {
    const b = { ...(enrich && prior?.builder ? prior.builder : {}) };
    if (form.featType) b.featType = form.featType;
    const p = {};
    const minLevel = num(form.minLevel);
    if (minLevel) p.minimum_level = minLevel;
    const ability = clean(form.prereqAbility), score = num(form.prereqScore);
    if (ability && score) p.anyStats = { [ability]: score };
    const feature = clean(form.prereqFeature);
    if (feature) p.feature_named = feature;
    if (form.prereqSpellcasting) p.spellcasting = true;
    if (Object.keys(p).length) b.prerequisites = p;
    else if (!(enrich && prior?.builder?.prerequisites)) b.prerequisites = b.prerequisites && !Array.isArray(b.prerequisites) ? b.prerequisites : [];
    if (form.repeatable) b.repeatable = true;
    entry.builder = b;
  }

  if (category === 'races') {
    const speed = num(form.speed);
    if (speed) entry.speed = speed;
  }

  if (!errors.length) {
    try { normalizePack({ schema: 1, entries: [entry] }); } catch (e) { errors.push(e.message); }
  }
  return { entry, errors };
}

// Turn a stored custom record (or a built-in record being enriched) back into form values.
export function formFromRecord(r, mode) {
  const f = {
    mode, id: r.id, name: r.name, category: r.category, edition: r.edition,
    source: r.source || 'Custom homebrew',
    rights: mode === 'enrich' && !r.enrichedBy ? 'Author-owned' : r.rights || 'Author-owned',
    details: (r.details || []).join('\n'),
    hitDie: r.hitDie || 8, saves: r.saves || [], casterType: r.casterType || '', casting: r.casting || '',
    parent: r.parent || '', level: r.level ?? 0, school: r.school || '', castingTime: r.castingTime || '', range: r.range || '',
    duration: r.duration || '', components: r.components || '', ritual: !!r.ritual, concentration: !!r.concentration, classes: r.classes || [],
    itemType: r.itemType || '', rarity: r.rarity || '', attunement: !!r.attunement,
    featType: r.builder?.featType || '', repeatable: !!r.builder?.repeatable, speed: r.speed || '',
  };
  const p = r.builder?.prerequisites;
  if (p && !Array.isArray(p)) {
    f.minLevel = p.minimum_level || '';
    const [ab, sc] = Object.entries(p.anyStats || {})[0] || [];
    f.prereqAbility = ab || ''; f.prereqScore = sc || '';
    f.prereqFeature = p.feature_named || ''; f.prereqSpellcasting = !!p.spellcasting;
  } else if (Array.isArray(p) && p[0]?.ability_score) { f.prereqAbility = p[0].ability_score.index; f.prereqScore = p[0].minimum_score; }
  return f;
}
