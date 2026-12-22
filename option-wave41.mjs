// Structured original summaries of the supplied player-option references.
// Conditional combat, equipment, spell casting, and setting permissions remain manual
// unless represented explicitly by a builder grant.
const slug=s=>s.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const skill=n=>({id:'skill-'+slug(n),name:'Skill: '+n});
const tool=n=>({id:'tool-'+slug(n),name:'Tool: '+n});
const prof=n=>({id:slug(n),name:n});
const lang=n=>({id:slug(n),name:n});
const list=s=>s?s.split('|'):[];
const ab=['str','dex','con','int','wis','cha'];
const skills=list('Acrobatics|Animal Handling|Arcana|Athletics|Deception|History|Insight|Intimidation|Investigation|Medicine|Nature|Perception|Performance|Persuasion|Religion|Sleight of Hand|Stealth|Survival');
const languages=list('Common|Dwarvish|Elvish|Giant|Gnomish|Goblin|Halfling|Orc|Abyssal|Celestial|Draconic|Deep Speech|Infernal|Primordial|Sylvan|Undercommon');
const artisan=list("Alchemist's Supplies|Brewer's Supplies|Calligrapher's Supplies|Carpenter's Tools|Cartographer's Tools|Cobbler's Tools|Cook's Utensils|Glassblower's Tools|Jeweler's Tools|Leatherworker's Tools|Mason's Tools|Painter's Supplies|Potter's Tools|Smith's Tools|Tinker's Tools|Weaver's Tools|Woodcarver's Tools");
const games=list('Dice Set|Dragonchess Set|Playing Card Set|Three-Dragon Ante Set');
const music=list('Bagpipes|Drum|Dulcimer|Flute|Horn|Lute|Lyre|Pan Flute|Shawm|Viol');
const choose=(label,choose,options,type='proficiency',level=1)=>({label,choose,options,type,level});
const feature=(name,desc,level=1)=>({name,level,details:[desc]});
const skillChoice=(s,n=1,label='Skills')=>choose(label,n,list(s).map(skill));
const languageChoice=(n=1,ls=languages)=>choose('Languages',n,ls.map(lang),'language');
const toolChoice=(ls,n=1,label='Tool proficiency')=>choose(label,n,ls.map(tool));
const selection=(label,n,ls)=>choose(label,n,ls.map(x=>typeof x==='string'?{id:slug(x),name:x}:x),'option');
const ability=(a,cap=20,save=false)=>choose('Ability score increase',1,a.split(' ').map(id=>({id,name:id.toUpperCase(),bonus:1,max:cap,save})),'ability');
const expertise=()=>choose('Expertise',1,skills.map(n=>({id:slug(n).replace(/-([a-z])/g,(_,c)=>c.toUpperCase()),name:n})),'expertise');
const featOption=names=>choose('Starting feat',1,names.map(name=>({id:name,name})),'named-feat');
const spellChoice=(label,n,filter)=>({label,choose:n,type:'spell-grant',spellFilter:filter,options:[]});
const spell=(...names)=>[[1,...names]];
// Background table: fixed skills, fixed tools, selectable tools/languages, feature name, benefit.
const backgrounds={
'Acolyte (Luxonborn)':['Insight|Religion','',[languageChoice(2)],'Shelter of the Faithful','Obtain hospitality and religious support from fellow Luxon worshippers.'],
'Ashari':['','',[skillChoice('Nature|Arcana|Survival',2),toolChoice(artisan),languageChoice()],'Elemental Harmony','Draw on knowledge and customs of Ashari communities and elemental phenomena.'],
'Azorius Functionary':['Insight|Intimidation','',[languageChoice(2)],'Legal Authority','Use guild authority to enforce laws, seek cooperation, and gain access to guild facilities.'],
'Bandit Defector':['Deception|Survival','Disguise Kit',[toolChoice([...games,...music])],'Bandit Routes','Know hidden routes and former bandit connections through Humblewood.'],
'Boros Legionnaire':['Athletics|Intimidation','',[toolChoice(games),languageChoice()],'Legion Station','Obtain modest lodging and aid from legion posts.'],
"Celebrity Adventurer's Scion":['Perception|Performance','Disguise Kit',[languageChoice()],'Name Dropping','Use your famous relation to obtain recognition and introductions.'],
'City Watch / Investigator':['Insight','',[skillChoice('Athletics|Investigation',1,'Watch or investigator'),languageChoice(2)],"Watcher's Eye",'Know watch locations and criminal activity; find local authorities and their rivals.'],
'Clasp Member':['','',[skillChoice('Deception|Sleight of Hand|Stealth',2),toolChoice(["Thieves' Tools",'Disguise Kit','Forgery Kit'])],'A Favor in Turn','Call in Clasp favors; repayment or reciprocal service may be required.'],
'Criminal (Myriad Operative)':['Deception|Stealth',"Thieves' Tools",[toolChoice(games)],'Criminal Contact','Use Myriad contacts to carry messages and obtain temporary shelter.'],
'Dimir Operative':['Deception|Stealth','Disguise Kit',[languageChoice()],'False Identity','Maintain a cover identity with a public guild affiliation.'],
'Failed Merchant':['Investigation|Persuasion','',[toolChoice(artisan),languageChoice()],'Supply Chain','Locate sources of goods and business contacts.'],
'Giant Foundling':['Intimidation|Survival','',[languageChoice(2),featOption(['Cloud','Fire','Frost','Hill','Stone','Storm'].map(n=>'Strike of the Giants ('+n+' Strike)'))],'Strike of the Giants','Gain one Strike of the Giants feat; setting-specific feat access.'],
'Golgari Agent':['Nature|Survival','Poisoner’s Kit',[languageChoice()],'Undercity Paths','Navigate underground routes and obtain guild aid.'],
'Grinner':['Deception|Performance',"Thieves' Tools",[toolChoice(music)],'Ballad of the Grinning Fool','Use secret songs to recognize and contact members of the Golden Grin.'],
'Grounded':['Athletics|Insight','',[toolChoice(artisan),languageChoice()],'Find Another Path','Use routes and contacts at ground level to bypass difficult perch travel.'],
'Gruul Anarch':['Animal Handling|Athletics','Herbalism Kit',[languageChoice()],'Rubblebelt Refuge','Find shelter in the rubblebelt and among allied clans.'],
'House Agent':['Investigation|Persuasion','',[],'House Connections','Use your dragonmarked house contacts and house-specific tool proficiencies (choose with staff).'],
'Inheritor':['Survival','',[skillChoice('Arcana|History|Religion'),toolChoice([...games,...music]),languageChoice()],'Inheritance','Possess a meaningful inherited item or secret, defined with the DM.'],
'Izzet Engineer':['Arcana|Investigation','',[toolChoice(artisan),languageChoice()],'Urban Infrastructure','Access Izzet infrastructure, laboratories and utilities.'],
'Lorehold Student':['History|Religion','',[languageChoice(2)],'Lorehold Initiate','Gain Strixhaven Initiate (Lorehold) and access to college spells.','Strixhaven Initiate (Lorehold)'],
'Lyceum Scholar':['','',[skillChoice('Arcana|History|Persuasion',2),languageChoice(2)],'Academic Requisition','Request academic access and assistance from the Lyceum.'],
'Orzhov Representative':['Intimidation|Religion','',[languageChoice(2)],'Leverage','Use guild debts, obligations and contacts for limited aid.'],
'Plaintiff':['Medicine|Persuasion','',[toolChoice(artisan),languageChoice()],'Legalese','Use legal knowledge and connections to find help with disputes.'],
'Prismari Student':['Acrobatics|Performance','',[toolChoice([...artisan,...music]),languageChoice()],'Prismari Initiate','Gain Strixhaven Initiate (Prismari) and college spell access.','Strixhaven Initiate (Prismari)'],
'Quandrix Student':['Arcana|Nature','',[languageChoice(2)],'Quandrix Initiate','Gain Strixhaven Initiate (Quandrix) and college spell access.','Strixhaven Initiate (Quandrix)'],
'Rakdos Cultist':['Acrobatics|Performance','',[toolChoice(music),languageChoice(1,['Abyssal','Giant'])],'Fearsome Reputation','Your shocking guild reputation can secure cooperation and intimidate others.'],
'Reformed Cultist':['Deception|Religion','',[languageChoice(2)],'Fell Teachings','Recognize cult symbols, rituals and practices and use knowledge of forbidden lore.'],
'Rewarded':['Insight|Persuasion','',[toolChoice(games),languageChoice(),featOption(['Lucky','Magic Initiate','Skilled'])],"Fortune's Favor",'Choose one of the listed bonus feats.'],
'Rival Intern':['History|Investigation','',[toolChoice(artisan),languageChoice()],'Inside Informant','Former corporate contacts can provide information about competitors.'],
'Ruined':['Stealth|Survival','',[toolChoice(games),languageChoice(),featOption(['Alert','Skilled','Tough'])],'Still Standing','Choose one of the listed bonus feats.'],
'Rune Carver':['History|Perception','',[toolChoice(artisan),languageChoice()],'Rune Shaper','Gain the Rune Shaper feat.','Rune Shaper'],
'Sage (Cobalt Scholar)':['Arcana|History','',[languageChoice(2)],'Researcher','Use the Cobalt Soul archives and locate knowledgeable sources.'],
'Sailor (Revelry Pirate)':['Athletics|Perception',"Navigator's Tools|Vehicles (Water)",[],'Bad Reputation','Revelry connections and notoriety can aid passage or intimidate locals.'],
'Selesnya Initiate':['Nature|Persuasion','',[toolChoice([...artisan,...music]),languageChoice()],'Conclave Shelter','Find refuge and support in Selesnya communities.'],
'Silverquill Student':['Intimidation|Persuasion','',[languageChoice(2)],'Silverquill Initiate','Gain Strixhaven Initiate (Silverquill) and college spell access.','Strixhaven Initiate (Silverquill)'],
'Simic Scientist':['Arcana|Medicine','',[languageChoice(2)],'Researcher','Access guild research facilities and sources of biological knowledge.'],
'Spy (Augen Trust)':['Deception|Stealth',"Thieves' Tools",[toolChoice(games)],'Criminal Contact','Use secure Augen Trust contacts to transmit intelligence.'],
'Volstrucker Agent':['Deception|Stealth','Poisoner’s Kit',[languageChoice()],'Shadow Network','Use secret written communications within the Volstrucker network.'],
'Wind-touched':['Acrobatics|Religion','',[languageChoice(2)],'Signs of the Wind','Use spiritual knowledge of the winds and Humblewood traditions; confirm precise benefit with staff.'],
'Witherbloom Student':['Nature|Survival','Herbalism Kit',[languageChoice()],'Witherbloom Initiate','Gain Strixhaven Initiate (Witherbloom) and college spell access.','Strixhaven Initiate (Witherbloom)']
};
// Access tables add spells to a casting list, not automatic prepared spells.
const access={
'Azorius Functionary':["Command|Ensnaring Strike","Arcane Lock|Calm Emotions|Hold Person","Clairvoyance|Counterspell","Compulsion|Divination","Dominate Person"],
'Boros Legionnaire':["Heroism|Guiding Bolt","Aid|Scorching Ray","Beacon of Hope|Blinding Smite","Death Ward|Wall of Fire","Flame Strike"],
'Dimir Operative':["Disguise Self|Sleep","Detect Thoughts|Pass without Trace","Gaseous Form|Meld into Stone|Nondetection","Arcane Eye|Freedom of Movement","Modify Memory"],
'Golgari Agent':["Entangle|Ray of Sickness","Protection from Poison|Ray of Enfeeblement|Spider Climb","Animate Dead|Plant Growth","Giant Insect|Grasping Vine","Cloudkill|Insect Plague"],
'Gruul Anarch':["Compelled Duel|Speak with Animals|Thunderwave","Beast Sense|Shatter","Conjure Animals|Conjure Barrage","Dominate Beast|Stoneskin","Destructive Wave"],
'Izzet Engineer':["Create or Destroy Water|Unseen Servant|Witch Bolt","Heat Metal|Rope Trick","Call Lightning|Elemental Weapon|Glyph of Warding","Conjure Minor Elementals|Divination|Otiluke's Resilient Sphere","Animate Objects|Conjure Elemental"],
'Orzhov Representative':["Command|Identify","Enthrall|Ray of Enfeeblement|Zone of Truth","Bestow Curse|Speak with Dead|Spirit Guardians","Blight|Death Ward|Leomund's Secret Chest","Geas"],
'Rakdos Cultist':["Burning Hands|Dissonant Whispers|Hellish Rebuke","Crown of Madness|Enthrall|Flaming Sphere","Fear|Haste","Confusion|Wall of Fire","Dominate Person"],
'Selesnya Initiate':["Aid|Animal Friendship|Charm Person"].map(x=>x.replace('Aid|','')).concat(["Aid|Animal Messenger|Calm Emotions|Warding Bond","Plant Growth|Speak with Plants","Aura of Life|Conjure Minor Elementals","Awaken|Commune with Nature"]),
'Simic Scientist':["Expeditious Retreat|Jump","Alter Self|Enhance Ability|Enlarge/Reduce","Gaseous Form|Water Breathing|Wind Wall","Freedom of Movement|Polymorph","Creation"],
'Lorehold Student':["Comprehend Languages|Identify","Borrowed Knowledge|Locate Object","Speak with Dead|Spirit Guardians","Arcane Eye|Stone Shape","Destructive Wave|Flame Strike"],
'Prismari Student':["Chromatic Orb|Thunderwave","Flaming Sphere|Kinetic Jaunt","Haste|Water Walk","Freedom of Movement|Wall of Fire","Cone of Cold|Conjure Elemental"],
'Quandrix Student':["Entangle|Guiding Bolt","Enlarge/Reduce|Vortex Warp","Aura of Vitality|Haste","Control Water|Freedom of Movement","Circle of Power|Passwall"],
'Silverquill Student':["Dissonant Whispers|Silvery Barbs","Calm Emotions|Darkness","Beacon of Hope|Daylight","Compulsion|Confusion","Dominate Person|Rary's Telepathic Bond"],
'Witherbloom Student':["Cure Wounds|Inflict Wounds","Lesser Restoration|Wither and Bloom","Revivify|Vampiric Touch","Blight|Death Ward","Antilife Shell|Greater Restoration"]
};
const access0={'Azorius Functionary':'Friends|Message','Boros Legionnaire':'Fire Bolt|Sacred Flame','Dimir Operative':'Mage Hand|Minor Illusion','Golgari Agent':'Dancing Lights|Spare the Dying','Gruul Anarch':'Fire Bolt|Produce Flame','Izzet Engineer':'Produce Flame|Shocking Grasp','Orzhov Representative':'Friends|Guidance','Rakdos Cultist':'Fire Bolt|Vicious Mockery','Selesnya Initiate':'Druidcraft|Friends','Simic Scientist':'Acid Splash|Druidcraft'};
export function extraBackground(r,base){
 if(r.builder||r.edition!=='2014')return r;
 const name=r.name;
 if(name.endsWith(" - Baldur's Gate")){
  const parent=name.split(' - ')[0],alias={'Criminal':'Criminal / Spy','Guild Artisan':'Guild Artisan / Guild Merchant'}[parent]||parent;
  const b=parent==='Acolyte'?{proficiencies:[skill('Insight'),skill('Religion')],choices:[languageChoice(2)],features:[feature('Shelter of the Faithful','Seek support from temples of your faith.')]}:base({...r,name:alias}).builder;
  if(b)return {...r,details:['Baldur’s Gate variant of '+parent+'; local contacts and background variation require setting review.'],builder:{...b,partial:true}};
 }
 // The source index also contains a generic "Guild" heading, not a single rules-defined membership.
 if(name==='Guild')return {...r,details:['Ravnica guild backgrounds follow the individual guild’s proficiency and spell rules; choose a named guild rather than treating this heading as a free background.'],builder:{partial:true,features:[feature('Guild membership','Select a specific Ravnica guild with staff approval.')],choices:[],proficiencies:[]}};
 const a=backgrounds[name];if(!a)return r;
 const [ss,ts,choices,title,description,originFeat]=a;
 const expanded=access[name]?.map((s,i)=>[i+1,...list(s)])||[];
 if(access0[name])expanded.unshift([0,...list(access0[name])]);
 return {...r,details:[description],builder:{partial:true,proficiencies:[...list(ss).map(skill),...list(ts).map(tool)],choices,originFeat,accessSpellLevels:expanded,features:[feature(title,description),...(expanded.length?[feature('Expanded spell list',expanded.map(([l,...names])=>(l?'Level '+l:'Cantrips')+': '+names.join(', ')).join('; '))]:[])]}};
}
const any={};const stats=(s)=>({anyStats:Object.fromEntries(s.split(' ').map(a=>[a,13]))});
const rev={
'Actor':['cha','Disguised impersonation checks have advantage; mimic creatures and speech (Insight DC 8+CHA+PB).',stats('cha')],
'Athlete':['str dex','Climb speed equals Speed; stand from prone for 5 feet; running jump needs only 5 feet.',stats('str dex')],
'Charger':['str dex','Dash gives +10 speed for action. Once per turn after straight 10-foot approach, melee Attack hit adds d8 damage or pushes eligible target 10 feet.',stats('str dex')],
'Chef':['con wis','Cook’s utensils proficiency; short-rest meal adds d8 healing to Hit Die recovery for 4+PB creatures; make PB treats granting PB temp HP.'],
'Crossbow Expert':['dex','Ignore crossbow Loading, load without free hand, no melee disadvantage with crossbow; add ability modifier to Light extra crossbow attack.',stats('dex')],
'Crusher':['str con','Once/turn bludgeoning hit moves eligible target 5 feet; bludgeoning critical grants advantage against target until your next turn.'],
'Defensive Duelist':['dex','While holding finesse weapon, reaction adds PB to AC against melee attacks until next turn, potentially negating triggering hit.',stats('dex')],
'Dual Wielder':['str dex','Light weapon attack enables extra bonus-action melee attack with another non-two-handed weapon, no positive modifier to damage; draw/stow two weapons.',stats('str dex')],
'Durable':['con','Advantage on death saves; bonus action expend a Hit Die to heal the result.'],
'Elemental Adept':['int wis cha','Choose elemental damage type; spells ignore its resistance and damage dice of 1 count as 2.',{spellcasting:true}],
'Fey Touched':['int wis cha','Misty Step and one 1st-level divination/enchantment spell always prepared; each free once per long rest and usable with slots.'],
'Great Weapon Master':['str','Heavy weapon Attack action hits on your turn add PB damage; melee crit or kill enables bonus attack with same weapon.',stats('str')],
'Heavily Armored':['con str','Gain heavy armor training.',{proficiency:'medium-armor'}],
'Heavy Armor Master':['con str','Heavy armor reduces bludgeoning, piercing and slashing damage from attacks by PB.',{proficiency:'heavy-armor'}],
'Inspiring Leader':['wis cha','After rest, performance grants up to six witnesses within 30 feet temp HP equal to your level plus increased ability modifier.',stats('wis cha')],
'Keen Mind':['int','Choose knowledge skill proficiency or expertise if already proficient; Study as bonus action.',stats('int')],
'Lightly Armored':['str dex','Gain light armor and shield training.'],
'Mage Slayer':['str dex','Damage imposes disadvantage on concentration saves; convert failed INT/WIS/CHA save to success once per rest.'],
'Martial Weapon Training':['str dex','Gain martial weapon proficiency.'],
'Medium Armor Master':['str dex','Medium armor allows +3 DEX to AC with DEX 16+.',{proficiency:'medium-armor'}],
'Moderately Armored':['str dex','Gain medium armor training.',{proficiency:'light-armor'}],
'Mounted Combatant':['str dex wis','Advantage against nearby unmounted smaller targets, redirect attacks from mount, mount takes no damage on successful half-damage DEX save and half on failure.'],
'Observant':['int wis','Choose Insight, Investigation or Perception proficiency or expertise; Search as bonus action.',stats('int wis')],
'Piercer':['str dex','Once per turn reroll one piercing damage die, take new result; crit adds a piercing damage die.'],
'Poisoner':['dex int','Ignore poison resistance; poisoner’s kit proficiency; craft PB doses for 50 GP in hour, apply as bonus action; CON save or 2d8 poison and poisoned until end next turn.'],
'Polearm Master':['str dex','Quarterstaff, spear or Heavy+Reach attack permits d4 bonus attack; reaction attack when enemy enters reach.',stats('str dex')],
'Resilient':['str dex con int wis cha','Choose ability lacking save proficiency; gain +1 and save proficiency in that ability.'],
'Ritual Caster':['int wis cha','Prepare PB level-1 ritual spells; gain another when PB increases; cast prepared ritual in normal casting time once per long rest without slot.',stats('int wis cha')],
'Sentinel':['str dex','Opportunity attack on adjacent creature using Disengage or hitting another target; hit with opportunity attack sets speed 0 for turn.',stats('str dex')],
'Shadow Touched':['int wis cha','Invisibility and one level-1 illusion/necromancy spell always prepared; each free once per long rest or cast with slot.'],
'Sharpshooter':['dex','Ranged weapon attacks ignore half/three-quarters cover, close enemy and long-range disadvantage.',stats('dex')],
'Shield Master':['str','Once per turn on adjacent melee Attack hit, shield bash STR save or push 5 feet/prone; reaction negate damage on successful half-damage DEX save while holding shield.',{proficiency:'shields'}],
'Skill Expert':['str dex con int wis cha','Gain one skill proficiency and expertise in one proficient skill.'],
'Skulker':['dex','Blindsight 10 feet; advantage on combat Hide checks; missed hidden attack roll does not expose location.',stats('dex')],
'Slasher':['str dex','Once per turn slashing hit slows by 10 feet until next turn; crit imposes disadvantage on target attacks until next turn.'],
'Speedy':['dex con','Speed +10; Dash ignores difficult terrain for turn; opportunity attacks against you disadvantage.',stats('dex con')],
'Spell Sniper':['int wis cha','Spell attack rolls ignore half/three-quarters cover and nearby enemy disadvantage; extend qualifying attack spell range by 60 feet.',{spellcasting:true}],
'Telekinetic':['int wis cha','Invisible Mage Hand without verbal or somatic components, range and tether +30 feet; bonus action STR save shove creature within 30 feet 5 feet toward or away.'],
'Telepathic':['int wis cha','One-way telepathy with visible creature within 60 feet sharing language; Detect Thoughts always prepared, free once per long rest without components.'],
'War Caster':['int wis cha','Advantage on concentration saves; cast single-target action spell instead of opportunity attack; perform somatic components with weapons/shield in hand.',{spellcasting:true}],
'Weapon Master':['str dex','Use mastery of one proficient simple or martial weapon, change after long rest.']
};
const boons={
'Boon of Energy Resistance':'Choose two resistances (acid, cold, fire, lightning, necrotic, poison, psychic, radiant, thunder), change after long rest; reaction on matching damage forces visible target within 60 feet DEX save or 2d12+CON of type.',
'Boon of Fortitude':'+40 maximum HP; add CON modifier to regained HP once per turn.',
'Boon of Recovery':'Once per long rest, when dropping to 0 instead drop to 1 and regain half maximum HP; bonus action spend any number of pool of 10d10 to heal, recovered on long rest.',
'Boon of Skill':'Proficiency in all skills and expertise in one skill lacking expertise.',
'Boon of Speed':'+30 speed; bonus-action Disengage also ends Grappled.'
};
const styles={
'Blind Fighting':'Gain Blindsight 10 feet.',
'Dueling':'+2 damage with melee weapon held in one hand and no other weapon.',
'Interception':'Reaction when adjacent ally hit, reduce damage by d10+PB while holding shield or simple/martial weapon.',
'Protection':'With shield, reaction impose disadvantage on attack against adjacent target other than you and further attacks against that target until next turn while you remain adjacent.',
'Thrown Weapon Fighting':'+2 damage with ranged attack using thrown weapon.',
'Unarmed Fighting':'Unarmed strikes deal d6+STR bludgeoning or d8+STR if holding no weapon/shield; deal d4 to one grappled creature at start of turn.'
};
const legacy={
'Aerial Expert':['','No running start for jumps, use STR or DEX and double distance; Dash while gliding adds speed, change direction and gain up to 10 feet altitude once.',{feature_named:'Glide'}],
'Bandit Cunning':['','Reaction add INT to a saving throw once per long rest; action Investigation DC 10+CR to learn one combat property of creature you saw fight.'],
'Field Medic':['','Assess HP and advantage diagnosis checks for ailments; Spare the Dying as bonus action; Cure Wounds without slot half PB times per long rest, WIS casting.'],
'Flamewoken':['','Learn Ignan and Produce Flame (CHA); bonus action boost next fire damage to one target by 2d10 once per rest; grow or extinguish small nearby nonmagical flames.'],
'Flash Recall':['','Bonus action replace prepared spell with eligible spell of equal or lower level from list or spellbook, once per rest.',{preparedCaster:true}],
'Forest Sage':['int wis','Use INT or WIS for Animal Handling, Arcana, Nature, Survival; choose two eligible Druid or Wizard spells and add to class repertoire.',{classes:['Druid','Wizard']}],
'Heavy Glider':['','Glide in heavy armor or with heavy weapon if unencumbered; land in Large or smaller enemy space with opposed STR check to push 10 feet and knock prone, otherwise land nearby.',{feature_named:'Glide'}],
'Mystic Conflux':['','Attune to four items simultaneously; Identify without slot/materials once per long rest.'],
'Opportunistic Thief':['dex','On enemy melee miss, Sleight of Hand DC 10+target DEX to steal unworn/unheld object; conceal successful out-of-combat theft or substitute object.'],
'Perfect Landing':['dex','Fall damage dice d4 instead of d6; ignore first 30 feet and do not fall prone.'],
'Remarkable Recovery':['con','When stabilized gain CON modifier HP; healing from spells, potions or class features gains CON modifier (minimum 1).'],
'Rune Shaper':['','Learn Comprehend Languages; inscribe runes after long rest for selected spells, one free casting per rune per long rest; INT/WIS/CHA choice, count half PB rounded down.',{spellcastingOrBackground:'Rune Carver'}],
'Speech of the Ancient Beasts':['cha','Large or larger beasts friendly unless attacked; advantage on CHA checks against them; speak Giant Eagle, Giant Elk and Giant Owl, communicate concepts to other large beasts.'],
'Spelldriver':['','Bonus-action leveled spell can accompany action leveled spell, but only one spell of level 3+ per turn.',{minimum_level:11,spellcasting:true}],
'Thrown Arms Master':['str dex','Non-thrown melee weapons become throwable (20/60 one-handed; 15/30 two-handed); existing thrown weapons gain 20/40 range; missed light thrown weapons return end of turn.'],
'Vital Sacrifice':['','Bonus action take irreducible d6 necrotic for 1-hour blood boon; expend for +d6 attack, +2d6 necrotic on hit or reduce target physical save by d4.'],
'Woodwise':['','Choose Nature or Survival proficiency; ignore difficult terrain; cannot get lost naturally.']
};
const giants={Cloud:'1d4 thunder; CON save or invisible to target until next turn or until attacking/casting.',Fire:'1d10 fire.',Frost:'1d6 cold; CON save or target speed 0 until next turn.',Hill:'1d6 weapon damage type; STR save or prone.',Stone:'1d6 force; STR save or push target 10 feet.',Storm:'1d6 lightning; CON save or disadvantage on attacks until next turn.'};
const colleges={Lorehold:['Light|Sacred Flame|Thaumaturgy','Cleric|Wizard'],Prismari:['Fire Bolt|Ray of Frost|Prestidigitation','Bard|Sorcerer'],Quandrix:['Druidcraft|Guidance|Mage Hand','Druid|Wizard'],Silverquill:['Sacred Flame|Thaumaturgy|Vicious Mockery','Bard|Cleric'],Witherbloom:['Chill Touch|Druidcraft|Spare the Dying','Druid|Wizard']};
export function extraFeat(r){
 if(r.builder)return r;
 const name=r.name,revised=r.edition==='2024';let row=revised?rev[name]:legacy[name],type='general',options=[],proficiencies=[],languages=[],grantedSpells=[],repeatable=false;
 if(revised&&boons[name]){row=[ab.join(' '),boons[name],{minimum_level:19}];type='epic-boon';}
 if(revised&&styles[name]){row=['',styles[name],{feature_named:'Fighting Style'}];type='fighting-style';}
 if(!revised&&name.startsWith('Strike of the Giants (')){const g=name.match(/\((\w+) Strike\)/)?.[1];if(giants[g])row=['','Once per turn after melee or thrown weapon hit, add '+giants[g]+' PB uses per long rest; save DC 8+PB+STR or CON.',{martialOrBackground:'Giant Foundling'}];}
 if(!revised&&name.startsWith('Strixhaven Initiate (')){const c=name.match(/\((\w+)\)/)?.[1],v=colleges[c];if(v){row=['','Choose two of '+v[0].replaceAll('|',', ')+' and one level-1 spell from '+v[1].replaceAll('|',' or ')+'. Choose INT/WIS/CHA; free level-1 casting once per long rest.'];options.push(spellChoice('College cantrips',2,{names:list(v[0]),levels:[0]}),spellChoice('College spell',1,{classes:list(v[1]),levels:[1]}),selection('Spellcasting ability',1,['Intelligence','Wisdom','Charisma']));}}
 if(!row)return r;
 const [a,desc,prereqs]=row;const prerequisites={...(revised&&type==='general'?{minimum_level:4}:{}),...prereqs};
 if(a)options.unshift(ability(a,type==='epic-boon'?30:20,name==='Resilient'));
 if(name==='Chef')proficiencies.push(tool("Cook's Utensils"));
 if(name==='Poisoner')proficiencies.push(tool("Poisoner's Kit"));
 if(name==='Heavily Armored')proficiencies.push(prof('Heavy Armor'));
 if(name==='Lightly Armored')proficiencies.push(prof('Light Armor'),prof('Shields'));
 if(name==='Moderately Armored')proficiencies.push(prof('Medium Armor'));
 if(name==='Martial Weapon Training')proficiencies.push(prof('Martial Weapons'));
 if(name==='Skill Expert')options.push(skillChoice(skills.join('|'),1,'Skill proficiency'),expertise());
 if(name==='Boon of Skill'){proficiencies.push(...skills.map(skill));options.push(expertise());}
 if(name==='Boon of Energy Resistance')options.push(selection('Energy resistances',2,list('Acid|Cold|Fire|Lightning|Necrotic|Poison|Psychic|Radiant|Thunder')));
 if(name==='Elemental Adept'){repeatable=true;options.push(selection('Damage type',1,list('Acid|Cold|Fire|Lightning|Thunder')));}
 if(name==='Keen Mind'||name==='Observant')options.push(choose('Proficiency or expertise',1,list(name==='Keen Mind'?'Arcana|History|Investigation|Nature|Religion':'Insight|Investigation|Perception').map(skill),'proficiency-or-expertise'));
 if(name==='Woodwise')options.push(skillChoice('Nature|Survival'));
 if(name==='Field Medic')grantedSpells=spell('Spare the Dying','Cure Wounds');
 if(name==='Flamewoken'){languages.push(lang('Ignan'));grantedSpells=spell('Produce Flame');}
 if(name==='Speech of the Ancient Beasts')languages.push(...['Giant Eagle','Giant Elk','Giant Owl'].map(lang));
 if(name==='Fey Touched'){grantedSpells=spell('Misty Step');options.push(spellChoice('Fey spell',1,{levels:[1],schools:['Divination','Enchantment']}));}
 if(name==='Shadow Touched'){grantedSpells=spell('Invisibility');options.push(spellChoice('Shadow spell',1,{levels:[1],schools:['Illusion','Necromancy']}));}
 if(name==='Telekinetic')grantedSpells=spell('Mage Hand');
 if(name==='Telepathic')grantedSpells=spell('Detect Thoughts');
 if(name==='Rune Shaper'){grantedSpells=spell('Comprehend Languages');options.push(spellChoice('Rune spell',1,{names:list('Armor of Agathys|Burning Hands|Command|Comprehend Languages|Disguise Self|Entangle|False Life|Fog Cloud|Goodberry|Guiding Bolt|Jump|Longstrider|Speak with Animals|Thunderwave') }));}
 if(name==='Mystic Conflux')grantedSpells=spell('Identify');
 if(name==='Ritual Caster')options.push({...spellChoice('Ritual spells',2,{levels:[1],ritual:true}),countByPB:true});
 return {...r,details:[desc],builder:{partial:true,featType:type,prerequisites,repeatable,proficiencies,languages,choices:options,grantedSpells,features:[feature(name,desc)]}};
}
// Race summaries: early-era fixed ASIs, later flexible ASIs, edition-specific traits.
const flexASI=()=>{const options=[];for(const a of ab)for(const b of ab)if(a!==b)options.push({id:a+'2-'+b+'1',name:a.toUpperCase()+' +2, '+b.toUpperCase()+' +1',bonuses:{[a]:2,[b]:1}});for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)for(let k=j+1;k<6;k++){let a=[ab[i],ab[j],ab[k]];options.push({id:a.join('-'),name:a.map(x=>x.toUpperCase()+' +1').join(', '),bonuses:Object.fromEntries(a.map(x=>[x,1]))});}return choose('Ancestry ability increases',1,options,'asi');};
const f=(name,desc)=>[name,desc];
const dark=(n=60)=>f('Darkvision','Darkvision '+n+' feet.');
const fey=f('Fey Ancestry','Advantage on saves against charm; magic cannot put you to sleep.');
const trance=f('Trance','Meditate four hours instead of sleeping; cannot be put to sleep magically.');
const tranceNew=f('Trance','Four-hour long rest and choose two temporary weapon or tool proficiencies at the end of each rest.');
const power=f('Powerful Build','Count as one size larger for carrying, pushing, dragging and lifting.');
const nimble=f('Nimbleness','Move through space of any creature larger than you.');
const glyph=f('Glide','Use wings to descend safely and travel horizontally; glide restrictions depend on armor, encumbrance and weapon use.');
const talons=f('Talons','Natural talon unarmed strikes deal piercing damage.');
const wing=f('Wing Flap','Use wings to assist jumps.');
const poison=f('Poison Resilience','Advantage against poison and resistance to poison damage.');
const elfBase=[dark(),fey,trance];
const halfling=[f('Lucky','Reroll natural 1 on attack roll, check or save.'),f('Brave','Advantage against frightened.'),nimble];
const dwarf=[dark(),poison,f('Dwarven Combat Training','Proficiency in battleaxe, handaxe, light hammer and warhammer.'),f('Stonecunning','Double proficiency on History checks concerning stonework.')];
const weapon=(names)=>list(names).map(prof);
const race=(speed,size,bonus,ls,traits,extra={})=>({speed,size,bonuses:bonus,languages:ls,traits,...extra});
const modern=(speed,size,traits,extra={})=>race(speed,size,{},['Common'],traits,{flex:true,...extra});
const old=(speed,size,bon,ls,traits,extra={})=>race(speed,size,bon,list(ls),traits,extra);
const races={
'Astral Elf':modern(30,'Medium',[dark(),fey,f('Astral Fire','Choose Dancing Lights, Light or Sacred Flame; INT/WIS/CHA casting.'),f('Starlight Step','Bonus action teleport 30 feet PB times per long rest.'),f('Astral Trance','Four-hour long rest; choose skill and weapon/tool proficiency after rest.')],{skills:['Perception'],choices:[spellChoice('Astral Fire cantrip',1,{names:['Dancing Lights','Light','Sacred Flame'],levels:[0]}),selection('Astral magic ability',1,['Intelligence','Wisdom','Charisma'])]}),
'Autognome':modern(30,'Small',[f('Construct','Creature type Construct.'),f('Armored Casing','Unarmored AC 13+DEX.'),f('Built for Success','Add d4 to attack/check/save PB times per long rest.'),f('Healing Machine','Mending allows spend Hit Die; specified healing spells affect you.'),f('Mechanical Nature','Poison resistance, poison/paralysis save advantage, no need to eat, drink or breathe; immune to disease.'),f('Sentry’s Rest','Conscious motionless 6-hour rest.')],{choices:[toolChoice([...artisan,...games,...music,"Thieves' Tools"],2,'Specialized Design')]}),
"Bugbear (Volo's)":old(30,'Medium',{str:2,dex:1},'Common|Goblin',[dark(),power,f('Long-Limbed','Melee reach +5 feet on your turn.'),f('Surprise Attack','If you surprise a creature and hit it during first turn, extra 2d6 once per combat.')],{skills:['Stealth']}),
'Centaur (Multiverse)':modern(40,'Medium',[f('Fey','Creature type Fey.'),f('Charge','After moving 30 feet straight and hitting melee weapon, bonus-action Hooves.'),f('Hooves','Unarmed d6+STR bludgeoning.'),f('Equine Build','Count as one size larger for carrying; climbing costs four extra feet per foot.')],{choices:[skillChoice('Animal Handling|Medicine|Nature|Survival',1,'Natural Affinity')]}),
'Centaur (Ravnica)':old(40,'Medium',{str:2,wis:1},'Common|Sylvan',[f('Fey','Creature type Fey.'),f('Charge','Move 30 feet straight and hit melee weapon; bonus-action Hooves.'),f('Hooves','Unarmed d4+STR bludgeoning.'),f('Equine Build','Count as one size larger for carrying; climbing costs four extra feet per foot.')],{choices:[skillChoice('Animal Handling|Medicine|Nature|Survival',1,'Survivor')]}),
'Changeling (Eberron)':old(30,'Medium',{cha:2},'Common',[f('Shapechanger','Action alter appearance and voice while retaining statistics; clothing and gear do not change.')],{choices:[ability('str dex con int wis cha'),skillChoice('Deception|Insight|Intimidation|Persuasion',2,'Changeling Instincts'),languageChoice(2)]}),
'Changeling (Multiverse)':modern(30,'Small or Medium',[f('Fey','Creature type Fey.'),f('Shapechanger','Action change appearance and voice, including size between Small and Medium; equipment unaffected.')],{choices:[skillChoice('Deception|Insight|Intimidation|Performance|Persuasion',2,'Changeling Instincts')]}),
'Deep Gnome (Multiverse)':modern(30,'Small',[dark(120),f('Gnomish Magic Resistance','Advantage on INT, WIS and CHA saves against spells.'),f('Svirfneblin Camouflage','Advantage on Stealth checks PB uses per long rest.'),f('Gift of the Svirfneblin','Disguise Self at 3 and Nondetection at 5; each free once per long rest, also cast with slots.')],{grantedSpells:[[3,'Disguise Self'],[5,'Nondetection']]}),
'Deep Gnome (Sword Coast)':old(25,'Small',{int:2,dex:1},'Common|Gnomish|Undercommon',[dark(120),f('Gnome Cunning','Advantage on INT/WIS/CHA saves against magic.'),f('Stone Camouflage','Advantage Stealth to hide in rocky terrain.')]),
'Dhampir':modern(35,'Small or Medium',[dark(),f('Deathless Nature','No need to breathe.'),f('Spider Climb','Climb speed equal to walking; at level 3 climb walls and ceilings hands free.'),f('Vampiric Bite','CON-based d4 piercing simple melee weapon; advantage when below half HP. PB uses per long rest empower bite to heal or boost next attack/check by piercing damage.'),f('Ancestral Legacy','Retain prior ancestry skill proficiencies and movement modes or choose two skills when starting as dhampir.')],{choices:[skillChoice(skills.join('|'),2,'Ancestral Legacy (new character)')]}),
'Draconblood Dragonborn':old(30,'Medium',{int:2,cha:1},'Common|Draconic',[dark(),f('Forceful Presence','Advantage on Intimidation or Persuasion check once per long rest.'),f('Draconic Ancestry','Choose dragon ancestry; gain its damage resistance and breath weapon.')],{choices:[]}),
"Duergar (Mordenkainen's Tome)":old(25,'Medium',{con:2,str:1},'Common|Dwarvish|Undercommon',[...dwarf.filter(x=>x[0]!=='Darkvision'),dark(120),f('Duergar Resilience','Advantage versus illusions, charm and paralysis.'),f('Sunlight Sensitivity','Disadvantage on attack rolls and visual Perception in direct sunlight.'),f('Duergar Magic','Enlarge/Reduce (enlarge only) at 3, Invisibility at 5, self only, free once per long rest each, not in sunlight.')],{profs:weapon('Battleaxe|Handaxe|Light Hammer|Warhammer'),choices:[toolChoice(["Smith's Tools","Brewer's Supplies","Mason's Tools"])],grantedSpells:[[3,'Enlarge/Reduce'],[5,'Invisibility']]}),
'Duergar (Multiverse)':modern(30,'Medium',[dark(120),poison,f('Psionic Fortitude','Advantage on saves to avoid or end charmed or stunned.'),f('Duergar Magic','Enlarge/Reduce at 3 (self, enlarge only) and Invisibility at 5 (self), free once per long rest each and slot casting.')],{grantedSpells:[[3,'Enlarge/Reduce'],[5,'Invisibility']]}),
"Eladrin (Mordenkainen's Tome)":old(30,'Medium',{dex:2,cha:1},'Common|Elvish',[...elfBase,f('Fey Step','Bonus action teleport 30 feet once per rest; at 3 seasonal charm, fear, ally teleport or fire effect.')],{skills:['Perception'],choices:[selection('Season',1,['Autumn','Winter','Spring','Summer'])]}),
'Eladrin (Multiverse)':modern(30,'Medium',[dark(),fey,tranceNew,f('Fey Step','Bonus action teleport 30 feet PB times per long rest; at 3 seasonal charm, fear, ally teleport or fire effect.')],{skills:['Perception'],choices:[selection('Season',1,['Autumn','Winter','Spring','Summer'])]}),
'Fairy (Multiverse)':modern(30,'Small',[f('Fey','Creature type Fey.'),f('Flight','Flying speed equal to walking; cannot fly in medium or heavy armor.'),f('Fairy Magic','Druidcraft; Faerie Fire at 3 and Enlarge/Reduce at 5, free once per long rest each or with slots.')],{grantedSpells:[[1,'Druidcraft'],[3,'Faerie Fire'],[5,'Enlarge/Reduce']]}),
"Firbolg (Volo's)":old(30,'Medium',{wis:2,str:1},'Common|Elvish|Giant',[power,f('Firbolg Magic','Detect Magic and Disguise Self once per rest; disguise can appear up to 3 feet shorter.'),f('Hidden Step','Bonus action invisible until next turn or attack/damage/save, once per rest.'),f('Speech of Beast and Leaf','Communicate simple ideas to beasts/plants, advantage on CHA checks to influence them.')],{grantedSpells:spell('Detect Magic','Disguise Self')}),
'Ghostwise Halfling':old(25,'Small',{dex:2,wis:1},'Common|Halfling',[...halfling,f('Silent Speech','Speak telepathically to one creature within 30 feet in shared language.')]),
'Giff':modern(30,'Medium',[f('Swim','Swimming speed equals walking.'),f('Astral Spark','Add PB force to simple/martial weapon hit once per turn, PB uses per long rest.'),f('Firearms Mastery','Firearms proficiency, ignore Loading and long-range disadvantage.'),f('Hippo Build','Advantage Strength checks and saves; count one size larger carrying.')],{profs:[prof('Firearms')]}),
"Githyanki (Mordenkainen's Tome)":old(30,'Medium',{int:1,str:2},'Common|Gith',[f('Martial Prodigy','Light and medium armor, shortsword, longsword and greatsword proficiency.'),f('Githyanki Psionics','Mage Hand invisible; Jump at 3 and Misty Step at 5 once per long rest, INT casting without components.')],{profs:weapon('Light Armor|Medium Armor|Shortsword|Longsword|Greatsword'),choices:[languageChoice(),choose('Decadent Mastery',1,[...skills.map(skill),...artisan.map(tool),...music.map(tool),...games.map(tool)])],grantedSpells:[[1,'Mage Hand'],[3,'Jump'],[5,'Misty Step']]}),
'Githyanki (Multiverse)':modern(30,'Medium',[f('Astral Knowledge','After long rest choose one skill and one weapon or tool proficiency until next rest.'),f('Psychic Resilience','Psychic resistance.'),f('Githyanki Psionics','Invisible Mage Hand; Jump at 3, Misty Step at 5, free once per long rest each, slot casting.')],{grantedSpells:[[1,'Mage Hand'],[3,'Jump'],[5,'Misty Step']]}),
"Githzerai (Mordenkainen's Tome)":old(30,'Medium',{int:1,wis:2},'Common|Gith',[f('Mental Discipline','Advantage on saves against charmed and frightened.'),f('Githzerai Psionics','Invisible Mage Hand, Shield at 3 and Detect Thoughts at 5, free once per long rest each without components, WIS casting.')],{grantedSpells:[[1,'Mage Hand'],[3,'Shield'],[5,'Detect Thoughts']]}),
'Githzerai (Multiverse)':modern(30,'Medium',[f('Mental Discipline','Advantage on saves to avoid or end charmed/frightened.'),f('Psychic Resilience','Psychic resistance.'),f('Githzerai Psionics','Invisible Mage Hand; Shield at 3 and Detect Thoughts at 5, each free once per long rest and slot casting.')],{grantedSpells:[[1,'Mage Hand'],[3,'Shield'],[5,'Detect Thoughts']]}),
"Goblin (Volo's)":old(30,'Small',{dex:2,con:1},'Common|Goblin',[dark(),f('Fury of the Small','Deal extra damage equal to level to larger creature once per rest.'),f('Nimble Escape','Disengage or Hide as bonus action.')]),
"Goliath (Volo's)":old(30,'Medium',{str:2,con:1},'Common|Giant',[power,f('Stone’s Endurance','Reaction reduce damage by d12+CON once per rest.'),f('Mountain Born','Cold resistance and acclimatized to high altitude.')],{skills:['Athletics']}),
'Hadozee':modern(30,'Small or Medium',[f('Climb','Climb speed equal to walking.'),f('Dexterous Feet','Bonus action manipulate object or use object.'),f('Glide','Reaction when falling at least 10 feet to glide horizontally up to walking speed, take no fall damage if not incapacitated.'),f('Hadozee Dodge','Reaction reduce damage by d6+PB, PB uses per long rest.')]),
'Hexblood':modern(30,'Small or Medium',[dark(),f('Fey','Creature type Fey.'),f('Ancestral Legacy','Retain original skill proficiencies and movement types or two skills when starting as hexblood.'),f('Eerie Token','Create token of hair, nail or tooth; message holder within 10 miles and remotely view through token.'),f('Hex Magic','Disguise Self and Hex free once per long rest each, also slot casting.')],{choices:[skillChoice(skills.join('|'),2,'Ancestral Legacy (new character)')],grantedSpells:spell('Disguise Self','Hex')}),
"Hobgoblin (Volo's)":old(30,'Medium',{con:2,int:1},'Common|Goblin',[dark(),f('Martial Training','Light armor and two martial weapon proficiencies.'),f('Saving Face','After failed attack, check or save add number of visible allies within 30 feet (max 5), once per rest.')],{profs:[prof('Light Armor')],choices:[selection('Martial weapons',2,list('Battleaxe|Flail|Glaive|Greataxe|Greatsword|Halberd|Lance|Longsword|Maul|Morningstar|Pike|Rapier|Scimitar|Shortsword|Trident|War Pick|Warhammer|Whip|Hand Crossbow|Heavy Crossbow|Longbow|Net'))]}),
"Kenku (Volo's)":old(30,'Medium',{dex:2,wis:1},'Common|Auran',[f('Expert Forgery','Duplicate writing/craftwork, advantage on checks to make forgeries.'),f('Mimicry','Mimic sounds and voices; only speak using heard sounds.')],{choices:[skillChoice('Acrobatics|Deception|Stealth|Sleight of Hand',2,'Kenku Training')]}),
"Kobold (Volo's)":old(30,'Small',{dex:2},'Common|Draconic',[dark(),f('Grovel, Cower, and Beg','Action distract nearby enemies, allies advantage to attack until next turn, once per rest.'),f('Pack Tactics','Advantage on attacks when non-incapacitated ally within 5 feet of target.'),f('Sunlight Sensitivity','Disadvantage on attacks and visual Perception in direct sunlight.')]),
'Lizardfolk (Multiverse)':modern(30,'Medium',[f('Swim','Swim speed equal to walking.'),f('Bite','d6+STR slashing unarmed strike.'),f('Hold Breath','Hold breath up to 15 minutes.'),f('Natural Armor','While unarmored AC 13+DEX; shield allowed.'),f('Hungry Jaws','Bonus-action bite, on hit gain PB temp HP, PB uses per long rest.')],{choices:[skillChoice('Animal Handling|Medicine|Nature|Perception|Stealth|Survival',2,'Nature’s Intuition')]}),
"Lizardfolk (Volo's)":old(30,'Medium',{con:2,wis:1},'Common|Draconic',[f('Swim','Swim speed 30 feet.'),f('Bite','d6+STR piercing unarmed strike.'),f('Cunning Artisan','During short rest craft simple equipment from slain beasts or other suitable creatures.'),f('Hold Breath','Hold breath 15 minutes.'),f('Natural Armor','While unarmored AC 13+DEX; shield allowed.'),f('Hungry Jaws','Bonus-action bite; gain CON modifier temp HP on hit, once per rest.')],{choices:[skillChoice('Animal Handling|Nature|Perception|Stealth|Survival',2,'Hunter’s Lore')]}),
'Lotusden Halfling':old(25,'Small',{dex:2,wis:1},'Common|Halfling',[...halfling,f('Child of the Wood','Druidcraft; Entangle at 3 and Spike Growth at 5, each free once per long rest, WIS.'),f('Timberwalk','Nonmagical difficult terrain of plants does not slow you; tracking you has disadvantage.')],{grantedSpells:[[1,'Druidcraft'],[3,'Entangle'],[5,'Spike Growth']]}),
'Loxodon':old(30,'Medium',{con:2,wis:1},'Common|Loxodon',[power,f('Loxodon Serenity','Advantage on saves against charm and fear.'),f('Natural Armor','While unarmored AC 12+CON; shield allowed.'),f('Trunk','Grasp objects, lift, push and perform simple tasks with trunk, not weapon/shield or precise tasks.'),f('Keen Smell','Advantage on smell-based Perception, Survival and Investigation.')]),
'Minotaur (Multiverse)':modern(30,'Medium',[f('Horns','Unarmed d6+STR piercing.'),f('Goring Rush','Dash and move at least 20 feet, bonus-action horn attack.'),f('Hammering Horns','After melee Attack hit, bonus action push eligible creature 10 feet on failed STR save.'),f('Labyrinthine Recall','Always know north and advantage on navigation/tracking Survival checks.')]),
'Minotaur (Ravnica)':old(30,'Medium',{str:2,con:1},'Common|Minotaur',[f('Horns','Unarmed d6+STR piercing.'),f('Goring Rush','Dash and move at least 20 feet, bonus-action horn attack.'),f('Hammering Horns','After melee Attack hit, bonus action push eligible creature 10 feet on failed STR save.')],{choices:[skillChoice('Intimidation|Persuasion',1,'Imposing Presence')]}),
"Orc (Volo's)":old(30,'Medium',{str:2,con:1},'Common|Orc',[dark(),power,f('Aggressive','Bonus action move up to speed toward visible/heard enemy.')],{skills:['Intimidation']}),
'Orc of Exandria':old(30,'Medium',{str:2,con:1},'Common|Orc',[dark(),power,f('Aggressive','Bonus action move up to speed toward visible/heard enemy.')],{choices:[skillChoice('Animal Handling|Insight|Intimidation|Medicine|Nature|Perception|Survival',2,'Primal Intuition')]}),
'Pallid Elf':old(30,'Medium',{dex:2,wis:1},'Common|Elvish',[...elfBase,f('Incisive Sense','Advantage on Investigation and Insight.'),f('Blessing of the Moon Weaver','Light; Sleep at 3, Invisibility at 5 (self), free once per long rest, WIS.')],{skills:['Perception'],grantedSpells:[[1,'Light'],[3,'Sleep'],[5,'Invisibility']]}),
'Plasmoid':modern(30,'Small or Medium',[f('Ooze','Creature type Ooze.'),dark(),f('Amorphous','Squeeze through 1-inch space without gear; advantage to initiate or escape grapple.'),f('Hold Breath','Hold breath 1 hour.'),f('Natural Resilience','Resistance acid and poison, advantage against poison.'),f('Shape Self','Alter body form; bonus action extend pseudopod up to 10 feet for simple object manipulation.')]),
'Ravenite Dragonborn':old(30,'Medium',{str:2,con:1},'Common|Draconic',[dark(),f('Vengeful Assault','Reaction after taking damage to attack attacker within weapon range once per rest.'),f('Draconic Ancestry','Choose ancestry breath weapon and damage resistance.')]),
'Reborn':modern(30,'Small or Medium',[f('Deathless Nature','Advantage against disease and poison and on death saves, poison resistance; no eat, drink, breathe or sleep; 4-hour conscious long rest.'),f('Knowledge from a Past Life','Add d6 to skill check after rolling d20, PB times per long rest.'),f('Ancestral Legacy','Retain prior skill/movement traits, or choose two skills at character creation.')],{choices:[skillChoice(skills.join('|'),2,'Ancestral Legacy (new character)')]}),
'Satyr (Theros)':old(35,'Medium',{cha:2,dex:1},'Common|Sylvan',[f('Fey','Creature type Fey.'),f('Ram','Unarmed d4+STR bludgeoning.'),f('Magic Resistance','Advantage saves against spells and other magical effects.'),f('Mirthful Leaps','Add d8 feet to long/high jump.')],{skills:['Performance','Persuasion'],choices:[toolChoice(music,1,'Reveler')]}),
"Sea Elf (Mordenkainen's Tome)":old(30,'Medium',{dex:2,con:1},'Common|Elvish|Aquan',[...elfBase,f('Child of the Sea','Swim 30 feet; breathe air and water.'),f('Friend of the Sea','Communicate simple ideas with swimming beasts.')],{skills:['Perception'],profs:weapon('Spear|Trident|Light Crossbow|Net')}),
'Sea Elf (Multiverse)':modern(30,'Medium',[dark(),fey,tranceNew,f('Child of the Sea','Swim speed equal to walking; breathe air and water; cold resistance.'),f('Friend of the Sea','Communicate simple ideas to swimming beasts.')],{skills:['Perception']}),
"Shadar-kai (Mordenkainen's Tome)":old(30,'Medium',{dex:2,con:1},'Common|Elvish',[...elfBase,f('Necrotic Resistance','Resistance necrotic.'),f('Blessing of the Raven Queen','Bonus-action teleport 30 feet once per long rest; at 3 resist all damage until next turn.')],{skills:['Perception']}),
'Shadar-kai (Multiverse)':modern(30,'Medium',[dark(),fey,tranceNew,f('Necrotic Resistance','Resistance necrotic.'),f('Blessing of the Raven Queen','Bonus action teleport 30 feet PB uses per long rest; at 3 resist all damage until next turn.')],{skills:['Perception']}),
'Shifter (Eberron)':old(30,'Medium',{},'Common',[dark(),f('Shifting','Bonus action transform for minute, temp HP level+CON, once per rest; benefit depends on subrace.')],{choices:[choose('Shifter ancestry',1,[{id:'beasthide',name:'Beasthide',grants:{bonuses:{con:2,str:1},proficiencies:[skill('Athletics')],features:[feature('Beasthide','When shifting gain extra d6 temporary HP and +1 AC.')]}},{id:'longtooth',name:'Longtooth',grants:{bonuses:{str:2,dex:1},proficiencies:[skill('Intimidation')],features:[feature('Longtooth','While shifted bonus-action d6+STR piercing unarmed strike.')]}},{id:'swiftstride',name:'Swiftstride',grants:{bonuses:{dex:2,cha:1},proficiencies:[skill('Acrobatics')],features:[feature('Swiftstride','Shifted speed +10; reaction move 10 feet without opportunity attacks when enemy ends turn within 5 feet.')]}},{id:'wildhunt',name:'Wildhunt',grants:{bonuses:{wis:2,dex:1},proficiencies:[skill('Survival')],features:[feature('Wildhunt','While shifted advantage on WIS checks; nearby creatures cannot attack you with advantage unless incapacitated.')]}}],'heritage')]}),
'Shifter (Multiverse)':modern(30,'Medium',[dark(),f('Shifting','Bonus action transform for minute, temp HP twice PB; PB uses per long rest; choose form.')],{choices:[skillChoice('Acrobatics|Athletics|Intimidation|Survival',1,'Bestial Instincts'),selection('Shifting form',1,['Beasthide: d6 temp HP and +1 AC','Longtooth: bonus-action d6+STR bite','Swiftstride: +10 speed and reaction move 10 feet','Wildhunt: WIS check advantage, nearby foes cannot attack you with advantage'])]}),
'Simic Hybrid':old(30,'Medium',{con:2},'Common',[dark(),f('Animal Enhancement','Choose an adaptation at 1 and another at 5; first options glide, climb or underwater adaptation; later options grappling appendages, armor carapace, acid spit.')],{choices:[ability('str dex int wis cha'),languageChoice(1,['Elvish','Vedalken']),selection('Animal enhancement',1,['Manta Glide','Nimble Climber','Underwater Adaptation']),{...selection('Second animal enhancement',1,['Manta Glide','Nimble Climber','Underwater Adaptation','Grappling Appendages','Carapace','Acid Spit']),level:5}]}),
"Tabaxi (Volo's)":old(30,'Medium',{dex:2,cha:1},'Common',[dark(),f('Feline Agility','Double speed for turn, recharge by moving 0 on a turn.'),f('Cat’s Claws','Climb 20 feet; d4+STR slashing unarmed strike.')],{skills:['Perception','Stealth'],choices:[languageChoice()]}),
'Thri-kreen':modern(30,'Small or Medium',[f('Monstrosity','Creature type Monstrosity.'),dark(),f('Chameleon Carapace','While unarmored AC 13+DEX; action camouflage, advantage on Stealth in matching environment.'),f('Secondary Arms','Smaller extra pair can manipulate objects and wield light weapons.'),f('Sleepless','No need to sleep; remain conscious during long rest.'),f('Thri-kreen Telepathy','Telepathy with willing visible creatures within 120 feet; cannot speak other languages verbally.')]),
"Triton (Volo's)":old(30,'Medium',{str:1,con:1,cha:1},'Common|Primordial',[f('Amphibious','Swim 30 feet; breathe air and water.'),f('Control Air and Water','Fog Cloud; Gust of Wind at 3 and Wall of Water at 5, free once per long rest; CHA.'),f('Emissary of the Sea','Communicate simple ideas to beasts that breathe water.'),f('Guardians of the Depths','Cold resistance; ignore drawbacks of deep underwater environment.')],{grantedSpells:[[1,'Fog Cloud'],[3,'Gust of Wind'],[5,'Wall of Water']]}),
'Vedalken':old(30,'Medium',{int:2,wis:1},'Common|Vedalken',[f('Vedalken Dispassion','Advantage INT/WIS/CHA saves.'),f('Tireless Precision','Choose one specified skill and one tool; add d4 to checks using either.'),f('Partially Amphibious','Breathe underwater up to hour once per long rest.')],{choices:[skillChoice('Arcana|History|Investigation|Medicine|Performance|Sleight of Hand',1,'Tireless Precision'),toolChoice([...artisan,...games,...music,"Thieves' Tools"]),languageChoice()]}),
'Verdan':old(30,'Small',{cha:2,con:1},'Common|Goblin',[f('Growth','Become Medium at level 5.'),f('Black Blood Healing','Reroll 1 or 2 on short-rest Hit Dice.'),f('Limited Telepathy','Communicate simple concepts within 30 feet.'),f('Telepathic Insight','Advantage on WIS and CHA saves.')],{skills:['Persuasion'],choices:[languageChoice()]}),
"Yuan-ti Pureblood (Volo's)":old(30,'Medium',{cha:2,int:1},'Common|Abyssal|Draconic',[dark(),f('Magic Resistance','Advantage saves against spells and other magical effects.'),f('Poison Immunity','Immune to poison damage and poisoned condition.'),f('Innate Spellcasting','Poison Spray; Animal Friendship at will targeting snakes; Suggestion at 3 once per long rest; CHA.')],{grantedSpells:[[1,'Poison Spray','Animal Friendship'],[3,'Suggestion']]}),
'Cervan':old(30,'Medium',{con:2},'Common|Cervan',[f('Practical','Choose one of Athletics, Medicine, Nature or Survival.'),f('Surge of Vigor','When significant damage would leave you at or below half HP, use endurance to recover HP; once per long rest.')],{choices:[skillChoice('Athletics|Medicine|Nature|Survival'),selection('Cervan heritage',1,['Grove cervan','Pronghorn cervan'])]}),
'Corvum':old(30,'Medium',{int:2},'Common|Birdfolk',[glyph,talons,f('Learned','Proficiency in a knowledge skill.'),f('Appraising Eye','Evaluate items and their value.')],{choices:[skillChoice('Arcana|History|Nature|Religion'),selection('Corvum heritage',1,['Dusk','Kindled'])]}),
'Gallus':old(30,'Medium',{wis:2},'Common|Birdfolk',[glyph,wing,f('Communal','Aid and coordinate with companions.'),f('Militia Training','Traditional weapon training.'),f('Of the People','Use connections among local birdfolk.')],{choices:[selection('Gallus heritage',1,['Bright','Huden'])]}),
'Hedge':old(25,'Small',{cha:2,wis:1},'Common|Hedge',[f('Natural Burrowers','Burrow through loose soil.'),f('Spiny Quills','Natural defenses based on quills.'),f('Curl Up','Curl into defensive ball, limiting movement and attacks.'),f('Forest Magic','Druidcraft; later Animal Messenger.'),f('Speak with Bugs','Communicate simple concepts to small insects.')],{grantedSpells:[[1,'Druidcraft'],[3,'Animal Messenger']]}),
'Jerbeen':old(30,'Small',{dex:2,cha:1},'Common|Jerbeen',[f('Standing Leap','Jump without a running start.'),nimble,f('Take Heart','Advantage saves against fear while allies are nearby.'),f('Team Tactics','Use Help as bonus action.')]),
'Luma':old(25,'Small',{cha:2},'Common|Birdfolk',[glyph,wing,f('Touched','Innate magic.'),f('Fated','Reroll a failed attack/check/save, limited per rest.')],{choices:[selection('Luma heritage',1,['Sable','Sera'])]}),
'Mapach':old(30,'Medium',{wis:2,con:1},'Common|Mapach',[dark(),f('Expert Climbers','Natural climbing ability.'),poison,f('Scroungecraft','Cobble together improvised equipment from materials at hand.'),f('Skulker','Hide readily in low light.')]),
'Raptor':old(25,'Small',{dex:2},'Common|Birdfolk',[glyph,talons,f('Keen Senses','Perception proficiency.'),f('Woodland Hunter','Hunting and tracking benefits.'),f('Hunter’s Training','Traditional weapon proficiencies.')],{skills:['Perception'],choices:[selection('Raptor heritage',1,['Maran','Mistral'])]}),
'Strig':old(30,'Medium',{str:2},'Common|Birdfolk',[glyph,talons,dark(),f('Patterned Feathers','Camouflage in woodland.')],{choices:[selection('Strig heritage',1,['Stout','Swift'])]}),
'Vulpin':old(30,'Medium',{int:2,cha:1},'Common|Vulpin',[dark(),f('Bite','Natural bite weapon.'),f('Evasive','Intelligence aids evasive saving throws.'),f('Bewitching Guile','Innate enchantment magic.')])
};
const dragons={Black:'Acid',Blue:'Lightning',Green:'Poison',Red:'Fire',White:'Cold',Amethyst:'Force',Crystal:'Radiant',Emerald:'Psychic',Sapphire:'Thunder',Topaz:'Necrotic',Brass:'Fire',Bronze:'Lightning',Copper:'Acid',Gold:'Fire',Silver:'Cold'};
const dragonGroups={Chromatic:['Black','Blue','Green','Red','White'],Gem:['Amethyst','Crystal','Emerald','Sapphire','Topaz'],Metallic:['Brass','Bronze','Copper','Gold','Silver']};
const breath=(group,variant)=>f('Breath Weapon',(group==='Chromatic'?'30-foot line, 5 feet wide':group==='Legacy'?'Area depends on chosen ancestry':'15-foot cone')+'; '+(variant?dragons[variant]+' damage; ':'chosen ancestry determines damage type; ')+(group==='Legacy'?'action, 2d6 (increases at 6/11/16), once per rest.':'replace one Attack action attack, DEX save DC 8+CON+PB, 1d10 (2d10 at 5, 3d10 at 11, 4d10 at 17), half on success, PB uses per long rest.'));
const groupDragon=(group,variant)=>modern(30,'Medium',[breath(group,variant),f('Draconic Resistance',variant?'Resistance to '+dragons[variant].toLowerCase()+'.':'Resistance to chosen ancestry damage type.'),...(group==='Chromatic'?[f('Chromatic Warding','At level 5, action gain immunity to ancestry damage for minute once per long rest.')]:group==='Gem'?[f('Psionic Mind','One-way telepathy within 30 feet.'),f('Gem Flight','At level 5, bonus action gain hover fly speed equal to walking for minute once per long rest.')]:[f('Metallic Breath Weapon','At level 5, once per long rest replace attack with 15-foot cone: CON save incapacitate until next turn, or STR save push 20 feet and knock prone.')])],{choices:variant?[]:[selection('Draconic ancestry',1,dragonGroups[group].map(n=>n+' — '+dragons[n]))]});
const lineageSpell=[[1,'Dancing Lights'],[3,'Faerie Fire'],[5,'Darkness']];
const halfelf=(variant)=>old(30,'Medium',{cha:2},'Common|Elvish',[dark(),fey,...(variant==='Aquatic Elf Descent'?[f('Swim','Swim speed 30 feet.')]:variant==='Drow Descent'?[f('Drow Magic','Dancing Lights, Faerie Fire at 3 and Darkness at 5, once per long rest; CHA.')]:variant==='Moon or Sun Elf Descent'?[f('Elf Heritage','Choose Elf Weapon Training or one Wizard cantrip (INT).')]:variant==='Wood Elf Descent'?[f('Elf Heritage','Choose Elf Weapon Training, Fleet of Foot or Mask of the Wild.')]:[f('Half-Elf Variants','Choose one elf heritage benefit replacing Skill Versatility.')])],{choices:[choose('Two ability increases',2,ab.filter(a=>a!=='cha').map(id=>({id,name:id.toUpperCase(),bonus:1})),'ability'),languageChoice(),...(variant==='Moon or Sun Elf Descent'?[choose('Elf heritage',1,[{id:'weapons',name:'Elf Weapon Training',grants:{proficiencies:weapon('Longsword|Shortsword|Shortbow|Longbow')}},{id:'cantrip',name:'Wizard cantrip',grants:{choices:[spellChoice('Wizard cantrip',1,{classes:['Wizard'],levels:[0]})]}}],'heritage')]:variant==='Wood Elf Descent'?[choose('Elf heritage',1,[{id:'weapons',name:'Elf Weapon Training',grants:{proficiencies:weapon('Longsword|Shortsword|Shortbow|Longbow')}},{id:'fleet',name:'Fleet of Foot',grants:{features:[feature('Fleet of Foot','Walking speed 35 feet.')]}},{id:'mask',name:'Mask of the Wild',grants:{features:[feature('Mask of the Wild','Hide when lightly obscured by natural phenomena.')]}}],'heritage')]:variant?[]:[skillChoice(skills.join('|'),2,'Skill Versatility')])],grantedSpells:variant==='Drow Descent'?lineageSpell:[]});
const tie=(variant)=>old(30,'Medium',variant==='Feral'?{dex:2,int:1}:{cha:2,int:1},'Common|Infernal',[dark(),f('Hellish Resistance','Fire resistance.'),...(variant==='Winged'?[f('Winged','Fly speed 30 feet when not wearing heavy armor.')]:variant==='Devil\'s Tongue'?[f('Devil’s Tongue','Vicious Mockery; Charm Person at 3, Enthrall at 5, free once per long rest.')]:variant==='Hellfire'?[f('Hellfire','Thaumaturgy; Burning Hands at 3 (2nd-level), Darkness at 5 free once per long rest.')]:[f('Infernal Legacy','Thaumaturgy; Hellish Rebuke at 3 (2nd-level), Darkness at 5 free once per long rest.')])],{grantedSpells:variant==='Winged'?[]:variant==="Devil's Tongue"?[[1,'Vicious Mockery'],[3,'Charm Person'],[5,'Enthrall']]:[[1,'Thaumaturgy'],[3,variant==='Hellfire'?'Burning Hands':'Hellish Rebuke'],[5,'Darkness']]});
const dragonmarkTable={
'Mark of Detection Half-Elf':[{wis:2},'Medium',30,'Common|Elvish','Deductive Intuition','Investigation and Insight checks add d4; Detect Magic and Detect Poison and Disease free once per long rest each; See Invisibility at 3.',[[1,'Detect Magic','Detect Poison and Disease'],[3,'See Invisibility']],['Detect Magic|Detect Poison and Disease','Detect Thoughts|Find Traps','Clairvoyance|Nondetection','Arcane Eye|Divination','Legend Lore']],
'Mark of Finding Half-Orc or Human':[{wis:2,con:1},'Medium',30,'Common|Goblin','Hunter’s Intuition','Perception and Survival checks add d4; darkvision 60; Hunter’s Mark and at 3 Locate Object free once per long rest.',[[1,"Hunter's Mark"],[3,'Locate Object']],['Faerie Fire|Longstrider','Locate Animals or Plants|Locate Object','Clairvoyance|Speak with Plants','Divination|Locate Creature','Commune with Nature']],
'Mark of Handling Human':[{wis:2},'Medium',30,'Common','Wild Intuition','Animal Handling and Nature checks add d4; Animal Friendship, Speak with Animals free once per long rest; at 3 can target INT 3 or lower monstrosities.',spell('Animal Friendship','Speak with Animals'),['Animal Friendship|Speak with Animals','Beast Sense|Calm Emotions','Beacon of Hope|Conjure Animals','Aura of Life|Dominate Beast','Awaken']],
'Mark of Healing Halfling':[{dex:2,wis:1},'Small',25,'Common|Halfling','Medical Intuition','Medicine and herbalism kit checks add d4; Cure Wounds and at 3 Lesser Restoration free once per long rest.',[[1,'Cure Wounds'],[3,'Lesser Restoration']],['Cure Wounds|Healing Word','Lesser Restoration|Prayer of Healing','Aura of Vitality|Mass Healing Word','Aura of Purity|Aura of Life','Greater Restoration']],
'Mark of Hospitality Halfling':[{dex:2,cha:1},'Small',25,'Common|Halfling','Ever Hospitable','Persuasion and brewer/cook tool checks add d4; Prestidigitation; Purify Food and Drink and Unseen Servant once per long rest each.',spell('Prestidigitation','Purify Food and Drink','Unseen Servant'),['Goodberry|Sleep','Aid|Calm Emotions','Create Food and Water|Leomund’s Tiny Hut','Aura of Purity|Mordenkainen’s Private Sanctum','Hallow']],
'Mark of Making Human':[{int:2},'Medium',30,'Common','Artisan’s Intuition','Arcana and artisan tool checks add d4; Mending cantrip; Magic Weapon once per long rest for hour without concentration.',spell('Mending','Magic Weapon'),['Identify|Tenser’s Floating Disk','Continual Flame|Magic Weapon','Conjure Barrage|Elemental Weapon','Fabricate|Stone Shape','Creation']],
'Mark of Passage Human':[{dex:2},'Medium',35,'Common','Intuitive Motion','Acrobatics and land vehicle checks add d4; Misty Step once per long rest.',spell('Misty Step'),['Expeditious Retreat|Jump','Misty Step|Pass without Trace','Blink|Phantom Steed','Dimension Door|Freedom of Movement','Teleportation Circle']],
'Mark of Scribing Gnome':[{int:2,cha:1},'Small',25,'Common|Gnomish','Gifted Scribe','History and calligrapher tools checks add d4; Message; Comprehend Languages and at 3 Magic Mouth once per long rest each.',[[1,'Message','Comprehend Languages'],[3,'Magic Mouth']],['Comprehend Languages|Illusory Script','Animal Messenger|Silence','Sending|Tongues','Arcane Eye|Confusion','Dream']],
'Mark of Sentinel Human':[{con:2,wis:1},'Medium',30,'Common','Sentinel’s Intuition','Insight and Perception checks add d4; Shield once per long rest; reaction swap with nearby ally when hit to take hit instead once per long rest.',spell('Shield'),['Compelled Duel|Shield of Faith','Warding Bond|Zone of Truth','Counterspell|Protection from Energy','Death Ward|Guardian of Faith','Bigby’s Hand']],
'Mark of Shadow Elf':[{dex:2,cha:1},'Medium',30,'Common|Elvish','Cunning Intuition','Performance and Stealth checks add d4; Minor Illusion and Invisibility at 3 once per long rest.',[[1,'Minor Illusion'],[3,'Invisibility']],['Disguise Self|Silent Image','Darkness|Pass without Trace','Clairvoyance|Major Image','Greater Invisibility|Hallucinatory Terrain','Mislead']],
'Mark of Storm Half-Elf':[{cha:2,dex:1},'Medium',30,'Common|Elvish','Windwright’s Intuition','Acrobatics and navigator tools checks add d4; lightning resistance; Gust and Gust of Wind at 3 once per long rest.',[[1,'Gust'],[3,'Gust of Wind']],['Feather Fall|Fog Cloud','Gust of Wind|Levitate','Sleet Storm|Wind Wall','Conjure Minor Elementals|Control Water','Conjure Elemental']],
'Mark of Warding Dwarf':[{con:2,int:1},'Medium',25,'Common|Dwarvish','Warder’s Intuition','Investigation and thieves’ tools checks add d4; Alarm, Mage Armor and Arcane Lock at 3 once per long rest each.',[[1,'Alarm','Mage Armor'],[3,'Arcane Lock']],['Alarm|Armor of Agathys','Arcane Lock|Knock','Glyph of Warding|Magic Circle','Leomund’s Secret Chest|Mordenkainen’s Faithful Hound','Antilife Shell']]
};
function marked(name){
 const a=dragonmarkTable[name];if(!a)return null;
 const [bon,size,speed,ls,t,d,grantedSpells,expanded]=a;
 const traits=[f(t,d)];
 if(name.includes('Halfling'))traits.push(...halfling);
 if(name.includes('Half-Elf'))traits.push(dark(),fey);
 if(name.includes('Elf')&&!name.includes('Half-Elf'))traits.push(...elfBase);
 if(name.includes('Gnome'))traits.push(dark(),f('Gnome Cunning','Advantage INT/WIS/CHA saves against magic.'));
 if(name.includes('Dwarf'))traits.push(...dwarf);
 const choices=[];if(Object.values(bon).reduce((x,y)=>x+y,0)===2)choices.push(ability(ab.filter(x=>!bon[x]).join(' ')));
 if(name==='Mark of Making Human')choices.push(toolChoice(artisan));
 if(name==='Mark of Finding Half-Orc or Human')traits.push(dark());
 if(name==='Mark of Shadow Elf')return old(speed,size,bon,ls,traits,{skills:['Perception'],grantedSpells,accessSpellLevels:expanded.map((s,i)=>[i+1,...list(s)]),choices});
 if(name==='Mark of Warding Dwarf')choices.push(toolChoice(["Smith's Tools","Brewer's Supplies","Mason's Tools"]));
 if(name.endsWith('Human')&&!name.includes('Half-Orc'))choices.push(languageChoice());
 return old(speed,size,bon,ls,traits,{grantedSpells,accessSpellLevels:expanded.map((s,i)=>[i+1,...list(s)]),choices,profs:name==='Mark of Warding Dwarf'?weapon('Battleaxe|Handaxe|Light Hammer|Warhammer'):[]});
}
export function extraRace(r){
 if(r.builder||r.edition!=='2014')return r;
 const n=r.name;let x=races[n]||marked(n);
 if(!x&&r.source.includes('Fizban'))for(const [g,variants] of Object.entries(dragonGroups))if(n===g+' Dragonborn'||variants.includes(n)){x=groupDragon(g,variants.includes(n)?n:null);break;}
 if(n==='Half-Elf (Sword Coast Variants)')x=halfelf(null);
 if(['Aquatic Elf Descent','Drow Descent','Moon or Sun Elf Descent','Wood Elf Descent'].includes(n))x=halfelf(n);
 if(n==='Tiefling (Sword Coast Variants)')x=tie(null);
 if(["Devil's Tongue",'Feral','Hellfire','Winged'].includes(n))x=tie(n);
 if(!x)return r;
 const choices=[...(x.choices||[])];
 if(x.flex){choices.unshift(flexASI());choices.push(languageChoice(1,languages.filter(l=>l!=='Common')));}
 if(x.size==='Small or Medium')choices.push(selection('Size',1,['Small','Medium']));
 if(['Ravenite Dragonborn','Draconblood Dragonborn'].includes(n)){choices.push(selection('Draconic ancestry',1,Object.entries(dragons).filter(([d])=>dragonGroups.Chromatic.includes(d)||dragonGroups.Metallic.includes(d)).map(([d,t])=>d+' — '+t)));x={...x,traits:x.traits.filter(t=>t[0]!=='Draconic Ancestry').concat([breath('Legacy')])};}
 const rows=x.accessSpellLevels||[];
 return {...r,details:['Size: '+x.size,'Walking speed: '+x.speed+' feet'],builder:{partial:true,speed:x.speed,size:x.size,bonuses:x.bonuses||{},languages:(x.languages||[]).map(lang),proficiencies:[...(x.skills||[]).map(skill),...(x.profs||[])],choices,grantedSpells:x.grantedSpells||[],accessSpellLevels:rows,features:[...x.traits.map(([n,d])=>feature(n,d)),...(rows.length?[feature('Spells of the Mark',rows.map(([l,...names])=>'Level '+l+': '+names.join(', ')).join('; '))]:[])]}};
}
// Source-verified Humblewood ancestry choices and traits.
const heritage=(label,opts)=>choose(label,1,opts.map(([name,bonuses,traits,ss=[]])=>({id:slug(name),name,grants:{bonuses,features:traits.map(([n,d])=>feature(n,d)),proficiencies:ss.map(skill)}})),'heritage');
Object.assign(races.Cervan,{languages:['Birdfolk','Cervan (spoken)'],traits:[f('Practical','Choose Athletics, Medicine, Nature or Survival proficiency.'),f('Surge of Vigor','When an attack deals more than half your current HP in damage, immediately heal d12+CON even if reduced to 0; once per long rest.')],choices:[skillChoice('Athletics|Medicine|Nature|Survival'),heritage('Cervan heritage',[['Grove cervan',{dex:1},[f('Swift','Walking speed 35 feet.'),f('Standing Leap','Long jump 30 feet and high jump 15 feet without run-up.'),f('Nimble Step','Opportunity attacks against you have disadvantage.')]],['Pronghorn cervan',{str:1},[f('Robust Build','Double carrying, pushing, dragging and lifting.'),f('Antlers','d6+STR piercing unarmed strike. Approach 20 feet straight and bonus action charge for extra d6; eligible target STR save vs 8+PB+STR or pushed 10 feet.')]]])]});
Object.assign(races.Gallus,{languages:['Birdfolk','Auran (understood)'],profs:[prof('Simple Weapons')],traits:[f('Glide','Reaction on falling: descend at 60 feet per round without fall damage. If falling at least 10 feet, glide up to walking speed in one direction without rising. No heavy weapon, shield, heavy armor or encumbrance.'),f('Wing Flap','Bonus action ascend half walking speed; combine with jump but not glide.'),f('Communal','History checks on your people, culture or community use double PB.'),f('Militia Training','Simple weapons proficiency.'),f('Of the People','Choose brewer, carpenter or smith tools.')],choices:[toolChoice(["Brewer's Supplies","Carpenter's Tools","Smith's Tools"]),heritage('Gallus heritage',[['Bright gallus',{cha:1},[f('Inspiring','Action grant ally who sees/hears you d4 to next check, attack or save.')],['Insight']],['Huden gallus',{dex:1},[f('Seedspeech','Communicate simple ideas with living plants through speech and touch.')],['Nature']]])]});
Object.assign(races.Hedge,{languages:['Birdfolk','Hedge'],traits:[f('Natural Burrowers','Burrow 15 feet through soil, not harder material.'),f('Spiny Quills','Cannot wear armor; base AC 14+DEX, shield allowed if proficient.'),f('Curl Up','Action curl up: base AC 19 without DEX, shield allowed, no move/attack/somatic spells. Melee misses deal 2d4 piercing to attacker; hit knocks you prone at end of turn; may uncurl on your turn.'),f('Forest Magic','Druidcraft and Animal Messenger (level 2) once per short or long rest, CHA.'),f('Speak With Bugs','Communicate simple ideas with insect-like beasts of any size.')],grantedSpells:spell('Druidcraft','Animal Messenger')});
Object.assign(races.Mapach,{languages:['Birdfolk','Mapach'],profs:[tool("Tinker's Tools")],traits:[dark(),f('Expert Climbers','Climb speed 20 feet.'),poison,f('Scroungecraft','Tinker’s tools proficiency; spend 10 minutes to make makeshift tool or adventuring gear worth 30 GP or less from available materials. One-use tools/items break on use; others last hour. With materials, spend 8 hours to make permanent or repair.'),f('Skulker','Advantage on Stealth in dim light/darkness.')]});
// Additional selections for previously existing feat records. Keep old choice indices.
const weapons=list('Club|Dagger|Greatclub|Handaxe|Javelin|Light Hammer|Mace|Quarterstaff|Sickle|Spear|Light Crossbow|Dart|Shortbow|Sling|Battleaxe|Flail|Glaive|Greataxe|Greatsword|Halberd|Lance|Longsword|Maul|Morningstar|Pike|Rapier|Scimitar|Shortsword|Trident|War Pick|Warhammer|Whip|Hand Crossbow|Heavy Crossbow|Longbow|Net');
const weaponOptions=weapons.map((name,i)=>({name,id:'weapon-'+slug(name),martial:i>=14}));
const classChoice=(classes,filter,ritual=false)=>choose('Magic Initiate class',1,classes.map(name=>({name,id:slug(name),grants:{choices:[spellChoice(ritual?'Ritual spells':'Cantrips',2,{classes:[name],levels:[ritual?1:0],...(ritual?{ritual:true}:{})}),...(!ritual?[spellChoice('Level 1 spell',1,{classes:[name],levels:[1],...filter})]:[])]}})),'heritage');
export function enhanceFeatChoices(r){
 if(!r.builder||r.category!=='feats')return r;
 const b={...r.builder},choices=[...(b.choices||[])],g=[...(b.grantedSpells||[])];const n=r.name,rev=r.edition==='2024';
 const add=c=>{if(!choices.some(x=>x.label===c.label))choices.push(c);};
 const grant=(...names)=>{for(const name of names)if(!g.some(x=>x.includes(name)))g.push([1,name]);};
 if(n==='Magic Initiate'){add(classChoice(rev?['Cleric','Druid','Wizard']:['Bard','Cleric','Druid','Sorcerer','Warlock','Wizard']));if(rev)add(selection('Spellcasting ability',1,['Intelligence','Wisdom','Charisma']));}
 if(n==='Artificer Initiate'){add(spellChoice('Artificer cantrip',1,{classes:['Artificer'],levels:[0]}));add(spellChoice('Artificer spell',1,{classes:['Artificer'],levels:[1]}));}
 if(n==='Fey Touched'){grant('Misty Step');add(spellChoice('Fey spell',1,{levels:[1],schools:['Divination','Enchantment']}));}
 if(n==='Shadow Touched'){grant('Invisibility');add(spellChoice('Shadow spell',1,{levels:[1],schools:['Illusion','Necromancy']}));}
 if(n==='Telekinetic')grant('Mage Hand');
 if(n==='Telepathic')grant('Detect Thoughts');
 if(!rev&&n==='Ritual Caster')add({...classChoice(['Bard','Cleric','Druid','Sorcerer','Warlock','Wizard'],{},true),label:'Ritual Caster class'});
 if(!rev&&n==='Spell Sniper')add(spellChoice('Attack cantrip',1,{levels:[0],attack:true,classes:['Bard','Cleric','Druid','Sorcerer','Warlock','Wizard']}));
 if(n==='Weapon Master')add(choose(rev?'Mastery weapon':'Weapon proficiencies',rev?1:4,weaponOptions,rev?'weapon-mastery':'proficiency'));
 if(n==='Martial Adept')add(selection('Maneuvers',2,list('Ambush|Bait and Switch|Brace|Commander’s Strike|Commanding Presence|Disarming Attack|Distracting Strike|Evasive Footwork|Feinting Attack|Goading Attack|Grappling Strike|Lunging Attack|Maneuvering Attack|Menacing Attack|Parry|Precision Attack|Pushing Attack|Quick Toss|Rally|Riposte|Sweeping Attack|Tactical Assessment|Trip Attack')));
 if(n==='Metamagic Adept')add(selection('Metamagic',2,list('Careful Spell|Distant Spell|Empowered Spell|Extended Spell|Heightened Spell|Quickened Spell|Seeking Spell|Subtle Spell|Transmuted Spell|Twinned Spell')));
 if(n==='Fighting Initiate')add(selection('Fighting Style',1,list('Archery|Blind Fighting|Defense|Dueling|Great Weapon Fighting|Interception|Protection|Superior Technique|Thrown Weapon Fighting|Two-Weapon Fighting|Unarmed Fighting')));
 if(n==='Cartomancer')grant('Prestidigitation');
 return {...r,builder:{...b,choices,grantedSpells:g}};
}
