import {spellBudget,spellBudgetErrors,profaneSoul,profaneMagic} from './spell-rules.mjs';
import {portraitUrl,portraitData} from './portrait.mjs';
import {creationState,effectiveStats,featEligible,subclassMatches,spellEligible} from './creation.mjs';
import {COMBAT_TOGGLES,defaultUsedSlots,defaultUsedHitDice,defaultDeathSaves,sanitizeUsedSlots,sanitizeUsedHitDice,sanitizeUsedResources,sanitizeActiveToggles,sanitizeDeathSaves,rageDamage,computeHitDice,computeClassResources,detectFightingStyles,cantripTier,scaleCantrip} from './combat.mjs';
export const AB=['str','dex','con','int','wis','cha'];
export const SKILLS={acrobatics:'dex',animalHandling:'wis',arcana:'int',athletics:'str',deception:'cha',history:'int',insight:'wis',intimidation:'cha',investigation:'int',medicine:'wis',nature:'int',perception:'wis',performance:'cha',persuasion:'cha',religion:'int',sleightOfHand:'dex',stealth:'dex',survival:'wis'};
export const DAMAGE_TYPES=['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'];
export const WEAPON_PROPERTIES=['finesse','ranged','light','heavy','two-handed','versatile','thrown','reach'];
export const ARMOR_CATEGORIES=['light','medium','heavy','shield'];
export function itemDefaultEquipped(r){if(!r)return false;if(r.effects&&Object.keys(r.effects).length)return true;const t=String(r.itemType||r.equipmentCategory?.name||r.equipment_category?.name||r.type||'');return /^(weapon|armor|shield)$/i.test(t);}
export function isItemEquipped(item,r){if(!item)return false;if(typeof item.equipped==='boolean')return item.equipped;return itemDefaultEquipped(r);}
export function itemRequiresAttunement(r){if(!r)return false;if(r.attunement===true)return true;return /requires attunement/i.test(String(r.rarity||'')+' '+(r.details||[]).join(' '));}
export function isItemAttuned(item,r){if(!item||!itemRequiresAttunement(r))return false;return item.attuned===true;}
export function isItemEffectActive(item,r){return isItemEquipped(item,r)&&(!itemRequiresAttunement(r)||isItemAttuned(item,r));}
export function activeEffectBlocks(ef,currentLevel=1){if(!ef||typeof ef!=='object')return [];const out=[];if(currentLevel>=Number(ef.minLevel||1))out.push(ef);if(Array.isArray(ef.tieredEffects))for(const t of ef.tieredEffects)if(t&&typeof t==='object'&&currentLevel>=Number(t.minLevel||1))out.push(t);return out;}
function fmtDamage(dice,bonus,type){const d=String(dice||'').trim();if(!d)return '';const b=Number(bonus||0);const tail=type?' '+String(type).trim().toLowerCase():'';return b===0?d+tail:b>0?d+' + '+b+tail:d+' - '+Math.abs(b)+tail;}

