import {extraBackground,extraFeat,extraRace,enhanceFeatChoices} from './option-wave41.mjs';
import {enrichExtraSubclass} from './subclass-expansion.mjs';
// Small original mechanical summaries and structured grants for options missing
// machine-readable rules. Existing open/licensed and local-pack records take priority.
const slug=s=>s.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const skill=s=>({id:'skill-'+slug(s),name:'Skill: '+s});
const tool=s=>({id:'tool-'+slug(s),name:'Tool: '+s});
const prof=s=>({id:slug(s),name:s});
const langs=['Common','Dwarvish','Elvish','Giant','Gnomish','Goblin','Halfling','Orc','Abyssal','Celestial','Draconic','Deep Speech','Infernal','Primordial','Sylvan','Undercommon'].map(s=>({id:slug(s),name:s}));
const skills=['Acrobatics','Animal Handling','Arcana','Athletics','Deception','History','Insight','Intimidation','Investigation','Medicine','Nature','Perception','Performance','Persuasion','Religion','Sleight of Hand','Stealth','Survival'];
const artisan=["Alchemist's Supplies","Brewer's Supplies","Calligrapher's Supplies","Carpenter's Tools","Cartographer's Tools","Cobbler's Tools","Cook's Utensils","Glassblower's Tools","Jeweler's Tools","Leatherworker's Tools","Mason's Tools","Painter's Supplies","Potter's Tools","Smith's Tools","Tinker's Tools","Weaver's Tools","Woodcarver's Tools"];
const games=['Dice Set','Dragonchess Set','Playing Card Set','Three-Dragon Ante Set'];
const instruments=['Bagpipes','Drum','Dulcimer','Flute','Horn','Lute','Lyre','Pan Flute','Shawm','Viol'];
const choose=(label,n,options,type='proficiency',level=1)=>({label,choose:n,type,options,level});
const features=(name,...details)=>({name,level:1,details});
const bg14={
 'Charlatan':[['Deception','Sleight of Hand'],["Disguise Kit","Forgery Kit"],[], 'False Identity','Maintain an established alternate identity, including appropriate documentation and contacts.'],
 'Criminal / Spy':[['Deception','Stealth'],["Thieves' Tools"],[choose('Gaming set',1,games.map(tool))],'Criminal Contact','Use a trusted connection to pass messages through the criminal network.'],
 'Entertainer':[['Acrobatics','Performance'],['Disguise Kit'],[choose('Musical instrument',1,instruments.map(tool))],'By Popular Demand','Find venues to perform and receive modest hospitality in exchange.'],
 'Gladiator':[['Acrobatics','Performance'],['Disguise Kit'],[choose('Musical instrument',1,instruments.map(tool))],'By Popular Demand','Find a venue for public combat performances and earn hospitality through entertainment.'],
 'Folk Hero':[['Animal Handling','Survival'],['Vehicles (Land)'],[choose('Artisan’s tools',1,artisan.map(tool))],'Rustic Hospitality','Common folk may shelter you and help you evade danger when their own safety is not threatened.'],
 'Guild Artisan / Guild Merchant':[['Insight','Persuasion'],[],[choose('Artisan’s tools',1,artisan.map(tool)),choose('Language',1,langs,'language')],'Guild Membership','Guild support includes professional contacts and assistance in appropriate circumstances; membership dues apply.'],
 'Hermit':[['Medicine','Religion'],['Herbalism Kit'],[choose('Language',1,langs,'language')],'Discovery','Work with the DM to define an important discovery from your isolation.'],
 'Noble':[['History','Persuasion'],[],[choose('Gaming set',1,games.map(tool)),choose('Language',1,langs,'language')],'Position of Privilege','Your social standing gives you access to noble society and audiences with local nobility.'],
 'Knight':[['History','Persuasion'],[],[choose('Gaming set',1,games.map(tool)),choose('Language',1,langs,'language')],'Retainers','Three loyal commoner attendants can perform ordinary personal services, but do not follow you into danger.'],
 'Outlander':[['Athletics','Survival'],[],[choose('Musical instrument',1,instruments.map(tool)),choose('Language',1,langs,'language')],'Wanderer','Remember terrain and geography and obtain food and water for yourself and up to five companions when the surroundings support it.'],
 'Sage':[['Arcana','History'],[],[choose('Languages',2,langs,'language')],'Researcher','If you lack a piece of lore, you generally know where or from whom you can find it, subject to the DM.'],
 'Sailor':[['Athletics','Perception'],["Navigator's Tools",'Vehicles (Water)'],[],'Ship’s Passage','Arrange passage aboard a ship for yourself and companions when practical, normally helping the crew.'],
 'Pirate':[['Athletics','Perception'],["Navigator's Tools",'Vehicles (Water)'],[],'Bad Reputation','Your intimidating reputation lets you get away with minor offences where people are afraid to confront you.'],
 'Soldier':[['Athletics','Intimidation'],['Vehicles (Land)'],[choose('Gaming set',1,games.map(tool))],'Military Rank','Use former rank to draw on military contacts, recognition and limited assistance.'],
 'Urchin':[['Sleight of Hand','Stealth'],['Disguise Kit',"Thieves' Tools"],[],'City Secrets','Outside combat, travel through cities with companions you lead at twice the usual pace by using hidden routes.'],
 'Athlete':[['Acrobatics','Athletics'],['Vehicles (Land)'],[choose('Language',1,langs,'language')],'Echoes of Victory','Athletic reputation can earn recognition and access to contests or admirers.'],
 'Clan Crafter':[['History','Insight'],[],[choose('Artisan’s tools',1,artisan.map(tool)),choose('Language',1,langs.filter(l=>l.id==='dwarvish'),'language')],'Respect of the Stout Folk','Dwarves may offer hospitality and access to craft communities.'],
 'Courtier':[['Insight','Persuasion'],[],[choose('Languages',2,langs,'language')],'Court Functionary','Navigate political bureaucracy and locate helpful officials or contacts.'],
 'Far Traveler':[['Insight','Perception'],[],[choose('Instrument or gaming set',1,[...instruments,...games].map(tool)),choose('Language',1,langs,'language')],'All Eyes on You','Your foreign origin attracts attention and can lead to social or political introductions.'],
 'Faction Agent':[['Insight'],[],[choose('Additional skill',1,skills.filter(s=>s!=='Insight').map(skill)),choose('Languages',2,langs,'language')],'Safe Haven','Your faction can provide discreet shelter and support.'],
 'Mercenary Veteran':[['Athletics','Persuasion'],['Vehicles (Land)'],[choose('Gaming set',1,games.map(tool))],'Mercenary Life','Know mercenary companies and where to find mercenary work.'],
 'Waterdhavian Noble':[['History','Persuasion'],[],[choose('Gaming set or instrument',1,[...games,...instruments].map(tool)),choose('Language',1,langs,'language')],'Kept in Style','Your family connections can cover appropriate lifestyle expenses in Waterdeep.'],
 'Uthgardt Tribe Member':[['Athletics','Survival'],[],[choose('Instrument or artisan tools',1,[...instruments,...artisan].map(tool)),choose('Language',1,langs,'language')],'Uthgardt Heritage','Know tribal territories and customs and may find assistance from your people.'],
 'Urban Bounty Hunter':[[],[],[choose('Skills',2,['Deception','Insight','Persuasion','Stealth'].map(skill)),choose('Tools',2,[...games,...instruments,"Thieves' Tools"].map(tool))],'Ear to the Ground','Keep contacts in the urban underworld who provide leads on targets.'],
 'Knight of the Order':[['Persuasion'],[],[choose('Knowledge skill',1,['Arcana','History','Nature','Religion'].map(skill)),choose('Gaming set or instrument',1,[...games,...instruments].map(tool)),choose('Language',1,langs,'language')],'Knightly Regard','Members and allies of your order may give aid and hospitality.'],
 'Cloistered Scholar':[['History'],[],[choose('Knowledge skill',1,['Arcana','Nature','Religion'].map(skill)),choose('Languages',2,langs,'language')],'Library Access','Your scholarly institution gives you access to its resources and contacts.'],
 'Faceless':[['Deception','Intimidation'],['Disguise Kit'],[choose('Language',1,langs,'language')],'Dual Personalities','Maintain a separate persona; others generally do not connect your identities without evidence.'],
 'Gambler':[['Deception','Insight'],[],[choose('Gaming set',1,games.map(tool)),choose('Language',1,langs,'language')],'Never Tell Me the Odds','Assess the likelihood of uncertain outcomes with DM guidance.'],
 'Investigator': [[],['Disguise Kit',"Thieves' Tools"],[choose('Skills',2,['Insight','Investigation','Perception'].map(skill))],'Official Inquiry','Your investigative experience helps you gain access to information and relevant authorities.'],
 'Astral Drifter':[['Insight','Religion'],[],[choose('Languages',2,langs,'language')],'Divine Contact','Gain Magic Initiate (Cleric) and an encounter with a deity as defined with the DM.'],
 'Wildspacer':[['Athletics','Survival'],["Navigator's Tools",'Vehicles (Space)'],[],'Wildspace Adaptation','Gain the Tough feat and adapt to weightlessness.']
};
// Revised backgrounds: ability options, two skills, tool, and origin feat.
const bg24={
 Acolyte:['int wis cha','Insight|Religion',"Calligrapher's Supplies",'Magic Initiate','Cleric'],
 Artisan:['str dex int','Investigation|Persuasion','artisan','Crafter'],
 Charlatan:['dex con cha','Deception|Sleight of Hand','Forgery Kit','Skilled'],
 Criminal:['dex con int','Sleight of Hand|Stealth',"Thieves' Tools",'Alert'],
 Entertainer:['str dex cha','Acrobatics|Performance','instrument','Musician'],
 Farmer:['str con wis','Animal Handling|Nature',"Carpenter's Tools",'Tough'],
 Guard:['str int wis','Athletics|Perception','game','Alert'],
 Guide:['dex con wis','Stealth|Survival',"Cartographer's Tools",'Magic Initiate','Druid'],
 Hermit:['con wis cha','Medicine|Religion','Herbalism Kit','Healer'],
 Merchant:['con int cha','Animal Handling|Persuasion',"Navigator's Tools",'Lucky'],
 Noble:['str int cha','History|Persuasion','game','Skilled'],
 Sage:['con int wis','Arcana|History',"Calligrapher's Supplies",'Magic Initiate','Wizard'],
 Sailor:['str dex wis','Acrobatics|Perception',"Navigator's Tools",'Tavern Brawler'],
 Scribe:['dex int wis','Investigation|Perception',"Calligrapher's Supplies",'Skilled'],
 Soldier:['str dex con','Athletics|Intimidation','game','Savage Attacker'],
 Wayfarer:['dex wis cha','Insight|Stealth',"Thieves' Tools",'Lucky']
};
const asis=abilities=>{const a=abilities.split(' '),opts=[];for(const x of a)for(const y of a)if(x!==y)opts.push({id:x+'2-'+y+'1',name:x.toUpperCase()+' +2, '+y.toUpperCase()+' +1',bonuses:{[x]:2,[y]:1}});return [...opts,{id:'all',name:'+1 to each',bonuses:Object.fromEntries(a.map(x=>[x,1]))}];};
function background(r){
 if(r.edition==='2014'&&!r.builder&&bg14[r.name]){
  const [ss,ts,choices,name,desc]=bg14[r.name];const b={proficiencies:[...ss.map(skill),...ts.map(tool)],choices,features:[features(name,desc)]};
  if(r.name==='Astral Drifter'){b.originFeat='Magic Initiate';b.originFeatNote='Cleric';b.partial=true;}
  if(r.name==='Wildspacer')b.originFeat='Tough';
  // This racial requirement and setting-specific variants are not enforced by the builder.
  if(['Clan Crafter','Faction Agent','Guild Artisan / Guild Merchant'].includes(r.name))b.partial=true;
  return {...r,details:[name+': '+desc],builder:b};
 }
 if(r.edition==='2024'&&bg24[r.name]){
  const [a,ss,t,feat,note]=bg24[r.name],types={artisan,instrument:instruments,game:games};
  const b=r.builder||{proficiencies:ss.split('|').map(skill),choices:[choose('Background ability improvements',1,asis(a),'asi')],features:[],originFeat:feat};
  // Preserve existing ASI keys and add the previously absent tool group.
  const choices=[...(b.choices||[])],proficiencies=[...(b.proficiencies||[])];
  if(types[t]&&!choices.some(x=>x.label==='Tool proficiency'))choices.push(choose('Tool proficiency',1,types[t].map(tool)));
  else if(!types[t]&&!proficiencies.some(x=>slug(x.name.replace(/^Tool: /,''))===slug(t)))proficiencies.push(tool(t));
  return {...r,details:r.builder?r.details:['Skills: '+ss.replace('|',', '),'Ability scores: '+a.toUpperCase().replaceAll(' ', ', '),'Origin feat: '+feat+(note?' ('+note+')':'')],builder:{...b,proficiencies,choices,originFeat:feat,originFeatNote:note||''}};
 }
 return r;
}

