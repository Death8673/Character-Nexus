// In-app custom content: pure helpers for the dedicated local custom pack.
// Nothing here touches the DOM or IndexedDB, so it can be unit-tested directly.
import { normalizePack, AB, SKILLS, DAMAGE_TYPES, WEAPON_PROPERTIES, ARMOR_CATEGORIES } from './rules.mjs';
export { DAMAGE_TYPES, WEAPON_PROPERTIES, ARMOR_CATEGORIES };
export const ASI_CHOICE_PRESETS = [['', 'None'], ['2-1', '+2 / +1'], ['1-1-1', '+1 / +1 / +1'], ['2-1-or-1-1-1', '+2/+1 or +1/+1/+1'], ['1', '+1 to one ability']];
export const WEAPON_ABILITIES = [['auto', 'Auto (STR melee / DEX ranged)'], ['finesse', 'Finesse (higher of STR / DEX)'], ['str', 'STR'], ['dex', 'DEX'], ['spell', 'Spellcasting ability']];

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
  const unlocks = !!x.builder || !!x.effects || addsText;
  const effects = prior.effects || x.effects ? { ...(prior.effects || {}), ...(x.effects || {}) } : undefined;
  return {
    ...prior, ...x,
    ...(effects ? { effects } : {}),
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


const SKILL_KEYS = Object.keys(SKILLS);
const intOrNull = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : NaN;
};

