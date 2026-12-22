// Legacy Artificer membership is missing from many shared SRD spell records.
// This is a membership supplement, not an approval override.
const normalize=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const artificer2014=new Set(("Acid Splash|Booming Blade|Create Bonfire|Dancing Lights|Fire Bolt|Frostbite|Green-Flame Blade|Guidance|Light|Lightning Lure|Mage Hand|Magic Stone|Mending|Message|Poison Spray|Prestidigitation|Ray of Frost|Resistance|Shocking Grasp|Spare the Dying|Sword Burst|Thorn Whip|Thunderclap|Absorb Elements|Alarm|Catapult|Cure Wounds|Detect Magic|Disguise Self|Expeditious Retreat|Faerie Fire|False Life|Feather Fall|Grease|Identify|Jump|Longstrider|Purify Food and Drink|Sanctuary|Snare|Tasha's Caustic Brew|Aid|Alter Self|Arcane Lock|Blur|Continual Flame|Darkvision|Enhance Ability|Enlarge/Reduce|Heat Metal|Invisibility|Lesser Restoration|Levitate|Magic Mouth|Magic Weapon|Protection from Poison|Pyrotechnics|Rope Trick|See Invisibility|Skywrite|Spider Climb|Web|Vortex Warp|Blink|Create Food and Water|Dispel Magic|Elemental Weapon|Flame Arrows|Fly|Glyph of Warding|Haste|Intellect Fortress|Protection from Energy|Revivify|Tiny Servant|Water Breathing|Water Walk|Arcane Eye|Elemental Bane|Fabricate|Freedom of Movement|Leomund's Secret Chest|Mordenkainen's Faithful Hound|Mordenkainen's Private Sanctum|Otiluke's Resilient Sphere|Stone Shape|Stoneskin|Summon Construct|Animate Objects|Bigby's Hand|Creation|Greater Restoration|Skill Empowerment|Transmute Rock|Wall of Stone").split('|').map(normalize));
export function classSpellMember(r,name,edition){return (r.classes||[]).includes(name)||(edition==='2014'&&name==='Artificer'&&artificer2014.has(normalize(r.name)));}
export const thirdCaster=(cls,sub)=>cls?.name==='Fighter'&&/eldritch knight/i.test(sub?.name||'')||cls?.name==='Rogue'&&/arcane trickster/i.test(sub?.name||'');
export const profaneSoul=(cls,sub)=>cls?.name==='Blood Hunter'&&/profane soul/i.test(sub?.name||'')&&sub?.edition===cls?.edition;
export function profaneMagic(n){return n<3||n>20?null:{cantrips:n>=10?3:2,known:[2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,11][n-3],count:n>=6?2:1,slotLevel:n>=19?4:n>=13?3:n>=7?2:1};}
const thirdKnown=[0,0,0,3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13];
export function spellBudget(c,data,state){
 if(!c.guided||c.manualSpellAccess||c.classes.length!==1)return null;
 const cl=c.classes[0],cls=data.find(r=>r.id===cl.id),sub=data.find(r=>r.id===cl.subclass),n=Number(cl.level),sc=cls?.builder?.levels?.find(r=>r.level===n)?.spellcasting;
 if(!cls||!n)return null;
 let cantrips,limit,mode,arcanum=0;
 if(profaneSoul(cls,sub)&&n>=3){const p=profaneMagic(n);cantrips=p.cantrips;limit=p.known;mode='known';}
 else if(thirdCaster(cls,sub)&&n>=3){cantrips=n>=10?3:2;if(cls.name==='Rogue')cantrips++;limit=thirdKnown[n];mode=c.edition==='2014'?'known':'prepared';}
 else if(sc){cantrips=sc.cantrips_known||0;limit=sc.spells_known??sc.prepared_spells;mode=sc.spells_known!=null?'known':'prepared';
  if(c.edition==='2014'&&['Artificer','Cleric','Druid','Paladin','Wizard'].includes(cls.name)){const half=['Artificer','Paladin'].includes(cls.name),score=Number(c.stats[cls.casting]||10)+(state.bonuses[cls.casting]||0);limit=Math.max(1,(half?Math.floor(n/2):n)+Math.floor((score-10)/2));mode='prepared';}
  if(cls.name==='Warlock')arcanum=Math.max(0,Math.min(4,Math.floor((n-9)/2)));
 }else return null;
 if(limit==null||!Number.isFinite(limit))return null;
 if(sc&&!profaneSoul(cls,sub)&&!Array.from({length:9},(_,i)=>sc['spell_slots_level_'+(i+1)]||0).some(Boolean))limit=0;
 const fixed=mode==='known'||c.edition==='2024'&&(['Bard','Ranger','Sorcerer','Warlock'].includes(cls.name)||thirdCaster(cls,sub));
 // Spells granted by features do not consume the ordinary spell allowance.
 const grants=new Set((state.grantedSpellNames||[]).map(normalize));
 const spells=c.spells.filter(s=>!grants.has(normalize(s.name))),counts={cantrips:spells.filter(s=>s.level===0).length,leveled:spells.filter(s=>s.level>0&&(!arcanum||s.level<6)&&(fixed||s.prepared)).length,arcanum:arcanum?spells.filter(s=>s.level>=6).length:0};
 if(cls.name==='Rogue'&&thirdCaster(cls,sub)&&grants.has(normalize('Mage Hand')))cantrips--;
 return {className:cls.name,cantrips,limit,mode,fixed,arcanum,counts,grants};
}
export function addSpellSelection(c,r,budget){
 if(c.spells.some(s=>s.id===r.id))return '';
 if(budget&&!budget.grants.has(normalize(r.name))){
  if(r.level===0&&budget.counts.cantrips>=budget.cantrips)return 'Cantrip limit reached. Remove one or enable manual spell access.';
  if(budget.arcanum&&r.level>=6){if(c.spells.some(s=>s.level===r.level))return 'Only one Mystic Arcanum per spell level.';}
  else if(r.level>0&&budget.fixed&&budget.counts.leveled>=budget.limit)return 'Spell selection limit reached. Remove one or enable manual spell access.';
 }
 const prepared=!(budget&&r.level>0&&!(budget.arcanum&&r.level>=6)&&budget.mode==='prepared'&&budget.counts.leveled>=budget.limit&&!budget.grants.has(normalize(r.name)));
 c.spells.push({id:r.id,name:r.name,level:r.level,prepared});return '';
}
export function spellBudgetErrors(b){if(!b)return [];const errors=[];if(b.counts.cantrips>b.cantrips)errors.push('Cantrip limit exceeded ('+b.counts.cantrips+'/'+b.cantrips+').');if(b.counts.leveled>b.limit)errors.push('Spell '+b.mode+' limit exceeded ('+b.counts.leveled+'/'+b.limit+').');if(b.arcanum&&b.counts.arcanum>b.arcanum)errors.push('Mystic Arcanum limit exceeded.');return errors;}