// Feat descriptions are concise, independent summaries, not a substitute for the books.
// The prerequisite fields are evaluated by the creation engine.
const f14={
 Actor:['CHA +1; advantage on Deception and Performance checks to impersonate others. Mimic speech and creature sounds after listening for a minute.','cha'],
 Alert:['+5 initiative; cannot be surprised while conscious; unseen attackers do not gain advantage solely for being unseen.'],
 Athlete:['STR or DEX +1; stand from prone for 5 feet, climb without extra movement, and need only a 5-foot run-up for running jumps.','str dex'],
 Charger:['After taking Dash, use a bonus action for a melee attack or shove; a straight 10-foot approach adds damage or push distance.'],
 Chef:['CON or WIS +1; cooks’ tools proficiency; prepare restorative food during rests and treats that grant temporary HP.','con wis'],
 'Crossbow Expert':['Ignore loading on proficient crossbows; nearby enemies do not impose disadvantage on ranged attacks; eligible one-handed attacks enable a hand-crossbow bonus attack.'],
 Crusher:['STR or CON +1; once per turn on bludgeoning hit, move an eligible target 5 feet; bludgeoning critical hits grant advantage against the target until your next turn.','str con'],
 'Defensive Duelist':['When hit by a melee attack while wielding a proficient finesse weapon, use your reaction to add proficiency bonus to AC against that attack.',null,{anyStats:{dex:13}}],
 'Dual Wielder':['+1 AC while wielding separate melee weapons; two-weapon fighting can use non-light one-handed melee weapons; draw or stow two weapons together.'],
 'Dungeon Delver':['Advantage to detect secret doors and resist traps; resist trap damage and travel at normal pace while searching.'],
 Durable:['CON +1; when spending Hit Dice, regain at least twice your CON modifier in HP (minimum 2).','con'],
 'Eldritch Adept':['Learn one warlock invocation; invocation prerequisites restrict which characters may select it.',null,{spellcasting:true}],
 'Elemental Adept':['Choose acid, cold, fire, lightning or thunder; spells ignore resistance to that type and treat damage dice that roll 1 as 2.',null,{spellcasting:true}],
 'Fey Touched':['INT, WIS or CHA +1; learn Misty Step and one level-1 divination or enchantment spell. Each can be cast once freely per long rest and with suitable slots.','int wis cha'],
 'Fighting Initiate':['Learn a fighter fighting style; replace it when gaining an ASI level.',null,{proficiency:'martial-weapons'}],
 'Great Weapon Master':['Melee critical hits or kills can enable a bonus melee attack; proficient heavy melee weapons may trade −5 accuracy for +10 damage.'],
 Healer:['A healer’s kit can stabilize and restore 1 HP, or restore 1d6+4 plus target maximum Hit Dice once per target per short or long rest.'],
 'Heavily Armored':['STR +1 and heavy armour proficiency.','str',{proficiency:'medium-armor'}],
 'Heavy Armor Master':['STR +1; while wearing heavy armour, reduce nonmagical bludgeoning, piercing and slashing damage by 3.','str',{proficiency:'heavy-armor'}],
 'Inspiring Leader':['After a 10-minute speech, grant up to six creatures temporary HP equal to your level plus CHA modifier, once per creature per rest.',null,{anyStats:{cha:13}}],
 'Keen Mind':['INT +1; reliably recall recent information, know north, and know time until sunrise or sunset.','int'],
 'Lightly Armored':['STR or DEX +1 and light armour proficiency.','str dex'],
 Linguist:['INT +1; learn three languages and create ciphers.','int'],
 Lucky:['Three luck points per long rest alter your attack rolls, ability checks, saves or incoming attack rolls.'],
 'Mage Slayer':['React to nearby spellcasting with a melee attack; impose disadvantage on concentration saves from your damage; advantage on saves versus nearby casters’ spells.'],
 'Magic Initiate':['Choose Bard, Cleric, Druid, Sorcerer, Warlock or Wizard; learn two cantrips and a level-1 spell from that list, with one free casting of the latter per long rest.'],
 'Martial Adept':['Learn two Battle Master maneuvers and gain one d6 superiority die, recovered on a short or long rest.'],
 'Medium Armor Master':['Medium armour imposes no Stealth disadvantage and can allow up to +3 DEX to AC.',null,{proficiency:'medium-armor'}],
 'Metamagic Adept':['Learn two Metamagic options and gain two sorcery points usable only for Metamagic, recovered on a long rest.',null,{spellcasting:true}],
 Mobile:['Speed increases by 10 feet; Dash ignores difficult terrain; a creature you make a melee attack against cannot make opportunity attacks against you that turn.'],
 'Moderately Armored':['STR or DEX +1; medium armour and shield proficiency.','str dex',{proficiency:'light-armor'}],
 'Mounted Combatant':['Advantage on qualifying melee attacks while mounted; redirect attacks from mount to rider; improve mount’s damage outcome on Dexterity saves.'],
 Observant:['INT or WIS +1; read lips when you understand the language; +5 passive Perception and passive Investigation.','int wis'],
 Piercer:['STR or DEX +1; once per turn reroll one piercing damage die; add one piercing damage die on a critical hit.','str dex'],
 Poisoner:['Ignore poison resistance when dealing poison damage; faster application; craft potent poison with materials and proficiency bonus.'],
 'Polearm Master':['Bonus-action d4 attack with eligible polearms after attacking; opportunity attacks when enemies enter eligible weapon reach.'],
 Resilient:['Choose one ability, increase it by 1 and gain proficiency in its saving throws.','str dex con int wis cha'],
 'Ritual Caster':['Choose an eligible spellcasting class; gain a ritual book with two level-1 rituals and add further eligible rituals by copying.',null,{anyStats:{int:13,wis:13}}],
 'Savage Attacker':['Once per turn, reroll melee weapon damage dice and choose either result.'],
 Sentinel:['Opportunity attacks set speed to zero; Disengage does not prevent your opportunity attacks; react to attacks against nearby allies.'],
 'Shadow Touched':['INT, WIS or CHA +1; learn Invisibility and a level-1 illusion or necromancy spell, each with one free casting per long rest and slot casting.','int wis cha'],
 Sharpshooter:['Ignore long-range disadvantage and half/three-quarters cover for ranged weapons; proficient ranged weapon attacks may trade −5 accuracy for +10 damage.'],
 'Shield Master':['Eligible Attack action permits a bonus shield shove; add shield AC bonus to qualifying single-target DEX saves; react to take no damage on a successful half-damage DEX save.'],
 'Skill Expert':['Increase one ability by 1; gain one skill proficiency and expertise in a proficient skill.','str dex con int wis cha'],
 Skilled:['Gain proficiency in any three skills or tools.'],
 Skulker:['Hide when lightly obscured; a missed ranged attack does not reveal your hiding place; dim light does not impose disadvantage on visual Perception checks.',null,{anyStats:{dex:13}}],
 Slasher:['STR or DEX +1; once per turn on slashing hit reduce target speed by 10 feet; critical hits impose disadvantage on target attacks until your next turn.','str dex'],
 'Spell Sniper':['Double range on attack-roll spells, ignore half and three-quarters cover, and learn an attack-roll cantrip from an eligible class.',null,{spellcasting:true}],
 'Tavern Brawler':['STR or CON +1; proficiency with improvised weapons; unarmed damage d4; hit with unarmed or improvised weapon to attempt a bonus-action grapple.','str con'],
 Tough:['Maximum HP increases by twice your current level and by 2 per additional level.'],
 'War Caster':['Advantage on concentration saves caused by damage; perform somatic components with hands occupied; cast a qualifying single-target spell instead of an opportunity attack.',null,{spellcasting:true}],
 'Weapon Master':['STR or DEX +1; gain proficiency with four simple or martial weapons.','str dex'],
 'Artificer Initiate':['Learn one artificer cantrip and level-1 spell, with one free level-1 casting per long rest; gain artisan tool proficiency and use it as spell focus.'],
 'Cartomancer':['Use a card deck as spellcasting focus, learn Prestidigitation, and prepare a hidden-card spell for bonus-action casting subject to its restrictions.',null,{spellcasting:true,minimum_level:4}]
};
const origin24={
 Alert:'Add proficiency bonus to initiative; after rolling initiative, optionally swap yours with a willing ally’s.',
 Crafter:'Gain three artisan tool proficiencies, a discount on mundane purchases, and temporary crafted objects after a long rest.',
 Healer:'Use a healer’s kit and a target Hit Die to restore HP; reroll 1s on healing dice.',
 Lucky:'Gain proficiency-bonus Luck Points per long rest; use them to gain advantage or impose disadvantage on an incoming attack.',
 'Magic Initiate':'Choose Cleric, Druid or Wizard magic: two cantrips and one level-1 spell, always prepared, with one free casting per long rest.',
 Musician:'Three instrument proficiencies; after a rest, grant Heroic Inspiration to up to proficiency-bonus allies who hear a performance.',
 'Savage Attacker':'Once per turn on a weapon hit, roll weapon damage dice twice and use either result.',
 Skilled:'Gain any three skill or tool proficiencies; this feat can be taken repeatedly.',
 'Tavern Brawler':'Enhanced unarmed strikes, reroll unarmed damage dice of 1, improvised weapon proficiency, and a limited 5-foot push on an unarmed hit.',
 Tough:'Maximum HP increases by twice your level, plus 2 per level gained afterward.'
};
const featGroups=(n,edition)=>{
 const anyTool=[...artisan,...games,...instruments,'Disguise Kit','Forgery Kit','Herbalism Kit',"Navigator's Tools",'Poisoner’s Kit',"Thieves' Tools"].map(tool);
 if(n==='Skilled')return [choose('Skill or tool proficiencies',3,[...skills.map(skill),...anyTool])];
 if(n==='Skill Expert')return [choose('Skill proficiency',1,skills.map(skill)),choose('Expertise',1,skills.map(s=>({id:slug(s).replace(/-([a-z])/g,(_,c)=>c.toUpperCase()),name:s})),'expertise')];
 if(n==='Linguist')return [choose('Languages',3,langs,'language')];
 if(n==='Chef')return [];
 if(n==='Crafter')return [choose('Artisan’s tools',3,artisan.map(tool))];
 if(n==='Musician')return [choose('Musical instruments',3,instruments.map(tool))];
 if(n==='Artificer Initiate')return [choose('Artisan’s tools',1,artisan.map(tool))];
 if(n==='Elemental Adept')return [choose('Damage type',1,['Acid','Cold','Fire','Lightning','Thunder'].map(s=>({id:slug(s),name:s})),'option')];
 return [];
};
function feat(r){
 if(r.edition==='2014'&&!r.builder&&f14[r.name]){
  const [desc,abilities,prerequisites]=f14[r.name],choices=featGroups(r.name,r.edition),proficiencies=[];
  if(abilities)choices.unshift(choose('Ability score increase',1,abilities.split(' ').map(id=>({id,name:id.toUpperCase(),bonus:1,save:r.name==='Resilient'})),'ability'));
  if(r.name==='Chef')proficiencies.push(tool("Cook's Utensils"));
  if(r.name==='Heavily Armored')proficiencies.push(prof('Heavy Armor'));
  if(r.name==='Lightly Armored')proficiencies.push(prof('Light Armor'));
  if(r.name==='Moderately Armored')proficiencies.push(prof('Medium Armor'),prof('Shields'));
  if(r.name==='Poisoner')proficiencies.push(tool("Poisoner's Kit"));
  return {...r,details:[desc],builder:{featType:'general',prerequisites:prerequisites||{},proficiencies,choices,features:[features(r.name,desc)],partial:['Magic Initiate','Artificer Initiate','Fey Touched','Shadow Touched','Martial Adept','Metamagic Adept','Eldritch Adept','Fighting Initiate','Ritual Caster','Spell Sniper','Weapon Master','Cartomancer'].includes(r.name)}};
 }
 if(r.edition==='2024'&&origin24[r.name]){
  const d=origin24[r.name];return {...r,details:r.builder?.featType&&r.details?.some(x=>!x.startsWith('Rules text not included'))?r.details:[d],builder:{...r.builder,featType:'origin',prerequisites:r.builder?.prerequisites||[],features:r.builder?.features?.length?r.builder.features:[features(r.name,d)],choices:r.builder?.choices?.length?r.builder.choices:featGroups(r.name,r.edition),repeatable:r.name==='Skilled'||r.name==='Magic Initiate',partial:r.name==='Magic Initiate'}};
 }
 return r;
}