// Normalize and validate optional mechanical effects. Returns { effects: object|null, errors: string[] }.
export function buildEffects(raw, category) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || category === 'spells') return { effects: null, errors };
  const ef = {};

  // Fixed ability bonuses
  if (raw.abilityBonuses && typeof raw.abilityBonuses === 'object') {
    const ab = {};
    for (const a of AB) {
      const n = intOrNull(raw.abilityBonuses[a]);
      if (Number.isNaN(n)) errors.push(a.toUpperCase() + ' bonus must be a whole number.');
      else if (n && (n < -10 || n > 10)) errors.push(a.toUpperCase() + ' bonus must be between -10 and +10.');
      else if (n) ab[a] = n;
    }
    if (Object.keys(ab).length) ef.abilityBonuses = ab;
  }

  // Ability score floors (e.g. STR 19)
  if (raw.abilityFloors && typeof raw.abilityFloors === 'object') {
    const fl = {};
    for (const a of AB) {
      const n = intOrNull(raw.abilityFloors[a]);
      if (Number.isNaN(n)) errors.push(a.toUpperCase() + ' floor must be a whole number.');
      else if (n !== null && (n < 1 || n > 30)) errors.push(a.toUpperCase() + ' floor must be between 1 and 30.');
      else if (n) fl[a] = n;
    }
    if (Object.keys(fl).length) ef.abilityFloors = fl;
  }

  // Capped ability bonuses (e.g. CON +2 up to 20)
  if (raw.cappedAbilityBonuses && typeof raw.cappedAbilityBonuses === 'object') {
    const cap = {};
    for (const a of AB) {
      const entry = raw.cappedAbilityBonuses[a];
      if (!entry || typeof entry !== 'object') continue;
      const bonus = intOrNull(entry.bonus);
      const max = intOrNull(entry.max ?? 20);
      if (Number.isNaN(bonus)) errors.push(a.toUpperCase() + ' capped bonus must be a whole number.');
      else if (bonus && (bonus < -10 || bonus > 10)) errors.push(a.toUpperCase() + ' capped bonus must be between -10 and +10.');
      else if (Number.isNaN(max)) errors.push(a.toUpperCase() + ' cap max must be a whole number.');
      else if (max !== null && (max < 1 || max > 30)) errors.push(a.toUpperCase() + ' cap max must be between 1 and 30.');
      else if (bonus) cap[a] = { bonus, max: max ?? 20 };
    }
    if (Object.keys(cap).length) ef.cappedAbilityBonuses = cap;
  }

  // ASI choice preset (with optional restricted abilities whitelist)
  const asiObj = raw.asiChoices && typeof raw.asiChoices === 'object' ? raw.asiChoices : null;
  const asi = clean(asiObj ? (asiObj.preset || asiObj.type) : raw.asiChoices);
  if (asi) {
    if (!['2-1', '1-1-1', '2-1-or-1-1-1', '1'].includes(asi)) errors.push('Invalid ASI choice preset.');
    else {
      const rawAb = Array.isArray(asiObj?.abilities) ? asiObj.abilities : (Array.isArray(raw.asiAbilities) ? raw.asiAbilities : []);
      const restricted = [...new Set(rawAb.filter((a) => AB.includes(a)))];
      if (restricted.length > 0 && restricted.length < AB.length) ef.asiChoices = { preset: asi, abilities: restricted };
      else ef.asiChoices = asi;
    }
  }

  // Skill proficiencies, expertise, and skill choices
  const sp = [...new Set((raw.skillProficiencies || []).filter((k) => SKILL_KEYS.includes(k)))];
  if (sp.length) ef.skillProficiencies = sp;
  const se = [...new Set((raw.skillExpertise || []).filter((k) => SKILL_KEYS.includes(k)))];
  if (se.length) ef.skillExpertise = se;
  if (raw.skillChoices && typeof raw.skillChoices === 'object') {
    const cnt = intOrNull(raw.skillChoices.count);
    if (Number.isNaN(cnt)) errors.push('Skill choice count must be a whole number.');
    else if (cnt && (cnt < 1 || cnt > 6)) errors.push('Skill choice count must be between 1 and 6.');
    else if (cnt) {
      const from = [...new Set((raw.skillChoices.from || []).filter((k) => SKILL_KEYS.includes(k)))];
      ef.skillChoices = from.length ? { count: cnt, from } : { count: cnt };
    }
  }

  // Saving throw proficiencies & flat numeric bonuses
  const sv = [...new Set((raw.saveProficiencies || []).filter((a) => AB.includes(a)))];
  if (sv.length) ef.saveProficiencies = sv;
  for (const [k, label, min, max] of [
    ['saveBonus', 'Save bonus', -10, 10],
    ['acBonus', 'AC bonus', -10, 20],
    ['speedBonus', 'Speed bonus', -30, 120],
    ['hpPerLevel', 'HP per level', -10, 20],
    ['initiativeBonus', 'Initiative bonus', -10, 20],
    ['darkvision', 'Darkvision', 0, 300],
    ['attunementSlotsBonus', 'Attunement slots bonus', -3, 10],
  ]) {
    const n = intOrNull(raw[k]);
    if (Number.isNaN(n)) errors.push(label + ' must be a whole number.');
    else if (n !== null && (n < min || n > max)) errors.push(label + ' must be between ' + min + ' and ' + max + '.');
    else if (n) ef[k] = n;
  }

  // Unarmored / no-shield AC conditions & level gate
  if (raw.requiresUnarmored) ef.requiresUnarmored = true;
  if (raw.requiresNoShield) ef.requiresNoShield = true;
  const minLv = intOrNull(raw.minLevel);
  if (Number.isNaN(minLv)) errors.push('Unlock level must be a whole number.');
  else if (minLv !== null && (minLv < 1 || minLv > 20)) errors.push('Unlock level must be between 1 and 20.');
  else if (minLv && minLv > 1) ef.minLevel = minLv;

  // Weapon automation (items)
  if (category === 'items' && raw.weapon && typeof raw.weapon === 'object') {
    const dmg = clean(raw.weapon.damage);
    if (dmg) {
      const w = { damage: dmg };
      const dt = clean(raw.weapon.damageType).toLowerCase();
      if (dt) w.damageType = dt;
      const ab = clean(raw.weapon.ability) || 'auto';
      if (!['auto', 'finesse', 'str', 'dex', 'spell'].includes(ab)) errors.push('Invalid weapon attack ability.');
      else w.ability = ab;
      const mb = intOrNull(raw.weapon.magicBonus);
      if (Number.isNaN(mb)) errors.push('Weapon magic bonus must be a whole number.');
      else if (mb !== null && (mb < -5 || mb > 10)) errors.push('Weapon magic bonus must be between -5 and +10.');
      else if (mb) w.magicBonus = mb;
      const props = [...new Set((raw.weapon.properties || []).filter((p) => WEAPON_PROPERTIES.includes(p)))];
      if (props.length) w.properties = props;
      const vd = clean(raw.weapon.versatileDamage);
      if (vd) w.versatileDamage = vd;
      if (raw.weapon.proficient === false) w.proficient = false;
      else w.proficient = true;
      ef.weapon = w;
    }
  }

  // Armor / shield automation (items)
  if (category === 'items' && raw.armor && typeof raw.armor === 'object') {
    const cat = clean(raw.armor.category).toLowerCase();
    if (cat) {
      if (!ARMOR_CATEGORIES.includes(cat)) errors.push('Invalid armor category.');
      else {
        const ar = { category: cat };
        const base = intOrNull(raw.armor.baseAC);
        if (Number.isNaN(base)) errors.push('Armor base AC must be a whole number.');
        else if (base !== null && (base < 0 || base > 30)) errors.push('Armor base AC must be between 0 and 30.');
        else if (base !== null) ar.baseAC = base;
        else ar.baseAC = cat === 'shield' ? 2 : cat === 'heavy' ? 16 : cat === 'medium' ? 14 : 11;
        const md = intOrNull(raw.armor.maxDex);
        if (Number.isNaN(md)) errors.push('Armor max DEX bonus must be a whole number.');
        else if (md !== null && (md < 0 || md > 10)) errors.push('Armor max DEX bonus must be between 0 and 10.');
        else if (md !== null) ar.maxDex = md;
        const ab = intOrNull(raw.armor.acBonus);
        if (Number.isNaN(ab)) errors.push('Armor magic bonus must be a whole number.');
        else if (ab !== null && (ab < -5 || ab > 10)) errors.push('Armor magic bonus must be between -5 and +10.');
        else if (ab) ar.acBonus = ab;
        ef.armor = ar;
      }
    }
  }

  // Defenses
  for (const k of ['resistances', 'immunities', 'vulnerabilities']) {
    const list = [...new Set((raw[k] || []).map((v) => clean(v).toLowerCase()).filter(Boolean))];
    if (list.length) ef[k] = list;
  }
  const ci = Array.isArray(raw.conditionImmunities)
    ? raw.conditionImmunities
    : String(raw.conditionImmunities || '').split(',').map((s) => s.trim().toLowerCase());
  const ciClean = [...new Set(ci.map((s) => clean(s).toLowerCase()).filter(Boolean))];
  if (ciClean.length) ef.conditionImmunities = ciClean;

  // Choice-based resistance
  if (raw.resistanceChoice && typeof raw.resistanceChoice === 'object') {
    const cnt = intOrNull(raw.resistanceChoice.count);
    if (Number.isNaN(cnt)) errors.push('Resistance choice count must be a whole number.');
    else if (cnt && (cnt < 1 || cnt > 5)) errors.push('Resistance choice count must be between 1 and 5.');
    else if (cnt) {
      const from = [...new Set((raw.resistanceChoice.from || []).map((v) => clean(v).toLowerCase()).filter((v) => DAMAGE_TYPES.includes(v)))];
      ef.resistanceChoice = from.length ? { count: cnt, from } : { count: cnt };
    }
  }

  // Optional tiered level-gated effects
  if (Array.isArray(raw.tieredEffects) && raw.tieredEffects.length) {
    const tiers = [];
    for (const tier of raw.tieredEffects) {
      if (!tier || typeof tier !== 'object') continue;
      const tLv = intOrNull(tier.minLevel);
      if (Number.isNaN(tLv) || tLv === null || tLv < 1 || tLv > 20) { errors.push('Each tiered effect needs a minLevel from 1 to 20.'); continue; }
      const sub = buildEffects({ ...tier, minLevel: undefined, tieredEffects: undefined }, category);
      errors.push(...sub.errors);
      if (sub.effects) tiers.push({ minLevel: tLv, ...sub.effects });
    }
    if (tiers.length) ef.tieredEffects = tiers;
  }

  return { effects: Object.keys(ef).length ? ef : null, errors };
}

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
  const { effects, errors: effectErrors } = buildEffects(form.effects, category);
  errors.push(...effectErrors);
  if (enrich && !details.length && !effects) errors.push('Add at least one line of rules text or a mechanical effect.');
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

  if (effects) entry.effects = effects;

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
    effects: r.effects ? structuredClone(r.effects) : {},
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