export const mod=n=>Math.floor((Number(n)-10)/2);
export const level=c=>c.classes.reduce((a,x)=>a+Number(x.level),0);
export const proficiency=l=>2+Math.floor((l-1)/4);
const slotsTable=[[],[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2,1],[4,3,3,3,2,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1,1],[4,3,3,3,3,1,1,1,1],[4,3,3,3,3,2,1,1,1],[4,3,3,3,3,2,2,1,1]];
export const mergeCatalogue=records=>[...new Map(records.map(e=>[e.id,e])).values()];
export function sourceKey(e){let key=String(e.catalogSource||e.source||'Unknown').replace(/,\s*(pg\.|p\.|page)\s*.*$/i,'').normalize('NFKD').replace(/[’']/g,'').toLowerCase().trim();if(['players handbook','dungeon masters guide','basic rules'].includes(key)&&['2014','2024'].includes(e.edition))key+=' ('+e.edition+')';return key;}
export const isEnabled=(e,config={})=>!(config.disabledEditions||[]).includes(e.edition)&&!(config.disabledSources||[]).includes(sourceKey(e))&&!(config.disabledRecords||[]).includes(e.id);
export const selectable=(e,edition='2014')=>!!e&&!e.disabled&&e.edition===edition&&['2014','2024'].includes(edition)&&e.approval!=='denied'&&((e.approval!=='reference-only'&&!e.referenceOnly)||e.approval==='allowed');
export const classEntry=(x,data)=>data.find(d=>d.id===x.id&&d.category==='classes');
export function newCharacter(id=crypto.randomUUID(),edition='2014'){return {schema:1,id,name:'New adventurer',edition,classes:[{id:'srd:classes:fighter',level:1,subclass:''}],race:'',background:'',stats:Object.fromEntries(AB.map(x=>[x,10])),skills:{},saveOverrides:null,acOverride:null,hpBonus:0,currentHP:null,castingAbility:'',slotsOverride:null,spells:[],feats:[],items:[],attacks:[],features:[],gold:0,notes:'',portraitData:'',portraitUrl:'',guided:false,creationChoices:{},usedSlots:defaultUsedSlots(),usedHitDice:defaultUsedHitDice(),usedResources:{},activeToggles:{},deathSaves:defaultDeathSaves(),updatedAt:Date.now()};}
export function derived(c,data){
 const l=level(c),pb=proficiency(Math.max(1,l)),creation=creationState(c,data),byId=new Map(data.map(e=>[e.id,e]));
 const cls=c.classes.map(x=>classEntry(x,data));
 const race=byId.get(c.race),bg=byId.get(c.background);
 const subclassUnlock=(e)=>e?.builder?.subclassLevel??(c.edition==='2024'?3:({Cleric:1,Druid:2,Sorcerer:1,Warlock:1,Wizard:2}[e?.name]||3));
 const activeSubclassEntries=c.classes.map((x,i)=>{const sub=byId.get(x.subclass);return sub&&subclassMatches(sub,cls[i])&&Number(x.level)>=subclassUnlock(cls[i])?{record:sub,level:Number(x.level)}:null;}).filter(Boolean);
 const guidedFeatRecords=c.guided?[...creation.originFeats.map(f=>data.find(r=>r.category==='feats'&&r.edition===c.edition&&r.name===f.name&&!r.disabled&&r.approval!=='denied')),...creation.selectedFeats.map(id=>byId.get(id))].filter(Boolean):[];
 const guidedFeatIds=new Set(guidedFeatRecords.map(r=>r.id));
 const extraFeatRecords=c.feats.filter(id=>!guidedFeatIds.has(id)).map(id=>byId.get(id)).filter(Boolean);
 const activeFeats=[...guidedFeatRecords,...extraFeatRecords];
 const charSourceEntries=[
  ...(race?[{record:race,level:l}]:[]),
  ...(bg?[{record:bg,level:l}]:[]),
  ...cls.map((record,i)=>record?{record,level:Number(c.classes[i].level)}:null).filter(Boolean),
  ...activeSubclassEntries,
  ...activeFeats.map(record=>({record,level:l})),
 ];
 const activeItems=c.items.map(item=>({item,record:byId.get(item.id),level:l})).filter(x=>x.record&&isItemEffectActive(x.item,x.record));
 const attunedCount=c.items.filter(item=>isItemAttuned(item,byId.get(item.id))).length;
 const allEffectEntries=[...charSourceEntries,...activeItems];
 const allEffectBlocks=allEffectEntries.flatMap(x=>activeEffectBlocks(x.record.effects,x.level).map(ef=>({ef,record:x.record,item:x.item||null})));
 const baseStats=effectiveStats(c,creation);
 const itemBonuses=Object.fromEntries(AB.map(a=>[a,0]));
 const abilityFloors=Object.fromEntries(AB.map(a=>[a,0]));
 for(const {record,level:srcLv} of activeItems)for(const ef of activeEffectBlocks(record.effects,srcLv))for(const [a,n] of Object.entries(ef.abilityBonuses||{}))if(a in itemBonuses&&Number.isFinite(Number(n)))itemBonuses[a]+=Number(n);
 if(c.guided)for(const r of extraFeatRecords)for(const ef of activeEffectBlocks(r.effects,l))for(const [a,n] of Object.entries(ef.abilityBonuses||{}))if(a in itemBonuses&&Number.isFinite(Number(n)))itemBonuses[a]+=Number(n);
 const rawStats=Object.fromEntries(AB.map(a=>[a,baseStats[a]+itemBonuses[a]]));
 for(const {ef} of allEffectBlocks){
  for(const [a,cfg] of Object.entries(ef.cappedAbilityBonuses||{})){
   if(!(a in rawStats)||!cfg||typeof cfg!=='object')continue;
   const bonus=Number(cfg.bonus||0),max=Number(cfg.max??20);
   if(!Number.isFinite(bonus)||!Number.isFinite(max)||!bonus)continue;
   if(bonus>0&&rawStats[a]<max)rawStats[a]=Math.min(max,rawStats[a]+bonus);
   else if(bonus<0)rawStats[a]=Math.max(1,rawStats[a]+bonus);
  }
 }
 for(const {ef} of allEffectBlocks)for(const [a,n] of Object.entries(ef.abilityFloors||{}))if(a in abilityFloors&&Number.isFinite(Number(n))&&Number(n)>abilityFloors[a])abilityFloors[a]=Number(n);
 const stats=Object.fromEntries(AB.map(a=>[a,abilityFloors[a]>rawStats[a]?abilityFloors[a]:rawStats[a]]));
 const mods=Object.fromEntries(AB.map(a=>[a,mod(stats[a])]));
 const skillProficiencies=Object.fromEntries(Object.keys(SKILLS).map(k=>[k,Math.max(c.skills[k]||0,c.guided?creation.skills[k]||0:0)]));
 const extraEffectEntries=c.guided?[...extraFeatRecords.map(record=>({record,level:l})),...activeItems]:allEffectEntries;
 const extraEffectBlocks=extraEffectEntries.flatMap(x=>activeEffectBlocks(x.record.effects,x.level));
 for(const ef of extraEffectBlocks){
  for(const k of ef.skillProficiencies||[])if(k in skillProficiencies)skillProficiencies[k]=Math.max(skillProficiencies[k],1);
  for(const k of ef.skillExpertise||[])if(k in skillProficiencies)skillProficiencies[k]=2;
 }
 let hp=Number(c.hpBonus||0);c.classes.forEach((x,i)=>{let die=Number(cls[i]?.hitDie||0),n=Number(x.level);if(die&&n>0){const fixed=die/2+1;hp+=(i===0?Math.max(1,die+mods.con)+(n-1)*Math.max(1,fixed+mods.con):n*Math.max(1,fixed+mods.con));}});
 let full=0,half=0,artificer=0,third=0,pact=[0,0],pactPools=[],spellClasses=0,halfContribution=0,thirdContribution=0,ordinary=[];
 c.classes.forEach((x,i)=>{let name=cls[i]?.name?.toLowerCase(), n=Number(x.level),sub=data.find(d=>d.id===x.subclass)?.name?.toLowerCase()||'';
 if(['bard','cleric','druid','sorcerer','wizard'].includes(name)){full+=n;spellClasses++;ordinary.push(i);}
 if(['paladin','ranger'].includes(name)&&(c.edition==='2024'||n>=2)){half+=n;halfContribution+=c.edition==='2024'?Math.ceil(n/2):Math.floor(n/2);spellClasses++;ordinary.push(i);}
 if(name==='artificer'){artificer+=n;spellClasses++;ordinary.push(i);}
 if((name==='fighter'&&sub.includes('eldritch knight')||name==='rogue'&&sub.includes('arcane trickster'))&&n>=3){third+=n;thirdContribution+=Math.floor(n/3);spellClasses++;ordinary.push(i);}
 if(name==='warlock'){pactPools.push({source:'Warlock',count:n===1?1:n<11?2:n<17?3:4,slotLevel:Math.min(5,Math.ceil(n/2))});}
 if(profaneSoul(cls[i],data.find(d=>d.id===x.subclass))&&n>=3){const p=profaneMagic(n);if(p)pactPools.push({source:'Profane Soul',count:p.count,slotLevel:p.slotLevel});}
 });
 if(pactPools.length===1)pact=[pactPools[0].count,pactPools[0].slotLevel];
 let caster=full+halfContribution+Math.ceil(artificer/2)+thirdContribution;
 let slots=slotsTable[Math.min(20,Math.max(0,caster))]||[];
 // Single-class paladin/ranger use their own ceil-half progression from level 2.
 if(spellClasses===1&&half>0&&full===0&&third===0) slots=slotsTable[Math.ceil(half/2)]||[];
 if(spellClasses===1&&third>0&&full===0&&half===0)slots=slotsTable[Math.ceil(third/3)]||[];
 if(spellClasses===1){const i=ordinary[0],sc=cls[i]?.builder?.levels?.find(x=>x.level===Number(c.classes[i].level))?.spellcasting;if(sc)slots=Array.from({length:9},(_,j)=>sc['spell_slots_level_'+(j+1)]||0);}
 slots=Array.from({length:9},(_,i)=>Number(c.slotsOverride?.[i]??slots[i]??0));
 const featNames=new Set(c.guided?[...creation.featApplications,...creation.originFeats.map(x=>x.name),...creation.selectedFeats.map(id=>byId.get(id)?.name),...extraFeatRecords.map(r=>r.name)]:c.feats.map(id=>byId.get(id)?.name));
 if(featNames.has('Tough'))hp+=2*l;
 if(featNames.has('Boon of Fortitude'))hp+=40;
 if(c.guided&&creation.features.some(f=>f.name==='Dwarven Toughness'))hp+=l;
 const wornArmors=[],wornShields=[];
 for(const {record,level:srcLv} of activeItems){
  for(const ef of activeEffectBlocks(record.effects,srcLv)){
   const ar=ef.armor;if(!ar||!ARMOR_CATEGORIES.includes(ar.category))continue;
   if(ar.category==='shield'){wornShields.push(Number(ar.baseAC??2)+Number(ar.acBonus||0));}
   else{
    const base=Number(ar.baseAC||10);
    const maxDex=(ar.maxDex!==undefined&&ar.maxDex!==null&&ar.maxDex!=='')?Number(ar.maxDex):(ar.category==='heavy'?0:ar.category==='medium'?2:null);
    const dexPart=maxDex===null?mods.dex:Math.min(mods.dex,maxDex);
    wornArmors.push(base+dexPart+Number(ar.acBonus||0));
   }
  }
 }
 const wearingArmor=wornArmors.length>0,wearingShield=wornShields.length>0;
 let hpPerLevel=0,speedBonus=0,initiativeBonus=0,saveBonus=0,totalAcBonus=0,attunementSlotsBonus=0,darkvision=Number(race?.builder?.darkvision||0);
 const resistancesSet=new Set(),immunitiesSet=new Set(),vulnerabilitiesSet=new Set(),conditionImmunitiesSet=new Set();
 for(const {ef,item} of allEffectBlocks){
  hpPerLevel+=Number(ef.hpPerLevel||0);
  speedBonus+=Number(ef.speedBonus||0);
  initiativeBonus+=Number(ef.initiativeBonus||0);
  saveBonus+=Number(ef.saveBonus||0);
  attunementSlotsBonus+=Number(ef.attunementSlotsBonus||0);
  if(!(ef.requiresUnarmored&&wearingArmor)&&!(ef.requiresNoShield&&wearingShield))totalAcBonus+=Number(ef.acBonus||0);
  if(Number(ef.darkvision||0)>darkvision)darkvision=Number(ef.darkvision);
  for(const x of ef.resistances||[])if(x)resistancesSet.add(String(x).trim().toLowerCase());
  for(const x of ef.immunities||[])if(x)immunitiesSet.add(String(x).trim().toLowerCase());
  for(const x of ef.vulnerabilities||[])if(x)vulnerabilitiesSet.add(String(x).trim().toLowerCase());
  for(const x of ef.conditionImmunities||[])if(x)conditionImmunitiesSet.add(String(x).trim().toLowerCase());
  if(item&&ef.resistanceChoice&&item.resistance){
   const chosen=String(item.resistance).trim().toLowerCase();
   const allowed=Array.isArray(ef.resistanceChoice.from)&&ef.resistanceChoice.from.length?ef.resistanceChoice.from.map(v=>String(v).toLowerCase()):DAMAGE_TYPES;
   if(allowed.includes(chosen))resistancesSet.add(chosen);
  }
 }
 if(c.guided)for(const x of creation.resistances||[])if(x)resistancesSet.add(String(x).trim().toLowerCase());
 const artClass=c.classes.find((x,i)=>String(cls[i]?.name||'').toLowerCase()==='artificer');
 const artLv=artClass?Number(artClass.level):0;
 let attunedMax=(artLv>=18?6:artLv>=14?5:artLv>=10?4:3)+attunementSlotsBonus;
 const hasMysticConflux=[...featNames].some(n=>/mystic conflux/i.test(n))||(c.guided&&creation.features.some(f=>/mystic conflux/i.test(f.name)))||c.features.some(f=>/mystic conflux/i.test(f));
 const mysticHasExplicitBonus=allEffectBlocks.some(({ef,record})=>/mystic conflux/i.test(record?.name||'')&&Number(ef.attunementSlotsBonus||0)!==0);
 if(hasMysticConflux&&!mysticHasExplicitBonus)attunedMax+=1;
 hp+=hpPerLevel*l;
 const toggles=sanitizeActiveToggles(c.activeToggles);
 const activeToggleList=COMBAT_TOGGLES.filter(t=>toggles[t.id]);
 const combatNotes=[];
 const fightingStyles=detectFightingStyles(c,creation,activeFeats);
 const hasStyle=s=>fightingStyles.includes(s);
 if(toggles.rage){resistancesSet.add('bludgeoning');resistancesSet.add('piercing');resistancesSet.add('slashing');}
 if(toggles.haste)combatNotes.push('Haste: Advantage on DEX saving throws');
 if(toggles.bless)combatNotes.push('Bless: +1d4 to attack rolls and saving throws');
 let speed=(race?.builder?.speed??race?.speed??30)+(featNames.has('Mobile')?10:0)+(c.guided&&creation.features.some(f=>f.name==='Stalker’s Prowess'||f.name==="Stalker's Prowess")?10:0)+speedBonus;
 if(featNames.has('Speedy'))speed+=10;if(featNames.has('Boon of Speed'))speed+=30;
 if(c.guided&&creation.features.some(f=>f.name==='Fleet of Foot'||f.name==='Swift'&&f.source.includes('Grove cervan')))speed=Math.max(speed,35);
 if(toggles.bladesong)speed+=10;
 if(toggles.haste)speed*=2;
 let unarmoredAC=10+mods.dex;
 if(c.guided){
  if(creation.features.some(f=>f.name==='Unarmored Defense'&&f.source==='Barbarian'))unarmoredAC=Math.max(unarmoredAC,10+mods.dex+mods.con);
  if(!wearingShield&&creation.features.some(f=>f.name==='Unarmored Defense'&&f.source==='Monk'))unarmoredAC=Math.max(unarmoredAC,10+mods.dex+mods.wis);
  if(creation.features.some(f=>f.name==='Natural Armor')&&race?.name?.includes('Tortle'))unarmoredAC=17;
  if(creation.features.some(f=>f.name==='Genie’s Splendor'))unarmoredAC=Math.max(unarmoredAC,10+mods.dex+mods.cha);
  if(creation.features.some(f=>['Armored Casing','Chameleon Carapace'].includes(f.name))||race?.name?.startsWith('Lizardfolk'))unarmoredAC=Math.max(unarmoredAC,13+mods.dex);
  if(race?.name==='Loxodon')unarmoredAC=Math.max(unarmoredAC,12+mods.con);
  if(race?.name==='Hedge')unarmoredAC=14+mods.dex;
  if(creation.features.some(f=>f.name==='Integrated Protection'))unarmoredAC++;
 }
 if(toggles.mageArmor&&!wearingArmor)unarmoredAC=Math.max(unarmoredAC,13+mods.dex);
 let combatAcBonus=0;
 if(hasStyle('defense')&&wearingArmor)combatAcBonus+=1;
 if(toggles.shieldSpell)combatAcBonus+=5;
 if(toggles.bladesong)combatAcBonus+=Math.max(1,mods.int);
 if(toggles.haste)combatAcBonus+=2;
 const computedAC=(wearingArmor?Math.max(...wornArmors):unarmoredAC)+(wearingShield?Math.max(...wornShields):0)+totalAcBonus+combatAcBonus;
 let initiative=mods.dex+(featNames.has('Alert')?(c.edition==='2024'?pb:5):0)+initiativeBonus;
 if(c.guided&&creation.features.some(f=>f.name==='Dread Ambusher'))initiative+=mods.wis;
 if(c.guided&&creation.features.some(f=>f.name==='Rakish Audacity'))initiative+=mods.cha;
 if(c.guided&&creation.features.some(f=>['Temporal Awareness','Tactical Wit'].includes(f.name)))initiative+=mods.int;
 const extraSaveProfs=[];
 for(const ef of extraEffectBlocks)for(const a of ef.saveProficiencies||[])if(AB.includes(a))extraSaveProfs.push(a);
 let saves=c.saveOverrides??[...new Set([...(cls[0]?.saves??[]),...(c.guided?creation.saveGrants:[]),...extraSaveProfs])];
 const key=s=>String(s).toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]/g,'');
 const grantedSpells=[],unresolvedGrantedSpells=[];
 if(c.guided)for(const name of creation.grantedSpellNames){const r=data.find(e=>e.category==='spells'&&selectable(e,c.edition)&&key(e.name)===key(name));if(r)grantedSpells.push({id:r.id,name:r.name,level:r.level,prepared:true,granted:true});else unresolvedGrantedSpells.push(name);}
 const budget=spellBudget(c,data,creation);
 const spellbook=[...c.spells.filter(s=>!grantedSpells.some(x=>key(s.name)===key(x.name))).map(s=>({...s,prepared:s.prepared||!!budget?.fixed||s.level===0})),...grantedSpells];
 let casting=c.castingAbility||cls.find(x=>x?.casting)?.casting||(pactPools.some(p=>p.source==='Profane Soul')?'int':'');
 const weaponAttacks=[];
 for(const {record,level:srcLv} of activeItems){
  for(const ef of activeEffectBlocks(record.effects,srcLv)){
  const w=ef.weapon;if(!w||!String(w.damage||'').trim())continue;
  const props=Array.isArray(w.properties)?w.properties:[];
  let ability='str';
  if(w.ability==='str'||w.ability==='dex')ability=w.ability;
  else if(w.ability==='spell')ability=casting||'str';
  else if(w.ability==='finesse'||props.includes('finesse'))ability=mods.dex>=mods.str?'dex':'str';
  else if(props.includes('ranged'))ability='dex';
  const abMod=mods[ability]??0,magic=Number(w.magicBonus||0),proficient=w.proficient!==false;
  const isRanged=props.includes('ranged'),isTwoHanded=props.includes('two-handed'),isThrown=props.includes('thrown');
  const bonuses=[];
  let hitExtra=0,dmgExtra=0,versatileDmgExtra=0;
  if(hasStyle('archery')&&isRanged){hitExtra+=2;bonuses.push('Archery +2 hit');}
  if(hasStyle('dueling')&&!isTwoHanded&&!isRanged){dmgExtra+=2;bonuses.push('Dueling +2 1H dmg');}
  if(hasStyle('thrown')&&isThrown){dmgExtra+=2;versatileDmgExtra+=2;bonuses.push('Thrown +2 dmg');}
  if(toggles.rage&&ability==='str'&&!isRanged){const barbIdx=c.classes.findIndex((_,i)=>String(cls[i]?.name||'').toLowerCase()==='barbarian');const rDmg=rageDamage(barbIdx>=0?c.classes[barbIdx].level:1);dmgExtra+=rDmg;versatileDmgExtra+=rDmg;bonuses.push('Rage +'+rDmg+' dmg');}
  const toHit=abMod+(proficient?pb:0)+magic+hitExtra,dmgBonus=abMod+magic+dmgExtra,versatileBonus=abMod+magic+versatileDmgExtra;
  weaponAttacks.push({
   id:record.id,name:record.name,ability,proficient,magicBonus:magic,toHit,
   damage:fmtDamage(w.damage,dmgBonus,w.damageType),
   damageType:String(w.damageType||'').toLowerCase(),
   versatile:String(w.versatileDamage||'').trim()?fmtDamage(w.versatileDamage,versatileBonus,w.damageType):'',
   properties:props,bonuses,
  });
  }
 }
 const hitDice=computeHitDice(c,cls);
 const classResources=computeClassResources(c,cls,mods);
 const usedSlots=sanitizeUsedSlots(c.usedSlots);
 const cTier=cantripTier(l);
 const scaledCantrips=[];
 for(const s of spellbook){if(s.level===0){const sc=scaleCantrip(byId.get(s.id),l);if(sc)scaledCantrips.push({id:s.id,name:s.name,...sc});}}
 return {level:l,pb,mods,stats,creation,skillProficiencies,hp:Math.max(1,hp),ac:c.acOverride??computedAC,computedAC,speed,initiative,slots,pact,pactPools,grantedSpells,unresolvedGrantedSpells,spellbook,spellBudget:budget,casting,spellDC:casting?8+pb+mods[casting]:0,spellAttack:casting?pb+mods[casting]:0,
  skillMods:Object.fromEntries(Object.entries(SKILLS).map(([k,a])=>[k,mods[a]+pb*skillProficiencies[k]])),
  saves:Object.fromEntries(AB.map(a=>[a,mods[a]+(saves.includes(a)?pb:0)+saveBonus])),
  saveProficiencies:saves,saveBonus,weaponAttacks,darkvision,abilityFloors,itemBonuses,
  resistances:[...resistancesSet],immunities:[...immunitiesSet],vulnerabilities:[...vulnerabilitiesSet],conditionImmunities:[...conditionImmunitiesSet],
  hitDice,classResources,usedSlots,activeToggles:toggles,activeToggleList,combatNotes,fightingStyles,wearingArmor,wearingShield,attunedCount,attunedMax,cantripTier:cTier,scaledCantrips};
}
export function validate(c,data){
 const errors=[],warnings=[];const l=level(c),creation=creationState(c,data),stats=effectiveStats(c,creation);
 if(!['2014','2024'].includes(c.edition))errors.push('Unsupported rules profile.');if(c.edition==='2024')warnings.push('2024 preview: verify revised class features, origin feats, spell rules, equipment mastery and other edition-specific mechanics manually.');
 if(!c.name.trim())errors.push('Enter a character name.');
 if(!Number.isInteger(l)||l<1||l>20)errors.push('Total level must be 1–20.');
 if(new Set(c.classes.map(x=>x.id)).size!==c.classes.length)errors.push('Do not repeat a class; increase its level instead.');
 if(AB.some(a=>!Number.isInteger(c.stats[a])||c.stats[a]<1||c.stats[a]>30))errors.push('Ability scores must be integers from 1 to 30.');
 for(const x of c.classes){const e=classEntry(x,data);
 if(!Number.isInteger(x.level)||x.level<1||x.level>20)errors.push('Every class needs a level from 1–20.');
 if(!e){errors.push('Unknown class; import its local data pack.');continue;}
 if(!Number.isInteger(e.hitDie)||![6,8,10,12].includes(e.hitDie))errors.push(e.name+' needs a valid hit die.');
 if(c.classes.length>1&&((e.prereqs||[]).some(([a,n])=>stats[a]<n)||((e.anyPrereqs||[]).length&&!(e.anyPrereqs||[]).some(([a,n])=>stats[a]>=n))))errors.push('Multiclass prerequisites not met: '+e.name);
 if(x.subclass){let sub=data.find(d=>d.id===x.subclass&&d.category==='subclasses');if(!subclassMatches(sub,e))errors.push('Subclass does not match '+e.name);}
 }
 const subclassLevels={Artificer:3,'Blood Hunter':3,Barbarian:3,Bard:3,Cleric:1,Druid:2,Fighter:3,Monk:3,Paladin:3,Ranger:3,Rogue:3,Sorcerer:1,Warlock:1,Wizard:2};
 for(const x of c.classes){const e=classEntry(x,data),minimum=e?.builder?.subclassLevel??(c.edition==='2024'?3:subclassLevels[e?.name]);if(minimum&&x.subclass&&x.level<minimum)errors.push(e.name+' subclass unlocks at level '+minimum+'.');if(minimum&&!x.subclass&&x.level>=minimum)warnings.push('Choose or verify subclass for '+e.name+'.');}
 for(const spell of c.spells){let e=data.find(d=>d.id===spell.id);if(e&&!spellEligible(e,c,data))warnings.push('Verify spell access (including subclass or feat): '+spell.name);}
 if(c.guided){
 if(!c.race)errors.push('Choose a race or species.');if(!c.background)errors.push('Choose a background.');if(creation.warnings.length)warnings.push(...creation.warnings);
 for(const g of creation.groups)if(g.selected.length!==g.choose&&!g.manualReview)errors.push(g.source+': choose '+g.choose+' — '+g.label+'.');
 for(const name of creation.missing)warnings.push('Manual rules review required: '+name);
 if(AB.some(a=>stats[a]>30))errors.push('Effective ability score cannot exceed 30.');
 for(const id of c.feats){const f=data.find(r=>r.id===id);if(f&&!featEligible(f,c,data,creation))errors.push('Feat prerequisites not met: '+f.name);}
 }
 if(c.attacks.some(a=>!a.name.trim()||!Number.isInteger(a.bonus)||!a.damage.trim()))errors.push('Every attack needs a name, integer attack bonus and damage expression.');
 const selected=[...c.classes.flatMap(x=>[x.id,x.subclass]),c.race,c.background,...c.feats,...c.items.map(x=>x.id),...c.spells.map(x=>x.id)].filter(Boolean);
 for(const id of new Set(selected)){let e=data.find(d=>d.id===id);
 if(!e)warnings.push('Unresolved option: '+id);
 else if(!selectable(e,c.edition))errors.push('Not permitted by content settings or selected edition: '+e.name);
 }
 const d=derived(c,data);errors.push(...spellBudgetErrors(d.spellBudget));if(c.guided&&!c.manualSpellAccess&&c.classes.length>1&&c.spells.length)warnings.push('Verify multiclass spells known/prepared separately for each class.');if(d.spellBudget?.arcanum)for(let l=6;l<=9;l++)if(c.spells.filter(s=>s.level===l).length>1)errors.push('Only one Mystic Arcanum at spell level '+l+'.');for(const name of d.unresolvedGrantedSpells)warnings.push('Granted spell needs catalogue record or approval: '+name);if(d.pactPools.length>1)warnings.push('Warlock / Profane Soul multiclass: verify combined pact progression manually; individual class progressions shown separately.');
 if(d.pactPools.length)warnings.push('Pact slots are separate; Avrae import needs manual pact counters or slot overrides.');
 if(c.classes.length>1&&new Set(c.classes.map(x=>classEntry(x,data)?.casting).filter(Boolean)).size>1)warnings.push('Avrae Google Sheets exports one default casting ability; verify individual spell overrides.');
 if(d.attunedCount>d.attunedMax)errors.push('Too many attuned items ('+d.attunedCount+' / '+d.attunedMax+').');
 if(c.attacks.length>27)errors.push('Avrae export supports at most 27 attacks.');
 return {errors,warnings:[...new Set(warnings)]};
}
export function normalizeCharacter(raw){if(!raw||raw.schema!==1||!['2014','2024'].includes(raw.edition)||typeof raw.name!=='string'||!Array.isArray(raw.classes)||!raw.classes.length||raw.classes.length>20)throw Error('Unsupported Nexus character file.');
 let c={...newCharacter(undefined,raw.edition),...raw,guided:raw.guided===true,creationChoices:raw.creationChoices&&typeof raw.creationChoices==='object'&&!Array.isArray(raw.creationChoices)?raw.creationChoices:{},id:crypto.randomUUID(),updatedAt:Date.now()};
 c.portraitUrl=portraitUrl(raw.portraitUrl||'');c.portraitData=portraitData(raw.portraitData||'');
 c.usedSlots=sanitizeUsedSlots(raw.usedSlots);c.usedHitDice=sanitizeUsedHitDice(raw.usedHitDice);c.usedResources=sanitizeUsedResources(raw.usedResources);c.activeToggles=sanitizeActiveToggles(raw.activeToggles);c.deathSaves=sanitizeDeathSaves(raw.deathSaves);
 if(!c.stats||AB.some(a=>!Number.isInteger(c.stats[a])||c.stats[a]<1||c.stats[a]>30))throw Error('Invalid ability scores.');
 for(const x of c.classes)if(typeof x.id!=='string'||!Number.isInteger(x.level)||x.level<1||x.level>20)throw Error('Invalid class data.');
 if(level(c)>20)throw Error('Total level exceeds 20.');
 for(const k of ['spells','items','attacks','feats','features'])if(!Array.isArray(c[k]))throw Error('Invalid '+k);
 if(!c.skills||Object.values(c.skills).some(v=>![0,1,2].includes(v)))throw Error('Invalid skills.');
 if(c.spells.some(x=>!x||typeof x.id!=='string'||typeof x.name!=='string'||!Number.isInteger(x.level)||x.level<0||x.level>9)||c.items.some(x=>!x||typeof x.id!=='string'||typeof x.name!=='string'||!Number.isInteger(x.qty)||x.qty<1)||c.attacks.some(x=>!x||typeof x.name!=='string'||typeof x.damage!=='string'||!Number.isInteger(x.bonus))||c.feats.some(x=>typeof x!=='string')||c.features.some(x=>typeof x!=='string'))throw Error('Invalid character selections.');
 c.items=c.items.map(x=>({...x,...(x.attuned!==undefined?{attuned:Boolean(x.attuned)}:{}),...(x.resistance!==undefined?{resistance:String(x.resistance).trim().toLowerCase()}:{})}));
 return c;
}
export function normalizePack(raw){if(raw?.schema!==1||!Array.isArray(raw.entries)||raw.entries.length>20000)throw Error('Expected Nexus pack schema 1.');
 const ids=new Set();return raw.entries.map(e=>{if(!e||typeof e.id!=='string'||!e.id||ids.has(e.id)||!['classes','subclasses','races','backgrounds','feats','spells','items'].includes(e.category)||typeof e.name!=='string'||!e.name.trim()||!(['2014','2024'].includes(e.edition)||(e.enrich===true&&e.edition==='unknown')))throw Error('Invalid or duplicate pack record.');
 ids.add(e.id);if(!e.source||!e.rights)throw Error('Every pack entry needs source and rights metadata.');
 if(e.details&&!Array.isArray(e.details))throw Error('Details must be an array.');
 if(e.category==='classes'&&(![6,8,10,12].includes(e.hitDie)||!Array.isArray(e.saves)||e.saves.some(a=>!AB.includes(a))))throw Error('Class requires hit die and saves.');
 if(e.category==='spells'&&(!Number.isInteger(e.level)||e.level<0||e.level>9))throw Error('Spell level must be 0–9.');
 if(e.effects!==undefined){
  if(!e.effects||typeof e.effects!=='object'||Array.isArray(e.effects))throw Error('Effects must be an object.');
  if(e.effects.attunementSlotsBonus!==undefined&&(!Number.isInteger(e.effects.attunementSlotsBonus)||e.effects.attunementSlotsBonus<-3||e.effects.attunementSlotsBonus>10))throw Error('attunementSlotsBonus must be an integer from -3 to 10.');
  if(e.effects.minLevel!==undefined&&(!Number.isInteger(e.effects.minLevel)||e.effects.minLevel<1||e.effects.minLevel>20))throw Error('minLevel must be an integer from 1 to 20.');
 }
 return {...e,approval:'unverified',local:true};});
}