const sub14={
 'Tempest Domain':{p:['Heavy Armor','Martial Weapons'],sp:[[1,'Fog Cloud','Thunderwave'],[3,'Gust of Wind','Shatter'],[5,'Call Lightning','Sleet Storm'],[7,'Control Water','Ice Storm'],[9,'Destructive Wave','Insect Plague']],f:[[1,'Wrath of the Storm','When a visible creature within 5 feet hits you, react for 2d8 lightning or thunder damage (Dexterity save for half). WIS modifier uses per long rest, minimum 1.'],[2,'Destructive Wrath','Use Channel Divinity to maximize rolled lightning or thunder damage.'],[6,'Thunderbolt Strike','When you deal lightning damage to a Large or smaller creature, you may push it up to 10 feet away.'],[8,'Divine Strike','Once per turn on a weapon hit, add 1d8 thunder damage; 2d8 from level 14.'],[17,'Stormborn','Gain flying speed equal to walking speed when not underground or indoors.']]},
 'War Domain':{p:['Heavy Armor','Martial Weapons'],sp:[[1,'Divine Favor','Shield of Faith'],[3,'Magic Weapon','Spiritual Weapon'],[5,'Crusader’s Mantle','Spirit Guardians'],[7,'Freedom of Movement','Stoneskin'],[9,'Flame Strike','Hold Monster']],f:[[1,'War Priest','After taking the Attack action, make one weapon attack as a bonus action; WIS modifier uses per long rest, minimum 1.'],[2,'Guided Strike','Use Channel Divinity for +10 to an attack roll after seeing the roll, before the result.'],[6,'War God’s Blessing','React and use Channel Divinity to grant +10 to a nearby creature’s attack roll.'],[8,'Divine Strike','Once per turn, weapon hit deals an extra 1d8 weapon damage type; 2d8 at level 14.'],[17,'Avatar of Battle','Resistance to nonmagical bludgeoning, piercing, and slashing damage.']]},
 'Aberrant Mind':{sp:[[1,'Arms of Hadar','Dissonant Whispers','Mind Sliver'],[3,'Calm Emotions','Detect Thoughts'],[5,'Hunger of Hadar','Sending'],[7,'Evard’s Black Tentacles','Summon Aberration'],[9,'Rary’s Telepathic Bond','Telekinesis']],f:[[1,'Psionic Spells','Additional known spells do not count against sorcerer spells known. On leveling, an eligible spell can be replaced with a same-level divination or enchantment spell from sorcerer, warlock or wizard.'],[1,'Telepathic Speech','Bonus action link with a visible creature within 30 feet, allowing two-way telepathy within CHA modifier miles for sorcerer level minutes; shared language required.'],[6,'Psionic Sorcery','Cast eligible Psionic Spells using sorcery points equal to spell level, avoiding components except consumed material components.'],[6,'Psychic Defenses','Resistance to psychic damage and advantage against charmed and frightened.'],[14,'Revelation in Flesh','Spend sorcery points for temporary flight, swimming and breathing, perception of invisibility, or flexible movement through narrow spaces.'],[18,'Warping Implosion','Teleport up to 120 feet and pull creatures near your departure point toward it, with force damage on a failed Strength save; limited use or sorcery point recharge.']]},
 'Gloom Stalker':{sp:[[3,'Disguise Self'],[5,'Rope Trick'],[9,'Fear'],[13,'Greater Invisibility'],[17,'Seeming']],f:[[3,'Dread Ambusher','Add WIS modifier to initiative. First turn: gain 10 feet of walking speed and one additional weapon attack as part of the Attack action, adding 1d8 damage on a hit.'],[3,'Umbral Sight','Gain 60-foot darkvision or extend existing darkvision by 30 feet. Invisible to creatures relying on darkvision to see you in darkness.'],[7,'Iron Mind','Gain Wisdom save proficiency; if already proficient, choose Intelligence or Charisma instead.'],[11,'Stalker’s Flurry','Once per turn after missing a weapon attack, make another weapon attack as part of that action.'],[15,'Shadowy Dodge','React to impose disadvantage on an attack against you that does not already have advantage; decide before the result.']]},
 'Eldritch Knight':{f:[[3,'Spellcasting','Wizard cantrips and spells known; Intelligence casting. Spell selections generally limited to abjuration/evocation, except unrestricted spells at specified levels.'],[3,'Weapon Bond','Bond with up to two weapons; cannot be disarmed while conscious and summon a bonded weapon as a bonus action.'],[7,'War Magic','After using your action to cast a cantrip, make one weapon attack as a bonus action.'],[10,'Eldritch Strike','A creature hit by your weapon attack has disadvantage on its next save against a spell you cast before the end of your next turn.'],[15,'Arcane Charge','Teleport up to 30 feet before or after the additional action from Action Surge.'],[18,'Improved War Magic','After using your action to cast a spell, make a weapon attack as a bonus action.']]},
 'Arcane Trickster':{sp:[[3,'Mage Hand']],f:[[3,'Spellcasting','Intelligence-based Wizard spellcasting; enchantment and illusion spell restrictions with specified exceptions. Learn Mage Hand and other cantrips.'],[3,'Mage Hand Legerdemain','Invisible mage hand can pick pockets, manipulate tools and perform additional tasks; control it using Cunning Action.'],[9,'Magical Ambush','While hidden, impose disadvantage on saving throws against your spells on the turn you cast them.'],[13,'Versatile Trickster','Use bonus action to designate a creature near mage hand, gaining advantage on attacks against it until end of turn.'],[17,'Spell Thief','After a spell targets you or includes you, react to attempt to negate it and steal its knowledge temporarily, subject to spell level and usage restrictions.']]},
 'Echo Knight':{f:[[3,'Manifest Echo','Bonus action manifest an echo in an empty space within 15 feet. It can move, originate your attacks and certain opportunity attacks; swap positions for bonus action and movement.'],[3,'Unleash Incarnation','When taking Attack action, make an additional melee attack from echo’s position; CON modifier uses per long rest, minimum one.'],[7,'Echo Avatar','Transfer sight and hearing to echo temporarily; it may travel much farther from you while this feature is active.'],[10,'Shadow Martyr','Reaction move echo to intercept an attack against another creature, once per short or long rest.'],[15,'Reclaim Potential','When an echo is destroyed by damage, gain temporary HP if you have none, limited by CON modifier.'],[18,'Legion of One','Manifest two echoes; regain a use of Unleash Incarnation when rolling initiative with none remaining.']]},
 'Swashbuckler':{f:[[3,'Fancy Footwork','A creature you make a melee attack against cannot make opportunity attacks against you for the rest of your turn.'],[3,'Rakish Audacity','Add CHA modifier to initiative and gain an additional way to qualify for Sneak Attack in a one-on-one melee engagement without disadvantage.'],[9,'Panache','Opposed Persuasion versus Insight to distract a hostile creature or charm a nonhostile creature, subject to range, language and ending conditions.'],[13,'Elegant Maneuver','Bonus action gain advantage on the next Acrobatics or Athletics check during your turn.'],[17,'Master Duelist','After missing an attack, reroll it with advantage once per short or long rest.']]},
 'Soulknife':{f:[[3,'Psionic Power','Gain psionic energy dice for Psi-Bolstered Knack and Psychic Whispers; dice scale with rogue level.'],[3,'Psychic Blades','Manifest psychic finesse thrown blades for attacks, including a smaller bonus-action blade.'],[9,'Soul Blades','Spend psionic dice to bolster missed blade attacks or teleport.'],[13,'Psychic Veil','Become invisible for up to one hour; ends on damage or forcing a saving throw, with a recharge option.'],[17,'Rend Mind','Force a Wisdom save after Psychic Blades Sneak Attack; failure stuns, with repeat saves and limited use.']]},
 'Peace Domain':{sp:[[1,'Heroism','Sanctuary'],[3,'Aid','Warding Bond'],[5,'Beacon of Hope','Sending'],[7,'Aura of Purity','Otiluke’s Resilient Sphere'],[9,'Greater Restoration','Rary’s Telepathic Bond']],choices:[choose('Implement of Peace',1,['Insight','Performance','Persuasion'].map(skill))],f:[[1,'Emboldening Bond','Bond proficiency-bonus willing creatures for 10 minutes; nearby bonded creatures can add d4 to a check, attack or save once per turn, limited uses by proficiency bonus.'],[2,'Balm of Peace','Channel Divinity movement without opportunity attacks, healing creatures you pass once each.'],[6,'Protective Bond','Bonded creatures can react to teleport and take damage in place of another bonded creature.'],[8,'Potent Spellcasting','Add WIS modifier to cleric cantrip damage.'],[17,'Expansive Bond','Increase bond distance to 60 feet and grant resistance to redirected damage.']]},
 'Twilight Domain':{p:['Heavy Armor','Martial Weapons'],sp:[[1,'Faerie Fire','Sleep'],[3,'Moonbeam','See Invisibility'],[5,'Aura of Vitality','Leomund’s Tiny Hut'],[7,'Aura of Life','Greater Invisibility'],[9,'Circle of Power','Mislead']],f:[[1,'Eyes of Night','300-foot darkvision; share it with willing creatures for a limited duration.'],[1,'Vigilant Blessing','Give one creature advantage on its next initiative roll.'],[2,'Twilight Sanctuary','Channel Divinity creates mobile dim light for one minute; creatures ending turns in it can receive 1d6 + cleric level temporary HP or end a charm or fear effect.'],[6,'Steps of Night','While in dim light or darkness, bonus action gain flying speed for one minute; PB uses per long rest.'],[8,'Divine Strike','Once per turn weapon hit adds 1d8 radiant damage, increasing to 2d8 at 14.'],[17,'Twilight Shroud','Twilight Sanctuary grants half cover to you and allies inside.']]}
};
function subclass(r){
 const a=r.edition==='2014'&&!r.builder&&sub14[r.name];if(!a)return r;
 const expanded=a.sp||[];
 return {...r,details:['Subclass mechanical summary. '+(expanded.length?'Additional spells are listed by required class level.':'')],builder:{proficiencies:(a.p||[]).map(prof),choices:a.choices||[],features:[...a.f.map(([level,name,d])=>({level,name,details:[d]})),...expanded.map(([level,...spells])=>({level,name:'Additional spells',details:[spells.join(', ')]}))],grantedSpells:expanded,partial:true}};
}

const style=(names,level=1)=>choose('Fighting Style',1,names.map(name=>({id:'style-'+slug(name),name,feature:features(name,'Fighting style selection; refer to the class feature for its exact benefit.')})),'feature',level);
function classBuilder(r){
 if(!r.builder)return r;const b={...r.builder},choices=[...(b.choices||[])],proficiencies=[...(b.proficiencies||[])];
 const add=g=>{if(!choices.some(x=>x.label===g.label&&Number(x.level||1)===Number(g.level||1)))choices.push(g);};
 if(r.name==='Artificer'){
  if(r.edition==='2024')b.grantedSpells=[[1,'Mending']];
  if(!proficiencies.length)proficiencies.push(...['Light Armor','Medium Armor','Shields','Simple Weapons'].map(prof),tool("Thieves' Tools"),tool("Tinker's Tools"));
  if(!choices.some(g=>g.label==='Skills'))add(choose('Skills',2,['Arcana','History','Investigation','Medicine','Nature','Perception','Sleight of Hand'].map(skill)));
  add(choose('Artisan’s tools',1,artisan.filter(x=>x!=="Tinker's Tools").map(tool)));
  b.multi=b.multi||{proficiencies:['Light Armor','Medium Armor','Shields'].map(prof).concat(tool("Thieves' Tools"),tool("Tinker's Tools")),choices:[]};
  const revised=r.edition==='2024';
  const prepared=[2,3,4,5,6,6,7,7,9,9,10,10,11,11,12,12,14,14,15,15];
  const half=[[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,2]];
  b.levels=Array.from({length:20},(_,i)=>({level:i+1,spellcasting:{cantrips_known:i>=13?4:i>=9?3:2,...(revised?{prepared_spells:prepared[i]}:{}),...Object.fromEntries(half[Math.floor(i/2)].map((v,j)=>['spell_slots_level_'+(j+1),v]))}}));
  if(revised){
   const rows=b.features?.find(f=>f.name==='Replicate Magic Item')?.details||[];
   const plans=rows.flatMap(s=>{const m=s.match(/^Level (\d+) plans: (.*)$/);return m?m[2].split('; ').map(name=>({id:'plan-'+slug(name),name,minLevel:Number(m[1])})):[];});
   for(const [level,n] of [[2,4],[6,1],[10,1],[14,1],[18,1]])if(plans.length)add(choose('Magic item plans',n,plans.filter(p=>p.minLevel<=level),'option',level));
  }
 }
 if(r.name==='Blood Hunter'&&r.edition==='2014'){
  if(!proficiencies.length)proficiencies.push(...['Light Armor','Medium Armor','Shields','Simple Weapons','Martial Weapons'].map(prof),tool("Alchemist's Supplies"));
  add(choose('Skills',3,['Acrobatics','Arcana','Athletics','History','Insight','Investigation','Religion','Survival'].map(skill)));
  add(style(['Archery','Dueling','Great Weapon Fighting','Two-Weapon Fighting'],2));
  const rite=['Flame','Frozen','Storm'].map(name=>({id:'rite-'+slug(name),name:'Rite of the '+name}));
  const advanced=['Dead','Oracle','Roar'].map(name=>({id:'rite-'+slug(name),name:'Rite of the '+name}));
  add(choose('Crimson Rite',1,rite,'option',2));add(choose('Crimson Rite',1,rite,'option',7));add(choose('Crimson Rite',1,[...rite,...advanced],'option',14));
  b.multi=b.multi||{proficiencies:['Light Armor','Medium Armor','Shields','Simple Weapons','Martial Weapons'].map(prof).concat(tool("Alchemist's Supplies")),choices:[]};
 }
 // Existing core class starting/progression choice indices stay stable.
 b.choices=choices;b.proficiencies=proficiencies;
 return {...r,builder:b};
}
export function enrichBuilder(r){
 if(r.local)return r;
 if(r.category==='backgrounds')return extraBackground(background(r),background);
 if(r.category==='races')return extraRace(raceBuilder(r));
 if(r.category==='spells')return spellEnrichment(r);
 if(r.category==='feats')return enhanceFeatChoices(extraFeat(feat(r)));
 if(r.category==='subclasses')return enrichExtraSubclass(subclass(r));
 if(r.category==='classes')return classBuilder(r);
 return r;
}

const legacyRace={
 'Variant Human':{speed:30,size:'Medium',choices:[choose('Two different ability increases',2,['str','dex','con','int','wis','cha'].map(id=>({id,name:id.toUpperCase(),bonus:1})),'ability'),choose('Skill',1,skills.map(skill)),choose('Language',1,langs.filter(x=>x.id!=='common'),'language')],languages:['Common'],startingFeat:true,traits:[['Variant Human','Two different ability scores increase by 1, one skill proficiency and one feat.']]},
 'Standard Human':{speed:30,size:'Medium',bonuses:{str:1,dex:1,con:1,int:1,wis:1,cha:1},languages:['Common'],choices:[choose('Language',1,langs.filter(x=>x.id!=='common'),'language')],traits:[['Human Versatility','Increase all six ability scores by 1.']]},
 'Mountain Dwarf':{speed:25,size:'Medium',bonuses:{con:2,str:2},languages:['Common','Dwarvish'],profs:['Battleaxes','Handaxes','Light Hammers','Warhammers','Light Armor','Medium Armor'],choices:[choose('Artisan’s tools',1,["Smith's Tools","Brewer's Supplies","Mason's Tools"].map(tool))],traits:[['Darkvision','See in darkness to 60 feet.'],['Dwarven Resilience','Advantage on saves against poison and resistance to poison damage.'],['Dwarven Armor Training','Proficiency with light and medium armor.'],['Stonecunning','Double proficiency on History checks about the origin of stonework.']]},
 'Wood Elf':{speed:35,size:'Medium',bonuses:{dex:2,wis:1},languages:['Common','Elvish'],profs:['Longswords','Shortswords','Shortbows','Longbows'],skills:['Perception'],traits:[['Darkvision','60-foot darkvision.'],['Fey Ancestry','Advantage against charmed; magical sleep does not affect you.'],['Trance','Meditate instead of normal sleep.'],['Mask of the Wild','Attempt to hide when lightly obscured by natural phenomena.']]},
 'Drow':{speed:30,size:'Medium',bonuses:{dex:2,cha:1},languages:['Common','Elvish'],skills:['Perception'],profs:['Rapiers','Shortswords','Hand Crossbows'],traits:[['Superior Darkvision','120-foot darkvision.'],['Fey Ancestry','Advantage against charmed; magical sleep does not affect you.'],['Trance','Meditate instead of normal sleep.'],['Sunlight Sensitivity','Disadvantage on attacks and visually reliant Perception checks in direct sunlight.'],['Drow Magic','Dancing Lights; Faerie Fire at level 3 and Darkness at level 5, each limited by long rest. CHA casting.']]},
 'Stout Halfling':{speed:25,size:'Small',bonuses:{dex:2,con:1},languages:['Common','Halfling'],traits:[['Lucky','Reroll a natural 1 on attack rolls, checks or saves.'],['Brave','Advantage against frightened.'],['Halfling Nimbleness','Move through larger creatures’ spaces.'],['Stout Resilience','Advantage on saves against poison and resistance to poison damage.']]},
 'Forest Gnome':{speed:25,size:'Small',bonuses:{int:2,dex:1},languages:['Common','Gnomish'],traits:[['Darkvision','60-foot darkvision.'],['Gnome Cunning','Advantage on INT, WIS and CHA saves against magic.'],['Natural Illusionist','Minor Illusion cantrip using Intelligence.'],['Speak with Small Beasts','Communicate basic ideas with Small or smaller beasts through sounds and gestures.']]},
 'Warforged':{speed:30,size:'Medium',bonuses:{con:2},languages:['Common'],choices:[choose('Ability increase',1,['str','dex','int','wis','cha'].map(id=>({id,name:id.toUpperCase(),bonus:1})),'ability'),choose('Skill',1,skills.map(skill)),choose('Tool',1,[...artisan,...games,...instruments,"Thieves' Tools"].map(tool)),choose('Language',1,langs.filter(x=>x.id!=='common'),'language')],traits:[['Constructed Resilience','Advantage against being poisoned, poison resistance, immunity to disease, and no need to eat, drink or breathe; magic cannot put you to sleep.'],['Sentry’s Rest','Remain motionless and conscious for six hours during a long rest.'],['Integrated Protection','+1 AC; armor attaches to your body and cannot be removed against your will while alive.'],['Specialized Design','One skill and one tool proficiency.']]},
 'Owlin':{speed:30,size:'Small or Medium',flex:true,traits:[['Darkvision','120-foot darkvision.'],['Flight','Fly at walking speed while not wearing medium or heavy armor.'],['Silent Feathers','Stealth proficiency.']],skills:['Stealth']},
 'Aasimar (Volo\'s)':{speed:30,size:'Medium',bonuses:{cha:2},languages:['Common','Celestial'],traits:[['Darkvision','60-foot darkvision.'],['Celestial Resistance','Resistance to necrotic and radiant damage.'],['Healing Hands','Once per long rest, touch a creature to restore HP equal to your level.'],['Light Bearer','Light cantrip using Charisma.']],partial:true},
 'Kalashtar':{speed:30,size:'Medium',bonuses:{wis:2,cha:1},languages:['Common','Quori'],choices:[choose('Language',1,langs.filter(x=>x.id!=='common'),'language')],traits:[['Dual Mind','Advantage on Wisdom saving throws.'],['Mental Discipline','Resistance to psychic damage.'],['Mind Link','Telepathic communication with creatures within range.'],['Severed from Dreams','Immune to effects requiring dreams, not sleep itself.']]},
 'Leonin':{speed:35,size:'Medium',bonuses:{con:2,str:1},languages:['Common','Leonin'],choices:[choose('Hunter’s Instincts',1,['Athletics','Intimidation','Perception','Survival'].map(skill))],traits:[['Darkvision','60-foot darkvision.'],['Claws','Unarmed claws deal d4 slashing plus STR modifier.'],['Daunting Roar','Bonus action frighten nearby creatures that fail a WIS save; once per short or long rest.']]}
};
const multiverse={
 'Aarakocra (Multiverse)':[30,'Medium',[],[['Flight','Flying speed equal to walking speed; cannot use in medium or heavy armor.'],['Talons','Unarmed strikes deal 1d6 slashing plus STR modifier.'],['Wind Caller','Gust of Wind from level 3; choose mental casting ability.']]],
 'Aasimar (Multiverse)':[30,'Small or Medium',[],[['Darkvision','60-foot darkvision.'],['Celestial Resistance','Resistance to necrotic and radiant damage.'],['Healing Hands','Touch healing using a number of d4s equal to proficiency bonus, once per long rest.'],['Light Bearer','Light cantrip.'],['Celestial Revelation','Choose an available transformation from level 3.']]],
 'Air Genasi (Multiverse)':[35,'Small or Medium',[],[['Darkvision','60-foot darkvision.'],['Unending Breath','Hold breath indefinitely while not incapacitated.'],['Lightning Resistance','Resistance to lightning damage.'],['Mingle with the Wind','Shocking Grasp; Feather Fall at level 3; Levitate at level 5.']]],
 'Earth Genasi (Multiverse)':[30,'Small or Medium',[],[['Darkvision','60-foot darkvision.'],['Earth Walk','Ignore difficult terrain when using walking speed on ground or floor.'],['Merge with Stone','Blade Ward, with limited bonus-action castings; Pass without Trace at level 5.']]],
 'Fire Genasi (Multiverse)':[30,'Small or Medium',[],[['Darkvision','60-foot darkvision.'],['Fire Resistance','Resistance to fire damage.'],['Reach to the Blaze','Produce Flame; Burning Hands at level 3; Flame Blade at level 5.']]],
 'Water Genasi (Multiverse)':[30,'Small or Medium',[],[['Darkvision','60-foot darkvision.'],['Acid Resistance','Resistance to acid damage.'],['Amphibious','Breathe air and water; swimming speed equal to walking speed.'],['Call to the Wave','Acid Splash; Create or Destroy Water at 3; Water Walk at 5.']]],
 'Bugbear (Multiverse)':[30,'Medium',['Stealth'],[['Darkvision','60-foot darkvision.'],['Fey Ancestry','Advantage on saves against charmed.'],['Long-Limbed','Melee attack reach increases by 5 feet on your turn.'],['Powerful Build','Count as larger for carrying, pushing, dragging and lifting.'],['Sneaky','Stealth proficiency and squeeze through space for a Small creature.'],['Surprise Attack','Hit a creature that has not yet taken a turn in combat for an additional 2d6 damage.']]],
 'Goblin (Multiverse)':[30,'Small',[],[['Darkvision','60-foot darkvision.'],['Fey Ancestry','Advantage on saves against charmed.'],['Fury of the Small','Add proficiency bonus damage to a larger target, limited uses per long rest.'],['Nimble Escape','Disengage or Hide as bonus action.']]],
 'Hobgoblin (Multiverse)':[30,'Medium',[],[['Darkvision','60-foot darkvision.'],['Fey Ancestry','Advantage against charmed.'],['Fey Gift','Bonus-action Help, limited by proficiency bonus, with additional benefit options from level 3.'],['Fortune from the Many','Add up to +3 to a failed roll based on nearby allies, proficiency bonus uses per long rest.']]],
 'Goliath (Multiverse)':[30,'Medium',['Athletics'],[['Little Giant','Athletics proficiency and count as one size larger for carrying and similar tasks.'],['Stone’s Endurance','Reaction reduce damage by 1d12 + CON modifier; proficiency bonus uses per long rest.'],['Mountain Born','Cold resistance and acclimation to high altitude.']]],
 'Firbolg (Multiverse)':[30,'Medium',[],[['Firbolg Magic','Detect Magic and Disguise Self once per long rest each, and with appropriate slots.'],['Hidden Step','Bonus action become invisible until start of next turn or certain offensive actions; proficiency bonus uses per long rest.'],['Powerful Build','Count as larger for carrying and lifting.'],['Speech of Beast and Leaf','Limited communication with beasts, plants and vegetation; advantage on CHA checks to influence them.']]],
 'Harengon (Multiverse)':[30,'Small or Medium',['Perception'],[['Hare-Trigger','Add proficiency bonus to initiative.'],['Leporine Senses','Perception proficiency.'],['Lucky Footwork','Reaction add d4 to a failed Dexterity save, when eligible.'],['Rabbit Hop','Bonus action jump five times proficiency bonus feet, without opportunity attacks; proficiency bonus uses per long rest.']]],
 'Kobold (Multiverse)':[30,'Small',[],[['Darkvision','60-foot darkvision.'],['Draconic Cry','Bonus action grant advantage on attacks against nearby enemies until next turn; proficiency bonus uses per long rest.'],['Kobold Legacy','Choose Craftiness, Defiance or Draconic Sorcery.']]],
 'Kenku (Multiverse)':[30,'Small or Medium',[],[['Expert Duplication','Advantage when making duplicates.'],['Kenku Recall','Two skill proficiencies and limited advantage on proficient checks.'],['Mimicry','Mimic sounds accurately; listeners may identify deception with a check.']]],
 'Orc (Multiverse)':[30,'Medium',[],[['Darkvision','60-foot darkvision.'],['Adrenaline Rush','Bonus-action Dash and temporary HP equal to proficiency bonus; limited uses per long rest.'],['Powerful Build','Count as larger for carrying and lifting.'],['Relentless Endurance','Drop to 1 HP instead of 0 once per long rest when not killed outright.']]],
 'Tabaxi (Multiverse)':[30,'Small or Medium',['Perception','Stealth'],[['Darkvision','60-foot darkvision.'],['Cat’s Claws','Climb speed equal to walking speed and d6 slashing unarmed attacks.'],['Cat’s Talent','Perception and Stealth proficiency.'],['Feline Agility','Double movement for a turn; recharge by moving 0 feet on a turn.']]],
 'Tortle (Multiverse)':[30,'Small or Medium',[],[['Claws','Unarmed attacks deal 1d6 slashing plus STR modifier.'],['Hold Breath','Hold breath for one hour.'],['Natural Armor','Base AC 17; shield may increase it. Armor cannot be worn.'],['Shell Defense','Withdraw into shell for increased AC and physical save advantages, with restrictions.'],['Nature’s Intuition','One skill from the listed nature-focused choices.']]],
 'Triton (Multiverse)':[30,'Medium',[],[['Amphibious','Breathe air and water; swim speed equal to walking speed.'],['Darkvision','60-foot darkvision.'],['Control Air and Water','Fog Cloud; Gust of Wind at level 3; Water Walk at level 5.'],['Emissary of the Sea','Communicate simple ideas to eligible sea creatures.'],['Guardian of the Depths','Cold resistance.']]],
 'Yuan-ti (Multiverse)':[30,'Small or Medium',[],[['Darkvision','60-foot darkvision.'],['Magic Resistance','Advantage on saves against spells.'],['Poison Resilience','Resistance to poison damage and advantage against poisoned.'],['Serpentine Spellcasting','Poison Spray; Animal Friendship targeting snakes; Suggestion from level 3.']]],
 'Satyr (Multiverse)':[35,'Medium',['Performance','Persuasion'],[['Fey','Creature type Fey.'],['Ram','Unarmed strikes deal d6 bludgeoning damage plus STR.'],['Magic Resistance','Advantage on saving throws against spells.'],['Mirthful Leaps','Add d8 feet to long or high jump distance.'],['Reveler','Performance, Persuasion and one musical instrument proficiency.']]]
};
function raceBuilder(r){
 if(r.builder)return r;
 let x=r.edition==='2014'?legacyRace[r.name]:null;
 const m=multiverse[r.name];
 if(r.edition==='2014'&&m){const [speed,size,ss,traits]=m;x={speed,size,skills:ss,traits,flex:true,partial:true};if(r.name==='Kenku (Multiverse)')x.choices=[choose('Kenku Recall',2,skills.map(skill))];if(r.name==='Satyr (Multiverse)')x.choices=[choose('Instrument',1,instruments.map(tool))];if(r.name==='Tortle (Multiverse)')x.choices=[choose('Nature’s Intuition',1,['Animal Handling','Medicine','Nature','Perception','Stealth','Survival'].map(skill))];}
 if(r.edition==='2024'&&r.name==='Aasimar')x={speed:30,size:'Small or Medium',traits:[['Celestial Resistance','Resistance to necrotic and radiant damage.'],['Darkvision','60-foot darkvision.'],['Healing Hands','Touch healing equal to a number of d4s based on proficiency bonus, once per long rest.'],['Light Bearer','Light cantrip.'],['Celestial Revelation','Available at level 3; select a transformation when activating.']],partial:true};
 if(!x)return r;
 const choices=[...(x.choices||[])];
 if(x.flex){const a=['str','dex','con','int','wis','cha'];const opts=[];for(const p of a)for(const q of a)if(p!==q)opts.push({id:p+'2-'+q+'1',name:p.toUpperCase()+' +2, '+q.toUpperCase()+' +1',bonuses:{[p]:2,[q]:1}});for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)for(let k=j+1;k<a.length;k++)opts.push({id:a[i]+'1-'+a[j]+'1-'+a[k]+'1',name:[a[i],a[j],a[k]].map(p=>p.toUpperCase()+' +1').join(', '),bonuses:{[a[i]]:1,[a[j]]:1,[a[k]]:1}});choices.unshift(choose('Ancestry ability increases',1,opts,'asi'));choices.push(choose('Language',1,langs.filter(l=>l.id!=='common'),'language'));}
 if(x.size==='Small or Medium')choices.push(choose('Size',1,['Small','Medium'].map(name=>({id:slug(name),name})),'option'));
 return {...r,details:['Speed: '+x.speed+' ft.','Size: '+x.size],builder:{speed:x.speed,size:x.size,bonuses:x.bonuses||{},proficiencies:[...(x.skills||[]).map(skill),...(x.profs||[]).map(prof)],languages:(x.languages||(x.flex?['Common']:[])).map(name=>({id:slug(name),name})),choices,startingFeat:x.startingFeat,features:x.traits.map(([n,d])=>features(n,d)),partial:x.partial||false}};
}

// Fill prominent non-SRD spell records without widening content approval.
const spell14={
 'Arms of Hadar':['Conjuration',['Warlock'],'1 action','Self (10-foot radius)','V, S','Instantaneous',false,'Creatures within 10 feet make a Strength save against 2d6 necrotic damage; failure also prevents reactions until next turn. Success halves damage. +1d6 per slot above 1st.'],
 'Dissonant Whispers':['Enchantment',['Bard'],'1 action','60 feet','V','Instantaneous',false,'One creature makes a Wisdom save against 3d6 psychic damage. On failure it uses its reaction, if available, to move away as far as its speed permits without obvious danger. Success halves damage without movement; deafened creatures automatically succeed. +1d6 per higher slot.'],
 'Mind Sliver':['Enchantment',['Sorcerer','Warlock','Wizard'],'1 action','60 feet','V','1 round',false,'Intelligence save; failure causes 1d6 psychic damage and subtracts 1d4 from the next saving throw before the end of your next turn. Damage increases at character levels 5, 11 and 17.'],
 'Sickening Radiance':['Evocation',['Sorcerer','Warlock','Wizard'],'1 action','120 feet','V, S','Up to 10 minutes',true,'A 30-foot-radius sphere sheds dim green light. A creature entering for the first time on a turn or starting its turn there makes a Constitution save; failure deals 4d10 radiant damage and gives one exhaustion level, with the spell also revealing affected invisible creatures. Exhaustion from the spell and its glow end when the spell ends.'],
 'Booming Blade':['Evocation',['Artificer','Sorcerer','Warlock','Wizard'],'1 action','Self (5-foot radius)','S, M (melee weapon worth at least 1 sp)','1 round',false,'Make a melee weapon attack against a creature within 5 feet. On hit it suffers normal weapon effects; willing movement of at least 5 feet before your next turn deals 1d8 thunder damage. At levels 5, 11 and 17, on-hit damage and movement damage each scale by 1d8.'],
 'Green-Flame Blade':['Evocation',['Artificer','Sorcerer','Warlock','Wizard'],'1 action','Self (5-foot radius)','S, M (melee weapon worth at least 1 sp)','Instantaneous',false,'Make a melee weapon attack against a target within 5 feet. On hit, fire can leap to another creature within 5 feet of the first, dealing fire damage equal to spellcasting ability modifier. Damage increases at levels 5, 11 and 17, including extra fire damage to the first target.'],
 'Silvery Barbs':['Enchantment',['Bard','Sorcerer','Wizard'],'1 reaction (a visible creature within 60 feet succeeds on a roll)','60 feet','V','Instantaneous',false,'Force the triggering creature to reroll the d20 and use the lower result. Choose another creature within range to gain advantage on its next attack roll, check or save within 1 minute. A creature can benefit from only one use at a time.'],
 'Absorb Elements':['Abjuration',['Artificer','Druid','Ranger','Sorcerer','Wizard'],'1 reaction (take acid, cold, fire, lightning or thunder damage)','Self','S','1 round',false,'Gain resistance to the triggering damage type until the start of your next turn. The first melee attack you hit with on your next turn deals an extra 1d6 of that type. +1d6 per higher slot.'],
 'Shadow Blade':['Illusion',['Sorcerer','Warlock','Wizard'],'1 bonus action','Self','V, S','Up to 1 minute',true,'Create a magic blade dealing 2d8 psychic damage, with finesse, light and thrown (20/60) properties. Attack with advantage in dim light or darkness. Damage scales with slot level: 3d8 at 3–4, 4d8 at 5–6, 5d8 at 7+.'],
 'Dragon’s Breath':['Transmutation',['Sorcerer','Wizard'],'1 bonus action','Touch','V, S, M (hot pepper)','Up to 1 minute',true,'Choose acid, cold, fire, lightning or poison; target may use an action to exhale a 15-foot cone. Dexterity save against 3d6 damage, half on success; +1d6 per higher slot.'],
 'Chaos Bolt':['Evocation',['Sorcerer'],'1 action','120 feet','V, S','Instantaneous',false,'Ranged spell attack for 2d8+1d6 damage. Choose damage type based on one of the d8s; matching d8s leap to another eligible target within 30 feet. +1d6 per higher slot.'],
 'Tasha’s Mind Whip':['Enchantment',['Sorcerer','Wizard'],'1 action','90 feet','V','1 round',false,'Intelligence save for 3d6 psychic damage. Failure also prevents reactions until the end of the target’s next turn and restricts that turn to movement, action or bonus action. Success halves damage without restrictions. Additional targets with higher slots.'],
 'Crown of Stars':['Evocation',['Sorcerer','Warlock','Wizard'],'1 action','Self','V, S','1 hour',false,'Create seven motes of light. As a bonus action, launch a mote at a target within 120 feet as a ranged spell attack for 4d12 radiant damage. Gain two additional motes per higher slot.'],
 'Spirit Shroud':['Necromancy',['Cleric','Paladin','Warlock','Wizard'],'1 bonus action','Self','V, S','Up to 1 minute',true,'Attacks that hit creatures within 10 feet deal an extra 1d8 radiant, necrotic or cold damage. Damaged targets cannot regain HP until next turn; chosen creatures starting near you lose 10 feet of speed. Extra damage increases by 1d8 per two slot levels above 3rd.'],
 'Steel Wind Strike':['Conjuration',['Ranger','Wizard'],'1 action','30 feet','S, M (melee weapon worth at least 1 sp)','Instantaneous',false,'Make melee spell attacks against up to five creatures you can see within range, dealing 6d10 force on each hit; teleport to an unoccupied space within 5 feet of one target.'],
 'Summon Aberration':['Conjuration',['Warlock','Wizard'],'1 action','90 feet','V, S, M (platinum-inlaid vial worth at least 400 gp)','Up to 1 hour',true,'Summon an aberrant spirit of the selected form, acting after you and following spoken commands. Its stat block scales with the slot level. Consult source for its full statistics.']
};
function spellEnrichment(r){if(r.edition!=='2014'||r.classes?.length&&r.details?.length>3)return r;const a=Object.entries(spell14).find(([n])=>slug(n)===slug(r.name))?.[1];if(!a)return r;const [school,classes,castingTime,range,components,duration,concentration,desc]=a;return {...r,school,classes,castingTime,range,components,duration,concentration,ritual:false,details:[desc]};}
