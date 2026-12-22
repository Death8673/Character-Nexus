import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {enrichClass} from '../class-enrichment.mjs';
import {enrichCatalogueMetadata} from '../metadata.mjs';
import {enrichBuilder} from '../builder-enrichment.mjs';
import {mergeCatalogue,selectable,derived,newCharacter,validate,normalizeCharacter,normalizePack,itemRequiresAttunement} from '../rules.mjs';
import {applyShortRest,applyLongRest,cantripTier,scaleCantrip} from '../combat.mjs';
import {creationState,spellEligible,subclassMatches} from '../creation.mjs';
import {buildCells} from '../export.mjs';
import {guideSummary} from '../guide-summaries.mjs';
const root=new URL('../',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('data/manifest.json',root)));
const data=enrichCatalogueMetadata(mergeCatalogue(manifest.files.flatMap(p=>JSON.parse(fs.readFileSync(new URL(p,root))))).map(enrichClass).map(enrichBuilder));
const find=(cat,name,ed='2014')=>{const row=data.find(x=>x.category===cat&&x.name===name&&selectable(x,ed));assert.ok(row,cat+' '+name+' '+ed);return row;};
const character=(ed,cls,l=1)=>{const c=newCharacter('test',ed);c.guided=true;c.classes=[{id:find('classes',cls,ed).id,level:l,subclass:''}];c.stats={str:13,dex:13,con:13,int:13,wis:13,cha:13};return c;};
const group=(c,label)=>creationState(c,data).groups.find(g=>g.label===label);
const fill=(c,g,ids)=>{assert.ok(g);assert.ok(ids.every(id=>g.options.some(o=>o.id===id)));c.creationChoices[g.key]=ids;};
test('all 16 revised backgrounds have structured skills, ASI, origin feat and tools',()=>{const bg=data.filter(r=>r.category==='backgrounds'&&selectable(r,'2024'));assert.equal(bg.length,16);for(const r of bg){assert.ok(r.builder.originFeat,r.name);assert.equal(r.builder.proficiencies.filter(p=>p.id.startsWith('skill-')).length,2);assert.ok(r.builder.choices.some(x=>x.type==='asi'));assert.ok(r.builder.proficiencies.some(p=>p.id.startsWith('tool-'))||r.builder.choices.some(g=>g.label==='Tool proficiency'));}});
test('Urchin grants skills and tools',()=>{const c=character('2014','Rogue');c.background=find('backgrounds','Urchin').id;const s=creationState(c,data);assert.equal(s.skills.stealth,1);assert.equal(s.skills.sleightOfHand,1);assert.equal(s.proficiencies.filter(x=>/thieves/i.test(x.name)).length,1);});
test('multiclass Sorcerer gets Metamagic once; Fighter multiclass gets style',()=>{const c=character('2014','Cleric');c.classes.push({id:find('classes','Sorcerer').id,level:3,subclass:''});assert.equal(creationState(c,data).groups.filter(g=>g.label==='Metamagic').length,1);c.classes[1]={id:find('classes','Fighter').id,level:1,subclass:''};assert.equal(creationState(c,data).groups.filter(g=>g.label==='Fighting Style').length,1);});
test('revised multiclass half casters round each class up',()=>{const c=character('2024','Paladin',3);c.classes.push({id:find('classes','Ranger','2024').id,level:3,subclass:''});assert.deepEqual(derived(c,data).slots.slice(0,3),[4,3,0]);});
test('legacy half casters round each class down',()=>{const c=character('2014','Paladin',3);c.classes.push({id:find('classes','Ranger').id,level:3,subclass:''});assert.deepEqual(derived(c,data).slots.slice(0,3),[3,0,0]);});
test('artificer slot and cantrip table works at levels 1–20',()=>{for(const ed of ['2014','2024'])for(let level=1;level<=20;level++){const c=character(ed,'Artificer',level);const r=find('classes','Artificer',ed);assert.equal(r.builder.levels.length,20);assert.ok(derived(c,data).slots[0]>=2);assert.ok(group(c,'Artisan’s tools'));}});
test('revised artificer plans use milestones and no duplicate options',()=>{const c=character('2024','Artificer',6);const gs=creationState(c,data).groups.filter(g=>g.label==='Magic item plans');assert.equal(gs.length,2);assert.equal(gs[0].choose,4);fill(c,gs[0],gs[0].options.slice(0,4).map(o=>o.id));assert.ok(creationState(c,data).groups.filter(g=>g.label==='Magic item plans')[1].options.every(o=>!gs[0].options.slice(0,4).some(v=>v.id===o.id)));});
test('Tough and Resilient dynamically grant HP, score and save proficiency',()=>{const c=character('2014','Fighter',8);const before=derived(c,data).hp;const gs=creationState(c,data).groups.filter(g=>g.type==='advancement');fill(c,gs[0],['feat:'+find('feats','Tough').id]);fill(c,gs[1],['feat:'+find('feats','Resilient').id]);const abi=group(c,'Ability score increase');fill(c,abi,['wis']);assert.equal(derived(c,data).hp,before+16);assert.equal(derived(c,data).stats.wis,14);assert.ok(derived(c,data).saveProficiencies.includes('wis'));});
test('2024 Farmer automatically grants Tough',()=>{const c=character('2024','Fighter',4);const hp=derived(c,data).hp;c.background=find('backgrounds','Farmer','2024').id;assert.equal(derived(c,data).hp,hp+8);});
test('Tempest Domain grants weapons, armor and eligible spells; export includes spells',()=>{const c=character('2014','Cleric',1);c.race=find('races','Human').id;c.background=find('backgrounds','Urchin').id;c.classes[0].subclass=find('subclasses','Tempest Domain').id;assert.ok(creationState(c,data).proficiencies.some(p=>p.id==='heavy-armor'));assert.ok(derived(c,data).grantedSpells.some(s=>s.name==='Thunderwave'));assert.ok(spellEligible(find('spells','Thunderwave'),c,data));for(let i=0;i<20;i++){const g=creationState(c,data).groups.find(x=>x.selected.length<x.choose);if(!g)break;fill(c,g,g.options.slice(0,g.choose).map(o=>o.id));}assert.deepEqual(validate(c,data).errors,[]);assert.ok(Object.values(buildCells(c,data).Character).includes('Thunderwave'));});
test('same-edition legacy parent references resolve, cross-edition do not',()=>{const s=data.find(x=>x.category==='subclasses'&&x.name==='Circle of the Warden');assert.ok(subclassMatches(s,find('classes','Druid','2014')));assert.equal(subclassMatches(s,find('classes','Druid','2024')),false);});
test('Variant Human gains flexible ASIs, skill and a starting feat',()=>{const c=character('2014','Fighter');c.race=find('races','Variant Human').id;let g=group(c,'Two different ability increases');fill(c,g,['str','con']);g=group(c,'Starting feat');fill(c,g,[find('feats','Alert').id]);assert.equal(derived(c,data).stats.str,14);assert.equal(derived(c,data).stats.con,14);assert.equal(derived(c,data).initiative,6);});
test('enriching a restricted spell does not change staff approval',()=>{const records=data.filter(r=>r.category==='spells'&&r.edition==='2014'&&r.name==='Mind Sliver');assert.ok(records.length);assert.ok(records.some(r=>r.classes?.includes('Sorcerer')&&r.details.some(d=>d.includes('Intelligence'))));assert.ok(records.every(r=>!selectable(r,'2014')));});
test('revised Artificer subclasses all contain features and their granted spell progressions',()=>{for(const name of ['Alchemist','Armorer','Artillerist','Battle Smith','Cartographer','Reanimator']){const sub=find('subclasses',name,'2024');assert.ok(sub.builder.features.some(f=>f.level===15));assert.ok(sub.builder.grantedSpells.some(([l])=>l===17));}const c=character('2024','Artificer',5);c.classes[0].subclass=find('subclasses','Armorer','2024').id;const d=derived(c,data);assert.ok(d.creation.proficiencies.some(p=>p.id==='heavy-armor'));assert.ok(d.creation.grantedSpellNames.includes('Mending'));assert.ok(d.creation.grantedSpellNames.includes('Shatter'));assert.ok(!d.creation.grantedSpellNames.includes('Wall of Force'));assert.ok(group(c,'Armor model'));});
test('2014 expanded warlock spells are choices, not grants, and lower-level spells remain available',()=>{const c=character('2014','Warlock',5);c.classes[0].subclass=find('subclasses','The Hexblade').id;const shield=find('spells','Shield');assert.ok(spellEligible(shield,c,data));assert.ok(!creationState(c,data).grantedSpellNames.includes('Shield'));assert.ok(spellEligible({name:'Test Warlock spell',category:'spells',level:1,classes:['Warlock']},c,data));});
test('legacy Artificer can select eligible shared spells even when the class was omitted from SRD lists',()=>{const c=character('2014','Artificer',1);assert.ok(spellEligible(find('spells','Cure Wounds'),c,data));assert.ok(!spellEligible(find('spells','Fireball'),c,data));});
test('single-class spell budgets exclude granted spells and increase with class level',()=>{const c=character('2014','Cleric',3);c.classes[0].subclass=find('subclasses','Tempest Domain').id;const d=derived(c,data);assert.equal(d.spellBudget.limit,4);assert.equal(d.spellBudget.mode,'prepared');c.spells.push({id:find('spells','Thunderwave').id,name:'Thunderwave',level:1,prepared:true});assert.equal(derived(c,data).spellBudget.counts.leveled,0);c.classes[0].level=4;assert.equal(derived(c,data).spellBudget.limit,5);});
test('known and prepared spell limits are enforced without blocking manual mode',async()=>{const {addSpellSelection}=await import('../spell-rules.mjs');const c=character('2014','Bard',1);for(let i=0;i<4;i++)assert.equal(addSpellSelection(c,{id:'s'+i,name:'Custom '+i,level:1},derived(c,data).spellBudget),'');assert.ok(addSpellSelection(c,{id:'s4',name:'Custom 4',level:1},derived(c,data).spellBudget));c.manualSpellAccess=true;assert.equal(addSpellSelection(c,{id:'s4',name:'Custom 4',level:1},derived(c,data).spellBudget),'');});
test('Battle Master maneuver groups are level-gated and exclude already-selected maneuvers',()=>{const c=character('2014','Fighter',7);c.classes[0].subclass=find('subclasses','Battle Master').id;let gs=creationState(c,data).groups.filter(g=>g.label.includes('maneuvers'));assert.equal(gs.length,2);const chosen=gs[0].options.slice(0,3).map(o=>o.id);fill(c,gs[0],chosen);gs=creationState(c,data).groups.filter(g=>g.label.includes('maneuvers'));assert.ok(gs[1].options.every(o=>!chosen.includes(o.id)));});
test('all selectable subclass records have structured, level-gated features',()=>{for(const [ed,count] of [['2014',137],['2024',68]]){const allowed=data.filter(r=>r.category==='subclasses'&&selectable(r,ed));assert.equal(allowed.length,count);for(const sub of allowed){assert.ok(sub.builder?.features?.length,sub.name);assert.ok(sub.builder.features.every(f=>Number.isInteger(f.level)&&f.level>=1&&f.level<=20),sub.name);}}});
test('Profane Soul progression, spell membership, casting ability and multiclass pool warning',()=>{const c=character('2014','Blood Hunter',3);c.classes[0].subclass=find('subclasses','Order of the Profane Soul').id;for(const [n,count,slot,known,cantrips] of [[3,1,1,2,2],[6,2,1,3,2],[7,2,2,4,2],[10,2,2,5,3],[13,2,3,7,3],[19,2,4,10,3],[20,2,4,11,3]]){c.classes[0].level=n;const d=derived(c,data);assert.deepEqual(d.pact,[count,slot]);assert.equal(d.casting,'int');assert.equal(d.spellBudget.limit,known);assert.equal(d.spellBudget.cantrips,cantrips);assert.equal(spellEligible({category:'spells',name:'test',classes:['Warlock'],level:slot},c,data),true);assert.equal(spellEligible({category:'spells',name:'test',classes:['Warlock'],level:slot+1},c,data),false);}c.classes[0].level=3;c.classes.push({id:find('classes','Warlock').id,level:3,subclass:''});assert.equal(derived(c,data).pactPools.length,2);assert.ok(validate(c,data).warnings.some(w=>w.includes('combined pact progression')));});
test('revised genie paladin skill and spells unlock at class level; unarmored AC follows CHA',()=>{const c=character('2024','Paladin',3);c.classes[0].subclass=find('subclasses','Oath of Noble Genies','2024').id;c.stats.cha=18;const d=derived(c,data);assert.equal(d.ac,15);assert.ok(d.creation.grantedSpellNames.includes('Chromatic Orb'));assert.ok(!d.creation.grantedSpellNames.includes('Fly'));c.classes[0].level=9;assert.ok(creationState(c,data).grantedSpellNames.includes('Fly'));});
test('warden expertise and Scion allegiance grants do not spill across options',()=>{const c=character('2014','Druid',2);c.classes[0].subclass=find('subclasses','Circle of the Warden').id;assert.equal(creationState(c,data).skills.nature,2);assert.equal(creationState(c,data).skills.insight,2);const r=character('2024','Rogue',3);r.classes[0].subclass=find('subclasses','Scion of the Three','2024').id;fill(r,group(r,'Dread Allegiance'),['bane']);assert.ok(creationState(r,data).grantedSpellNames.includes('Minor Illusion'));assert.ok(!creationState(r,data).grantedSpellNames.includes('Blade Ward'));});
test('all selectable ancestry, background and feat entries have structured builder records',()=>{for(const [edition,counts] of [['2014',{races:151,backgrounds:86,feats:83}],['2024',{races:10,backgrounds:16,feats:75}]])for(const [category,count] of Object.entries(counts)){const rs=data.filter(r=>r.category===category&&selectable(r,edition));assert.equal(rs.length,count);for(const r of rs)assert.ok(r.builder&&Object.keys(r.builder).length,r.name);}});
test('Acolyte magic initiate spells use the cleric list and do not consume class budget',()=>{const c=character('2024','Wizard');c.background=find('backgrounds','Acolyte','2024').id;let g=group(c,'Magic Initiate class');assert.deepEqual(g.options.map(o=>o.name),['Cleric']);fill(c,g,['cleric']);g=group(c,'Cantrips');assert.ok(g.options.some(o=>o.name==='Guidance'));assert.ok(!g.options.some(o=>o.name==='Fire Bolt'));fill(c,g,g.options.slice(0,2).map(o=>o.id));let level=group(c,'Level 1 spell');assert.ok(level.options.some(o=>o.name==='Bless'));let o=level.options.find(o=>o.name==='Bless');fill(c,level,[o.id]);assert.ok(creationState(c,data).grantedSpellNames.includes('Bless'));c.spells.push({id:o.id,name:o.name,level:1,prepared:true});assert.equal(derived(c,data).spellBudget.counts.leveled,0);});
test('Fey Touched filters level and school; grants spell independently of class list',()=>{const c=character('2014','Fighter',4);fill(c,creationState(c,data).groups.find(g=>g.type==='advancement'),['feat:'+find('feats','Fey Touched').id]);const g=group(c,'Fey spell');assert.ok(g.options.some(o=>o.name==='Bless'));assert.ok(!g.options.some(o=>o.name==='Fireball'||o.name==='Shield'));const spell=g.options.find(o=>o.name==='Bless');fill(c,g,[spell.id]);assert.ok(creationState(c,data).grantedSpellNames.includes('Bless'));assert.ok(creationState(c,data).grantedSpellNames.includes('Misty Step'));});
test('spell metadata and same-edition alias enrichment preserve approval',()=>{const a=find('spells','Alarm');assert.equal(a.ritual,true);assert.equal(a.castingTime,'1 minute');assert.equal(a.range,'30 feet');assert.equal(a.concentration,false);assert.equal(find('spells','Detect Magic','2024').ritual,true);const x=find('spells',"Leomund's Tiny Hut");assert.equal(x.canonicalName,'Tiny Hut');assert.ok(x.classes.includes('Wizard'));assert.equal(x.ritual,true);assert.ok(selectable(x,'2014'));});
test('player option guide summaries are clean and cover the core classes and matched subclasses',()=>{const options=data.filter(r=>['classes','subclasses','races','backgrounds','feats'].includes(r.category));for(const r of options){const s=guideSummary(r);assert.ok(!/\ufffe/.test(s),r.name);assert.equal(s,s.trim(),r.name);}for(const [edition,names] of [['2014',['Barbarian','Bard','Cleric','Druid','Fighter','Monk','Paladin','Ranger','Rogue','Sorcerer','Warlock','Wizard']],['2024',['Barbarian','Bard','Cleric','Druid','Fighter','Monk','Paladin','Ranger','Rogue','Sorcerer','Warlock','Wizard']]])for(const n of names)assert.ok(guideSummary(find('classes',n,edition)),n+' '+edition);assert.ok(guideSummary(find('subclasses','Path of the Berserker')));assert.ok(guideSummary(find('races','Hill Dwarf')));assert.ok(guideSummary(find('races','Astral Elf')));assert.ok(guideSummary(find('backgrounds','Wildspacer')));assert.ok(options.filter(r=>guideSummary(r)).length>=796);for(const [n,f] of [['Acolyte','Magic Initiate (Cleric)'],['Criminal','Alert'],['Sage','Magic Initiate (Wizard)'],['Soldier','Savage Attacker']]){const d=find('backgrounds',n,'2024').details;assert.ok(d.includes('Origin feat: '+f),n);assert.ok(d.some(x=>x.startsWith('Ability scores: ')&&x.length>20),n);assert.ok(d.some(x=>x.startsWith('Equipment: Choose A or B')),n);}});
test('player option rules text has no import artefacts',()=>{const options=data.filter(r=>['classes','subclasses','races','backgrounds','feats'].includes(r.category));const text=r=>JSON.stringify([r.details||[],(r.builder?.features||[]).map(f=>f.details||[])]);for(const r of options){const t=text(r);assert.ok(!/[A-Za-z]--[A-Za-z]/.test(t),r.name);assert.ok(!/[A-Za-z]{2}- (?!or |and )[a-z]/.test(t),r.name);}const g=find('feats','Grappler').details.join(' ');assert.match(g,/close-quarters grappling/);assert.doesNotMatch(g,/Attack Rolls|Grappled by/);});
test('local packs can enrich unknown-edition reference items but not add unknown-edition records',()=>{
 const base={id:'x:item',name:'Thing',category:'items',source:'Some Book',rights:'Private copy'};
 assert.equal(normalizePack({schema:1,entries:[{...base,edition:'unknown',enrich:true,details:['Text']}]})[0].edition,'unknown');
 assert.throws(()=>normalizePack({schema:1,entries:[{...base,edition:'unknown'}]}));
});
test('manual roll entry splits on spaces or commas, and stat modifier/total stack on separate lines',()=>{
 const app=fs.readFileSync(new URL('app.mjs',root),'utf8');
 const m=app.match(/raw\.trim\(\)\.split\((\/.*?\/)\)/);assert.ok(m,'manual roll split not found');
 const split=new Function('return '+m[1])();
 assert.deepEqual('18 18 18 18 9 18'.trim().split(split).map(Number),[18,18,18,18,9,18]);
 assert.deepEqual('18, 17,16, 15,14 13'.trim().split(split).map(Number),[18,17,16,15,14,13]);
 const css=fs.readFileSync(new URL('style.css',root),'utf8');
 assert.match(css,/\.stat>strong\+small\{/);
});
test('printed character sheet uses real line breaks in Features, Spells and Inventory',()=>{
 const app=fs.readFileSync(new URL('app.mjs',root),'utf8');
 const fn=app.split('\n').find(l=>l.startsWith('function printCharacter'));assert.ok(fn);
 const bs=String.fromCharCode(92);
 assert.ok(!fn.includes(bs+bs+'n'),'printCharacter contains literal backslash-n');
 assert.equal(fn.split("'"+bs+"n").length-1,4);
});

// ---- In-app custom content editor helpers ----
import {CUSTOM_PACK_ID,combineCatalogue,upsertCustom,removeCustom,exportCustomPack,buildCustomEntry,customPackOf,uniqueCustomId,casterLevels,formFromRecord} from '../custom-content.mjs';
import {featEligible} from '../creation.mjs';
const pipeline=(packs)=>enrichCatalogueMetadata(mergeCatalogue(combineCatalogue(manifest.files.flatMap(p=>JSON.parse(fs.readFileSync(new URL(p,root)))),packs)).map(enrichClass).map(enrichBuilder));
const make=(form,ctx={})=>{const {entry,errors}=buildCustomEntry(form,ctx);assert.deepEqual(errors,[],form.name);return normalizePack({schema:1,entries:[entry]})[0];};
const baseForms={
 classes:{mode:'new',name:'Test Warden',category:'classes',edition:'2014',details:'A test class.\nSecond line.',hitDie:10,saves:['str','wis'],casterType:'half',casting:'wis'},
 subclasses:{mode:'new',name:'Test Circle',category:'subclasses',edition:'2014',details:'Subclass text.',parent:'srd:classes:druid'},
 races:{mode:'new',name:'Test Folk',category:'races',edition:'2024',details:'Species text.',speed:30},
 backgrounds:{mode:'new',name:'Test Upbringing',category:'backgrounds',edition:'2014',details:'Background text.'},
 feats:{mode:'new',name:'Test Training',category:'feats',edition:'2024',details:'Feat text.',featType:'general',minLevel:4,prereqAbility:'str',prereqScore:13},
 spells:{mode:'new',name:'Test Bolt',category:'spells',edition:'2014',details:'Spell text.',level:1,school:'Evocation',castingTime:'1 action',range:'60 feet',duration:'Instantaneous',components:'V, S',classes:['Wizard','Test Warden']},
 items:{mode:'new',name:'Test Charm',category:'items',edition:'2024',details:'Item text.',itemType:'Wondrous Item',rarity:'Rare',attunement:true},
};
test('custom entries can be built for all seven categories and pass normalizePack',()=>{
 for(const [cat,form] of Object.entries(baseForms)){
  const e=make(form,{takenIds:new Set(data.map(x=>x.id))});
  assert.equal(e.category,cat);assert.equal(e.local,true);assert.equal(e.source,'Custom homebrew');assert.equal(e.rights,'Author-owned');
  assert.match(e.id,new RegExp('^local:'+cat+':'+form.edition+':'));
  assert.ok(e.details.length>=1);
 }
 assert.deepEqual(make(baseForms.classes).details,['A test class.','Second line.']);
 assert.equal(uniqueCustomId('feats','2014','Test Training',new Set(['local:feats:2014:test-training'])),'local:feats:2014:test-training-2');
});
test('custom entry validation reports errors instead of throwing',()=>{
 assert.ok(buildCustomEntry({...baseForms.classes,name:''}).errors.some(e=>/name/i.test(e)));
 assert.ok(buildCustomEntry({...baseForms.classes,saves:['str']}).errors.some(e=>/saving/i.test(e)));
 assert.ok(buildCustomEntry({...baseForms.classes,casterType:'full',casting:''}).errors.some(e=>/ability/i.test(e)));
 assert.ok(buildCustomEntry({...baseForms.spells,level:12}).errors.some(e=>/level/i.test(e)));
 assert.ok(buildCustomEntry({...baseForms.spells,classes:[]}).errors.some(e=>/class/i.test(e)));
 assert.ok(buildCustomEntry({...baseForms.subclasses,parent:''}).errors.some(e=>/parent/i.test(e)));
});
test('custom entries merge into the catalogue through the dedicated custom pack and become selectable',()=>{
 let packs=[];
 for(const form of Object.values(baseForms))packs=upsertCustom(packs,make(form));
 assert.equal(packs.length,1);assert.equal(packs[0].id,CUSTOM_PACK_ID);assert.equal(packs[0].name,'My custom content');assert.equal(packs[0].entries.length,7);
 const merged=pipeline(packs);
 for(const form of Object.values(baseForms)){
  const e=merged.find(x=>x.category===form.category&&x.name===form.name&&x.edition===form.edition);
  assert.ok(e,form.name);assert.ok(selectable(e,form.edition),form.name+' selectable');assert.ok(e.local);
 }
 // upsert replaces rather than duplicates
 packs=upsertCustom(packs,{...make(baseForms.items),rarity:'Legendary'});
 assert.equal(customPackOf(packs).entries.length,7);assert.equal(customPackOf(packs).entries.find(e=>e.name==='Test Charm').rarity,'Legendary');
});
test('a custom subclass matches its parent class and a custom spell is eligible for its chosen classes',()=>{
 let packs=[];for(const form of Object.values(baseForms))packs=upsertCustom(packs,make(form));
 const merged=pipeline(packs);
 const sub=merged.find(x=>x.name==='Test Circle'),druid=merged.find(x=>x.id==='srd:classes:druid'),wizard=merged.find(x=>x.id==='srd:classes:wizard');
 assert.ok(subclassMatches(sub,druid));assert.ok(!subclassMatches(sub,wizard));
 const byName=make({...baseForms.subclasses,name:'Named Parent Sub',parent:'Druid'});
 assert.ok(subclassMatches(byName,druid));
 const spell=merged.find(x=>x.name==='Test Bolt');
 const c=newCharacter('t','2014');c.classes=[{id:wizard.id,level:3,subclass:''}];
 assert.ok(spellEligible(spell,c,merged));
 const cleric=merged.find(x=>x.category==='classes'&&x.name==='Cleric'&&x.edition==='2014');
 const c2=newCharacter('t2','2014');c2.classes=[{id:cleric.id,level:3,subclass:''}];
 assert.ok(!spellEligible(spell,c2,merged));
 // custom half-caster class gets slots, and the spell lists the custom class name
 const warden=merged.find(x=>x.name==='Test Warden');
 assert.equal(warden.casting,'wis');assert.equal(warden.builder.levels.length,20);assert.equal(warden.builder.levels[1].spellcasting.spell_slots_level_1,2);
 const c3=newCharacter('t3','2014');c3.classes=[{id:warden.id,level:3,subclass:''}];
 assert.ok(spellEligible(spell,c3,merged));
 assert.equal(casterLevels('full')[0].spellcasting.spell_slots_level_1,2);assert.equal(casterLevels(''),null);
});
test('custom feat type and prerequisites follow the builder shape',()=>{
 const feat=make(baseForms.feats);
 assert.equal(feat.builder.featType,'general');assert.deepEqual(feat.builder.prerequisites,{minimum_level:4,anyStats:{str:13}});
 const merged=pipeline(upsertCustom([],feat));
 const f=merged.find(x=>x.name==='Test Training');
 const c=newCharacter('t','2024');c.classes=[{id:merged.find(x=>x.category==='classes'&&x.name==='Fighter'&&x.edition==='2024').id,level:4,subclass:''}];
 c.stats={str:15,dex:10,con:10,int:10,wis:10,cha:10};assert.ok(featEligible(f,c,merged));
 c.stats.str=10;assert.ok(!featEligible(f,c,merged));
 assert.equal(formFromRecord(feat,'edit').prereqAbility,'str');
});
test('enriching a referenceOnly stub clears referenceOnly, updates details, and reverting restores the stub',()=>{
 const stub=data.find(x=>x.referenceOnly&&x.category==='subclasses'&&['2014','2024'].includes(x.edition));
 assert.ok(stub);assert.ok(!selectable(stub,stub.edition));
 const {entry,errors}=buildCustomEntry({mode:'enrich',details:'My own summary line one.\nLine two.'},{prior:stub});
 assert.deepEqual(errors,[]);assert.equal(entry.enrich,true);assert.equal(entry.id,stub.id);assert.equal(entry.name,stub.name);
 let packs=upsertCustom([],normalizePack({schema:1,entries:[entry]})[0]);
 let merged=pipeline(packs);
 const unlocked=merged.find(x=>x.id===stub.id);
 assert.equal(unlocked.referenceOnly,false);assert.ok(selectable(unlocked,stub.edition));
 assert.deepEqual(unlocked.details,entry.details);assert.equal(unlocked.parent,stub.parent);
 assert.ok(buildCustomEntry({mode:'enrich',details:'  '},{prior:stub}).errors.length);
 // an imported pack added afterwards cannot hide the local rules
 const imported={id:'uuid-pack',name:'later.json',entries:[{...stub,local:true}]};
 assert.equal(pipeline([...packs,imported]).find(x=>x.id===stub.id).referenceOnly,false);
 packs=removeCustom(packs,stub.id);
 assert.equal(packs.length,0);
 const reverted=pipeline(packs).find(x=>x.id===stub.id);
 assert.equal(reverted.referenceOnly,true);assert.deepEqual(reverted.details,stub.details);assert.ok(!selectable(reverted,stub.edition));
});
test('enriching an unknown-edition stub keeps its edition, and removing one of several entries keeps the pack',()=>{
 const stub=data.find(x=>x.referenceOnly&&x.edition==='unknown');
 const {entry,errors}=buildCustomEntry({mode:'enrich',details:'Local text.'},{prior:stub});
 assert.deepEqual(errors,[]);assert.equal(entry.edition,'unknown');
 let packs=upsertCustom([],normalizePack({schema:1,entries:[entry]})[0]);
 packs=upsertCustom(packs,make(baseForms.feats));
 assert.equal(pipeline(packs).find(x=>x.id===stub.id).referenceOnly,false);
 packs=removeCustom(packs,stub.id);
 assert.equal(customPackOf(packs).entries.length,1);
});
test('exporting the custom pack produces valid schema 1 JSON that can be re-imported',()=>{
 let packs=[];for(const form of Object.values(baseForms))packs=upsertCustom(packs,make(form));
 const stub=data.find(x=>x.referenceOnly&&x.category==='feats'&&x.edition==='2014');
 packs=upsertCustom(packs,normalizePack({schema:1,entries:[buildCustomEntry({mode:'enrich',details:'Local feat text.'},{prior:stub}).entry]})[0]);
 const out=JSON.parse(JSON.stringify(exportCustomPack(packs)));
 assert.equal(out.schema,1);assert.equal(out.entries.length,8);
 assert.ok(out.entries.every(e=>!('approval' in e)&&!('local' in e)));
 const reimported=normalizePack(out);
 assert.equal(reimported.length,8);assert.ok(reimported.some(e=>e.enrich===true&&e.id===stub.id));
 assert.deepEqual(exportCustomPack([]),{schema:1,name:'My custom content',entries:[]});
});

// ---- Mechanical Effects automation ----
test('custom species, feat, and equipped item apply fixed ASIs, ASI choices, and ability floors',()=>{
 const species=make({mode:'new',category:'races',edition:'2024',name:'Starborn',speed:35,details:'Celestial heritage.',effects:{abilityBonuses:{con:2},asiChoices:'2-1',darkvision:60}});
 const gauntlets=make({mode:'new',category:'items',edition:'2024',name:'Titan Gauntlets',itemType:'Wondrous Item',rarity:'Uncommon',details:'Sets Strength to 19.',effects:{abilityFloors:{str:19},abilityBonuses:{wis:1}}});
 const cat=pipeline(upsertCustom(upsertCustom([],species),gauntlets));
 const c=character('2024','Fighter',4);
 c.stats={str:10,dex:12,con:14,int:10,wis:12,cha:10};
 c.race=species.id;
 const asiGroup=creationState(c,cat).groups.find(g=>g.type==='asi'&&g.source==='Starborn');
 assert.ok(asiGroup,'Starborn ASI choice group exists');
 fill(c,asiGroup,['dex2-cha1']);
 // Without gauntlets: STR 10, DEX 14, CON 16, WIS 12, CHA 11
 let d=derived(c,cat);
 assert.equal(d.stats.str,10);
 assert.equal(d.stats.dex,14);
 assert.equal(d.stats.con,16);
 assert.equal(d.stats.cha,11);
 assert.equal(d.speed,35);
 assert.equal(d.darkvision,60);
 // Equip gauntlets -> STR jumps to floor 19 (+4), WIS gains +1 -> 13
 c.items.push({id:gauntlets.id,name:gauntlets.name,qty:1,equipped:true});
 d=derived(c,cat);
 assert.equal(d.stats.str,19);
 assert.equal(d.mods.str,4);
 assert.equal(d.stats.wis,13);
 // Unequip gauntlets -> STR returns to 10, WIS returns to 12
 c.items[0].equipped=false;
 d=derived(c,cat);
 assert.equal(d.stats.str,10);
 assert.equal(d.stats.wis,12);
 // Floor never lowers a higher stat
 c.stats.str=20;
 c.items[0].equipped=true;
 assert.equal(derived(c,cat).stats.str,20);
});

test('custom skill proficiencies, expertise, skill choices, save proficiencies and flat save bonus update derived sheet',()=>{
 const bg=make({mode:'new',category:'backgrounds',edition:'2014',name:'Shadow Archivist',details:'Keeper of secrets.',effects:{skillProficiencies:['arcana'],skillExpertise:['stealth'],skillChoices:{count:1,from:['history','investigation']},saveProficiencies:['wis']}});
 const cloak=make({mode:'new',category:'items',edition:'2014',name:'Mantle of Warding',itemType:'Wondrous Item',rarity:'Uncommon',details:'+1 to all saves and AC.',effects:{saveBonus:1,acBonus:1,initiativeBonus:2,speedBonus:10,hpPerLevel:1}});
 const cat=pipeline(upsertCustom(upsertCustom([],bg),cloak));
 const c=character('2014','Fighter',5); // PB = +3
 c.stats={str:14,dex:14,con:12,int:12,wis:10,cha:10};
 c.background=bg.id;
 const skGroup=creationState(c,cat).groups.find(g=>g.source==='Shadow Archivist'&&g.type==='proficiency');
 assert.ok(skGroup);
 fill(c,skGroup,['skill-history']);
 const baseD=derived(c,cat);
 assert.equal(baseD.skillProficiencies.arcana,1);
 assert.equal(baseD.skillProficiencies.stealth,2);
 assert.equal(baseD.skillProficiencies.history,1);
 assert.equal(baseD.skillMods.stealth,2+3*2); // DEX +2 + 2*PB(3) = +8
 assert.ok(baseD.saveProficiencies.includes('wis'));
 assert.equal(baseD.saves.wis,0+3); // WIS +0 + PB 3
 // Equip cloak -> +1 to all saves, +1 AC, +2 init, +10 speed, +5 HP (level 5)
 c.items.push({id:cloak.id,name:cloak.name,qty:1,equipped:true});
 const eqD=derived(c,cat);
 assert.equal(eqD.saveBonus,1);
 assert.equal(eqD.saves.wis,0+3+1);
 assert.equal(eqD.saves.cha,0+1);
 assert.equal(eqD.ac,baseD.ac+1);
 assert.equal(eqD.initiative,baseD.initiative+2);
 assert.equal(eqD.speed,baseD.speed+10);
 assert.equal(eqD.hp,baseD.hp+5);
});

test('equipped custom weapons auto-generate attack and damage formulas and unequipping removes them',()=>{
 const blade=make({mode:'new',category:'items',edition:'2014',name:'Sunblade +2',itemType:'Weapon',rarity:'Rare',details:'A radiant finesse longsword.',effects:{weapon:{damage:'1d8',damageType:'radiant',ability:'finesse',magicBonus:2,properties:['finesse','versatile'],versatileDamage:'1d10',proficient:true}}});
 const bow=make({mode:'new',category:'items',edition:'2014',name:'Windstrike Longbow +1',itemType:'Weapon',rarity:'Uncommon',details:'A swift bow.',effects:{weapon:{damage:'1d8',damageType:'piercing',ability:'auto',magicBonus:1,properties:['ranged','heavy','two-handed'],proficient:true}}});
 const cat=pipeline(upsertCustom(upsertCustom([],blade),bow));
 const c=character('2014','Fighter',5); // PB +3
 c.stats={str:12,dex:18,con:14,int:10,wis:10,cha:10}; // STR +1, DEX +4
 c.items.push({id:blade.id,name:blade.name,qty:1,equipped:true});
 c.items.push({id:bow.id,name:bow.name,qty:1,equipped:true});
 const d=derived(c,cat);
 assert.equal(d.weaponAttacks.length,2);
 const sw=d.weaponAttacks.find(w=>w.id===blade.id);
 assert.equal(sw.ability,'dex'); // finesse chooses higher DEX (+4) over STR (+1)
 assert.equal(sw.toHit,4+3+2); // +9
 assert.equal(sw.damage,'1d8 + 6 radiant');
 assert.equal(sw.versatile,'1d10 + 6 radiant');
 const bw=d.weaponAttacks.find(w=>w.id===bow.id);
 assert.equal(bw.ability,'dex'); // ranged auto -> DEX
 assert.equal(bw.toHit,4+3+1); // +8
 assert.equal(bw.damage,'1d8 + 5 piercing');
 // Unequip blade -> only bow remains
 c.items[0].equipped=false;
 const d2=derived(c,cat);
 assert.equal(d2.weaponAttacks.length,1);
 assert.equal(d2.weaponAttacks[0].id,bow.id);
});

test('equipped custom armor, shield, and magic AC bonus compute AC accurately and respect acOverride',()=>{
 const halfPlate=make({mode:'new',category:'items',edition:'2014',name:'Mithral Half Plate +1',itemType:'Armor',rarity:'Rare',details:'Medium armor.',effects:{armor:{category:'medium',baseAC:15,maxDex:2,acBonus:1}}});
 const heavyPlate=make({mode:'new',category:'items',edition:'2014',name:'Plate Armor',itemType:'Armor',rarity:'Common',details:'Heavy armor.',effects:{armor:{category:'heavy',baseAC:18}}});
 const shield=make({mode:'new',category:'items',edition:'2014',name:'Aegis Shield +1',itemType:'Shield',rarity:'Rare',details:'Magic shield.',effects:{armor:{category:'shield',baseAC:2,acBonus:1}}});
 const ring=make({mode:'new',category:'items',edition:'2014',name:'Ring of Ward',itemType:'Ring',rarity:'Rare',details:'+1 AC.',effects:{acBonus:1}});
 let packs=[];for(const x of [halfPlate,heavyPlate,shield,ring])packs=upsertCustom(packs,x);
 const cat=pipeline(packs);
 const c=character('2014','Fighter',4);
 c.stats={str:16,dex:16,con:14,int:10,wis:10,cha:10}; // DEX +3
 assert.equal(derived(c,cat).ac,13); // unarmored 10 + 3
 // Half plate +1 (15 + min(3,2) + 1 = 18) + Shield +1 (2 + 1 = 3) + Ring (+1) = 22
 c.items.push({id:halfPlate.id,name:halfPlate.name,qty:1,equipped:true},{id:shield.id,name:shield.name,qty:1,equipped:true},{id:ring.id,name:ring.name,qty:1,equipped:true});
 assert.equal(derived(c,cat).ac,22);
 // Heavy plate (18 + 0 = 18) with shield (3) + ring (1) = 22; unequip halfPlate
 c.items[0].equipped=false;
 c.items.push({id:heavyPlate.id,name:heavyPlate.name,qty:1,equipped:true});
 assert.equal(derived(c,cat).ac,22);
 // Manual acOverride takes precedence
 c.acOverride=25;
 assert.equal(derived(c,cat).ac,25);
 c.acOverride=null;
 // Unequip all -> back to unarmored 13
 for(const it of c.items)it.equipped=false;
 assert.equal(derived(c,cat).ac,13);
});

test('damage resistances, immunities, vulnerabilities, and condition immunities aggregate without duplicates',()=>{
 const species=make({mode:'new',category:'races',edition:'2014',name:'Emberkin',details:'Fire-born.',effects:{resistances:['fire','necrotic'],vulnerabilities:['cold'],darkvision:60}});
 const feat=make({mode:'new',category:'feats',edition:'2014',name:'Venomproof',featType:'general',details:'Immune to poison.',effects:{resistances:['fire','acid'],immunities:['poison'],conditionImmunities:['poisoned']}});
 const item=make({mode:'new',category:'items',edition:'2014',name:'Frostguard Amulet',itemType:'Wondrous Item',rarity:'Rare',details:'Wards against lightning and charm.',effects:{resistances:['lightning','acid'],immunities:['poison'],conditionImmunities:['charmed','poisoned'],darkvision:120}});
 let packs=[];for(const x of [species,feat,item])packs=upsertCustom(packs,x);
 const cat=pipeline(packs);
 const c=character('2014','Fighter',4);
 c.race=species.id;
 c.feats.push(feat.id);
 c.items.push({id:item.id,name:item.name,qty:1,equipped:true});
 const d=derived(c,cat);
 assert.deepEqual(d.resistances.sort(),['acid','fire','lightning','necrotic']);
 assert.deepEqual(d.immunities,['poison']);
 assert.deepEqual(d.vulnerabilities,['cold']);
 assert.deepEqual(d.conditionImmunities.sort(),['charmed','poisoned']);
 assert.equal(d.darkvision,120);
 // Unequip item -> lightning, charmed removed, darkvision drops back to 60
 c.items[0].equipped=false;
 const d2=derived(c,cat);
 assert.deepEqual(d2.resistances.sort(),['acid','fire','necrotic']);
 assert.deepEqual(d2.conditionImmunities,['poisoned']);
 assert.equal(d2.darkvision,60);
});

test('buildCustomEntry and formFromRecord round-trip effects and validate errors without throwing',()=>{
 const form={mode:'new',category:'items',edition:'2024',name:'Flamebrand +1',itemType:'Weapon',rarity:'Rare',details:'Blazing sword.',effects:{acBonus:1,weapon:{damage:'1d8',damageType:'slashing',ability:'finesse',magicBonus:1,properties:['finesse','light'],proficient:true},resistances:['fire']}};
 const {entry,errors}=buildCustomEntry(form);
 assert.deepEqual(errors,[]);
 assert.deepEqual(entry.effects.weapon,{damage:'1d8',damageType:'slashing',ability:'finesse',magicBonus:1,properties:['finesse','light'],proficient:true});
 assert.deepEqual(entry.effects.resistances,['fire']);
 const back=formFromRecord(entry,'edit');
 assert.deepEqual(back.effects,entry.effects);
 // Invalid numeric effect reports error instead of throwing
 const bad=buildCustomEntry({...form,effects:{abilityFloors:{str:99}}});
 assert.ok(bad.errors.some(e=>/STR floor/i.test(e)));
});

// ---- SRD mechanical automation (built-in catalogue effects) ----
const srdItem=(name,ed='2014')=>{const row=data.find(x=>x.category==='items'&&x.name===name&&x.edition===ed&&x.referenceOnly!==true&&x.rights==='CC-BY-4.0');assert.ok(row,'SRD item '+name+' '+ed);return row;};
const equip=(c,...names)=>{for(const n of names){const r=srdItem(n,c.edition);c.items.push({id:r.id,name:r.name,qty:1,equipped:true,...(itemRequiresAttunement(r)?{attuned:true}:{})});}return c;};

test('SRD catalogue effects are only on SRD/open CC-BY entries',()=>{
 const withEffects=data.filter(r=>r.effects);
 assert.ok(withEffects.length>=250,'expected SRD effects, got '+withEffects.length);
 for(const r of withEffects){assert.notEqual(r.referenceOnly,true,r.id);assert.equal(r.rights,'CC-BY-4.0',r.id);}
});

test('SRD Plate + Shield + Cloak of Protection compute AC in both editions',()=>{
 for(const ed of ['2014','2024']){
  const c=character(ed,'Fighter',5);c.stats.dex=16;
  assert.equal(derived(c,data).ac,13);
  equip(c,'Plate Armor','Shield');
  assert.equal(derived(c,data).ac,20,ed); // 18 + 2
  equip(c,'Cloak of Protection');
  const d=derived(c,data);
  assert.equal(d.ac,21,ed);
  assert.equal(d.saves.dex,3+1,ed); // DEX +3 save (not proficient) + cloak +1
  c.items.find(i=>i.name==='Cloak of Protection').equipped=false;
  assert.equal(derived(c,data).ac,20,ed);
 }
 const m=character('2014','Wizard',1);m.stats.dex=16;equip(m,'Chain Shirt');
 assert.equal(derived(m,data).ac,15); // 13 + min(3,2)
 const l=character('2014','Rogue',1);l.stats.dex=16;equip(l,'Studded Leather Armor');
 assert.equal(derived(l,data).ac,15); // 12 + 3
});

test('SRD Rapier, Longsword and Longbow generate correct attacks',()=>{
 for(const ed of ['2014','2024']){
  const c=character(ed,'Fighter',1);c.stats={str:16,dex:12,con:12,int:10,wis:10,cha:10};
  equip(c,'Rapier','Longsword','Longbow');
  const d=derived(c,data),pb=d.pb;
  const rap=d.weaponAttacks.find(w=>w.name==='Rapier');
  assert.equal(rap.ability,'str');assert.equal(rap.toHit,3+pb);assert.equal(rap.damage,'1d8 + 3 piercing');
  const ls=d.weaponAttacks.find(w=>w.name==='Longsword');
  assert.equal(ls.damage,'1d8 + 3 slashing');assert.equal(ls.versatile,'1d10 + 3 slashing');
  const lb=d.weaponAttacks.find(w=>w.name==='Longbow');
  assert.equal(lb.ability,'dex');assert.equal(lb.toHit,1+pb);assert.equal(lb.damage,'1d8 + 1 piercing');
  c.stats.dex=18;
  assert.equal(derived(c,data).weaponAttacks.find(w=>w.name==='Rapier').ability,'dex');
 }
 const f=character('2014','Fighter',1);equip(f,'Sun Blade');
 const sb=derived(f,data).weaponAttacks[0];
 assert.equal(sb.magicBonus,2);assert.equal(sb.damageType,'radiant');
});

test('SRD ability-floor items raise scores without lowering higher scores',()=>{
 const c=character('2014','Fighter',1);c.stats.str=10;c.stats.con=20;c.stats.int=8;
 equip(c,'Gauntlets of Ogre Power','Amulet of Health','Headband of Intellect');
 let d=derived(c,data);
 assert.equal(d.stats.str,19);assert.equal(d.stats.con,20);assert.equal(d.stats.int,19);
 equip(c,'Belt of Storm Giant Strength');
 assert.equal(derived(c,data).stats.str,29);
 const g=character('2024','Fighter',1);g.stats.str=12;equip(g,'Gauntlets of Ogre Power');
 assert.equal(derived(g,data).stats.str,19);
 const rapier=character('2014','Fighter',1);rapier.stats.str=8;equip(rapier,'Gauntlets of Ogre Power','Longsword');
 assert.equal(derived(rapier,data).weaponAttacks[0].damage,'1d8 + 4 slashing');
});

test('SRD species resistances and darkvision automate; Dragonborn/2024 Tiefling choices stay manual',()=>{
 const t=character('2014','Warlock',1);t.race=find('races','Tiefling').id;
 assert.deepEqual(derived(t,data).resistances,['fire']);assert.equal(derived(t,data).darkvision,60);
 for(const n of ['Dwarf','Hill Dwarf','Mountain Dwarf','Stout Halfling']){const c=character('2014','Fighter',1);c.race=find('races',n).id;assert.deepEqual(derived(c,data).resistances,['poison'],n);}
 const dw=character('2024','Fighter',1);dw.race=find('races','Dwarf','2024').id;
 assert.deepEqual(derived(dw,data).resistances,['poison']);assert.equal(derived(dw,data).darkvision,120);
 const drow=character('2014','Wizard',1);drow.race=find('races','Drow').id;assert.equal(derived(drow,data).darkvision,120);
 const elf=character('2014','Wizard',1);elf.race=find('races','Elf').id;equip(elf,'Robe of Eyes');assert.equal(derived(elf,data).darkvision,120);
 const db=character('2014','Fighter',1);db.race=find('races','Dragonborn (Player\'s Handbook)').id;assert.deepEqual(derived(db,data).resistances,[]);
 const t2=character('2024','Warlock',1);t2.race=find('races','Tiefling','2024').id;assert.deepEqual(derived(t2,data).resistances,[]);assert.equal(derived(t2,data).darkvision,60);
 const p=character('2014','Fighter',1);equip(p,'Ring of Fire Resistance','Periapt of Proof against Poison','Red Dragon Scale Mail');
 const pd=derived(p,data);assert.deepEqual([...pd.resistances].sort(),['fire']);assert.deepEqual(pd.immunities,['poison']);assert.deepEqual(pd.conditionImmunities,['poisoned']);
});

test('SRD species and feat bonuses already handled by builder/engine are not double-counted',()=>{
 const tiefling=find('races','Tiefling');
 assert.deepEqual(tiefling.builder.bonuses,{int:1,cha:2});assert.equal(tiefling.effects.abilityBonuses,undefined);
 const t=character('2014','Warlock',1);t.race=tiefling.id;t.stats={str:10,dex:10,con:10,int:10,wis:10,cha:10};
 assert.equal(derived(t,data).stats.cha,12);assert.equal(derived(t,data).stats.int,11);
 const hd=character('2014','Fighter',4);hd.race=find('races','Hill Dwarf').id;const base=character('2014','Fighter',4);
 assert.equal(derived(hd,data).hp-derived(base,data).hp>=4,true);
 const d24=character('2024','Fighter',4);const hp0=derived(d24,data).hp;d24.race=find('races','Dwarf','2024').id;
 assert.equal(derived(d24,data).hp,hp0+4); // Dwarven Toughness once
 const alert=character('2024','Fighter',1);alert.feats.push(find('feats','Alert','2024').id);
 assert.equal(find('feats','Alert','2024').effects,undefined);
 assert.equal(derived(alert,data).initiative,derived(character('2024','Fighter',1),data).initiative+derived(alert,data).pb);
 for(const n of ['Tough','Mobile'])for(const r of data.filter(x=>x.category==='feats'&&x.name===n))assert.equal(r.effects,undefined,r.id);
 const tough=character('2014','Fighter',8);const th0=derived(tough,data).hp;tough.feats.push(find('feats','Tough').id);assert.equal(derived(tough,data).hp,th0+16);
 const vh=character('2014','Fighter');vh.race=find('races','Variant Human').id;assert.equal(find('races','Variant Human').effects,undefined);
});


test('Short Rest and Long Rest restore HP, spell slots, Pact Magic, Hit Dice, death saves, and class resources',()=>{
 // Fighter 17 / Warlock 5 (2014): Action Surge, Second Wind, Indomitable, Pact Magic, Hit Dice
 const fw=character('2014','Fighter',10);
 fw.classes.push({id:find('classes','Warlock').id,level:5,subclass:''});
 fw.currentHP=25;
 fw.usedSlots={1:0,2:0,3:0,4:0,5:0,6:0,7:0,8:0,9:0,pact:2};
 fw.usedHitDice={d6:0,d8:4,d10:6,d12:0};
 fw.usedResources={'second-wind':1,'action-surge':1,'indomitable':1};
 fw.deathSaves={successes:2,failures:1};
 let d=derived(fw,data);
 assert.equal(d.classResources.find(r=>r.id==='second-wind').max,1);
 assert.equal(d.classResources.find(r=>r.id==='action-surge').max,1);
 assert.equal(d.classResources.find(r=>r.id==='indomitable').max,1);
 assert.equal(d.hitDice.find(h=>h.die==='d10').remaining,4);
 assert.equal(d.hitDice.find(h=>h.die==='d8').remaining,1);

 const sr=applyShortRest(fw,d);
 assert.equal(fw.usedResources['second-wind']||0,0);
 assert.equal(fw.usedResources['action-surge']||0,0);
 assert.equal(fw.usedResources['indomitable'],1,'Indomitable is Long Rest only');
 assert.equal(fw.usedSlots.pact,0,'Pact Magic restores on Short Rest');
 assert.equal(fw.currentHP,25,'Short rest does not auto-reset HP');
 assert.match(sr.summary,/Second Wind/);assert.match(sr.summary,/Action Surge/);assert.match(sr.summary,/Pact Magic/);

 // Long Rest: restores HP, all slots, all resources, half total Hit Dice (15 -> 7, largest first), death saves
 fw.usedSlots.pact=2;
 const lr=applyLongRest(fw,derived(fw,data));
 assert.equal(fw.currentHP,derived(fw,data).hp);
 assert.equal(fw.usedSlots.pact,0);
 assert.equal(fw.usedResources['indomitable']||0,0);
 // 7 recovered from d10 (6 used -> 0 used) and remaining 1 from d8 (4 used -> 3 used)
 assert.equal(fw.usedHitDice.d10,0);
 assert.equal(fw.usedHitDice.d8,3);
 assert.deepEqual(fw.deathSaves,{successes:0,failures:0});
 assert.match(lr.summary,/7 Hit Dice/);

 // Barbarian 2014 vs 2024 Rage recovery on Short Rest
 const b14=character('2014','Barbarian',5);b14.usedResources={rage:3};
 applyShortRest(b14,derived(b14,data));
 assert.equal(b14.usedResources.rage,3,'2014 Barbarian does not recover Rage on Short Rest');
 const b24=character('2024','Barbarian',5);b24.usedResources={rage:3};
 applyShortRest(b24,derived(b24,data));
 assert.equal(b24.usedResources.rage,2,'2024 Barbarian recovers 1 Rage on Short Rest');

 // Monk Ki/Focus, Bard Inspiration (L1 Long vs L5 Short), Sorcerer Points, Paladin Lay on Hands & Channel Divinity, Druid Wild Shape
 const monk=character('2014','Monk',6);monk.usedResources={ki:4};
 assert.equal(derived(monk,data).classResources.find(r=>r.id==='ki').max,6);
 applyShortRest(monk,derived(monk,data));assert.equal(monk.usedResources.ki||0,0);

 const bard1=character('2014','Bard',1);bard1.stats.cha=16;bard1.usedResources={'bardic-inspiration':2};
 assert.equal(derived(bard1,data).classResources.find(r=>r.id==='bardic-inspiration').max,3);
 assert.equal(derived(bard1,data).classResources.find(r=>r.id==='bardic-inspiration').rest,'long');
 applyShortRest(bard1,derived(bard1,data));assert.equal(bard1.usedResources['bardic-inspiration'],2);

 const bard5=character('2014','Bard',5);bard5.stats.cha=18;bard5.usedResources={'bardic-inspiration':3};
 assert.equal(derived(bard5,data).classResources.find(r=>r.id==='bardic-inspiration').rest,'short');
 applyShortRest(bard5,derived(bard5,data));assert.equal(bard5.usedResources['bardic-inspiration']||0,0);

 const sorc=character('2014','Sorcerer',7);sorc.usedResources={'sorcery-points':5};
 assert.equal(derived(sorc,data).classResources.find(r=>r.id==='sorcery-points').max,7);
 applyShortRest(sorc,derived(sorc,data));assert.equal(sorc.usedResources['sorcery-points'],5);
 applyLongRest(sorc,derived(sorc,data));assert.equal(sorc.usedResources['sorcery-points']||0,0);

 const pal=character('2014','Paladin',5);pal.usedResources={'lay-on-hands':15,'channel-divinity-paladin':1};
 assert.equal(derived(pal,data).classResources.find(r=>r.id==='lay-on-hands').max,25);
 applyShortRest(pal,derived(pal,data));
 assert.equal(pal.usedResources['channel-divinity-paladin']||0,0);
 assert.equal(pal.usedResources['lay-on-hands'],15);
 applyLongRest(pal,derived(pal,data));assert.equal(pal.usedResources['lay-on-hands']||0,0);

 const druid=character('2014','Druid',4);druid.usedResources={'wild-shape':2};
 assert.equal(derived(druid,data).classResources.find(r=>r.id==='wild-shape').max,2);
 applyShortRest(druid,derived(druid,data));assert.equal(druid.usedResources['wild-shape']||0,0);

 // normalizeCharacter backward compatibility with legacy characters lacking new fields
 const legacy={schema:1,edition:'2014',name:'Legacy',classes:[{id:find('classes','Wizard').id,level:3,subclass:''}],stats:{str:10,dex:12,con:12,int:16,wis:10,cha:10},skills:{},spells:[],feats:[],items:[],attacks:[],features:[]};
 const norm=normalizeCharacter(legacy);
 assert.equal(norm.usedSlots[1],0);assert.equal(norm.usedSlots.pact,0);
 assert.equal(norm.usedHitDice.d6,0);assert.deepEqual(norm.usedResources,{});assert.deepEqual(norm.activeToggles,{});
});

test('Active combat toggles update AC, speed, resistances, melee STR damage, and notes without mutating base stats',()=>{
 const barb=character('2014','Barbarian',9);barb.guided=false;barb.stats={str:16,dex:14,con:16,int:10,wis:10,cha:10};
 equip(barb,'Greataxe','Longbow');
 const baseD=derived(barb,data);
 assert.equal(baseD.resistances.length,0);
 assert.equal(baseD.weaponAttacks.find(w=>w.name==='Greataxe').damage,'1d12 + 3 slashing');
 assert.equal(baseD.weaponAttacks.find(w=>w.name==='Longbow').damage,'1d8 + 2 piercing');

 barb.activeToggles={rage:true};
 const rageD=derived(barb,data);
 assert.ok(rageD.resistances.includes('bludgeoning')&&rageD.resistances.includes('piercing')&&rageD.resistances.includes('slashing'));
 // Level 9 Barbarian gets +3 rage damage on STR melee only, not ranged Longbow
 assert.equal(rageD.weaponAttacks.find(w=>w.name==='Greataxe').damage,'1d12 + 6 slashing');
 assert.equal(rageD.weaponAttacks.find(w=>w.name==='Longbow').damage,'1d8 + 2 piercing');

 // Mage Armor, Shield spell, Bladesong, Haste, Bless on a Wizard
 const wiz=character('2014','Wizard',5);wiz.guided=false;wiz.stats={str:8,dex:14,con:12,int:18,wis:10,cha:10};
 assert.equal(derived(wiz,data).ac,12);
 wiz.activeToggles={mageArmor:true};
 assert.equal(derived(wiz,data).ac,15,'Mage Armor sets unarmored AC to 13 + DEX (2)');
 wiz.activeToggles={mageArmor:true,shieldSpell:true};
 assert.equal(derived(wiz,data).ac,20,'Shield adds +5 AC');
 wiz.activeToggles={mageArmor:true,bladesong:true};
 let bd=derived(wiz,data);
 assert.equal(bd.ac,19,'Bladesong adds +INT (+4) AC');
 assert.equal(bd.speed,40,'Bladesong adds +10 ft. speed');
 wiz.activeToggles={mageArmor:true,haste:true,bless:true};
 let hd=derived(wiz,data);
 assert.equal(hd.ac,17,'Haste adds +2 AC');
 assert.equal(hd.speed,60,'Haste doubles speed');
 assert.ok(hd.combatNotes.some(n=>/Haste.*DEX/i.test(n)));
 assert.ok(hd.combatNotes.some(n=>/Bless.*\+1d4/i.test(n)));

 // Mage Armor does not apply when wearing armor
 equip(wiz,'Leather Armor');
 wiz.activeToggles={mageArmor:true};
 assert.equal(derived(wiz,data).ac,13,'Leather Armor (11 + 2 DEX) overrides Mage Armor');
});

test('Fighting Styles auto-apply (Defense, Archery, Dueling, Thrown Weapon Fighting) without false positives',()=>{
 // Unarmored Defense must NOT trigger Defense Fighting Style
 const barb=character('2014','Barbarian',3);barb.stats={str:14,dex:14,con:14,int:10,wis:10,cha:10};
 assert.deepEqual(derived(barb,data).fightingStyles,[]);

 // Defense: +1 AC only when wearing armor
 const f=character('2014','Fighter',3);f.guided=false;f.stats={str:16,dex:14,con:14,int:10,wis:10,cha:10};
 f.features=['Fighting Style: Defense'];
 assert.equal(derived(f,data).ac,12,'Defense does not apply unarmored');
 equip(f,'Chain Mail');
 assert.equal(derived(f,data).ac,17,'Chain Mail (16) + Defense (+1) = 17');

 // Archery (+2 ranged hit), Dueling (+2 1H melee only, not 2H versatile or Greatsword), Thrown (+2 thrown dmg)
 f.features=['Fighting Style: Archery','Dueling','Fighting Style: Thrown Weapon Fighting'];
 equip(f,'Longbow','Longsword','Greatsword','Javelin');
 const d=derived(f,data);
 assert.ok(d.fightingStyles.includes('archery')&&d.fightingStyles.includes('dueling')&&d.fightingStyles.includes('thrown'));
 const lb=d.weaponAttacks.find(w=>w.name==='Longbow');
 assert.equal(lb.toHit,2+2+2,'DEX(+2) + PB(+2) + Archery(+2)');
 assert.equal(lb.damage,'1d8 + 2 piercing','Dueling does not apply to ranged');
 const ls=d.weaponAttacks.find(w=>w.name==='Longsword');
 assert.equal(ls.damage,'1d8 + 5 slashing','STR(+3) + Dueling(+2) on 1H');
 assert.equal(ls.versatile,'1d10 + 3 slashing','Dueling does NOT apply to 2H versatile');
 const gs=d.weaponAttacks.find(w=>w.name==='Greatsword');
 assert.equal(gs.damage,'2d6 + 3 slashing','Dueling does NOT apply to two-handed');
 const jav=d.weaponAttacks.find(w=>w.name==='Javelin');
 assert.equal(jav.damage,'1d6 + 7 piercing','STR(+3) + Dueling(+2) + Thrown(+2)');
});

test('Cantrip scaling at levels 1, 5, 11, 17 and Spell Attack / Save DC math',()=>{
 assert.equal(cantripTier(1),1);assert.equal(cantripTier(4),1);
 assert.equal(cantripTier(5),2);assert.equal(cantripTier(10),2);
 assert.equal(cantripTier(11),3);assert.equal(cantripTier(16),3);
 assert.equal(cantripTier(17),4);assert.equal(cantripTier(20),4);

 const fireBolt=find('spells','Fire Bolt');
 const rayOfFrost=find('spells','Ray of Frost');
 const eldritchBlast=find('spells','Eldritch Blast');
 const light=find('spells','Light');

 assert.equal(scaleCantrip(fireBolt,1).scaled,'1d10 fire');
 assert.equal(scaleCantrip(fireBolt,5).scaled,'2d10 fire');
 assert.equal(scaleCantrip(fireBolt,11).scaled,'3d10 fire');
 assert.equal(scaleCantrip(fireBolt,17).scaled,'4d10 fire');
 assert.equal(scaleCantrip(rayOfFrost,11).scaled,'3d8 cold');
 assert.equal(scaleCantrip(eldritchBlast,1).scaled,'1 beam of 1d10 force');
 assert.equal(scaleCantrip(eldritchBlast,5).scaled,'2 beams of 1d10 force');
 assert.equal(scaleCantrip(eldritchBlast,11).scaled,'3 beams of 1d10 force');
 assert.equal(scaleCantrip(eldritchBlast,17).scaled,'4 beams of 1d10 force');
 assert.equal(scaleCantrip(light,11),null,'Utility cantrips have no damage scaling');

 // End-to-end derived() check on a level 11 Warlock/Wizard multiclass
 const lock=character('2014','Warlock',11);lock.guided=false;lock.stats.cha=18;
 lock.spells=[
  {id:eldritchBlast.id,name:eldritchBlast.name,level:0,prepared:true},
  {id:fireBolt.id,name:fireBolt.name,level:0,prepared:true},
  {id:light.id,name:light.name,level:0,prepared:true},
 ];
 const d=derived(lock,data);
 assert.equal(d.casting,'cha');
 assert.equal(d.spellAttack,8,'PB(+4) + CHA(+4)');
 assert.equal(d.spellDC,16,'8 + PB(+4) + CHA(+4)');
 assert.equal(d.cantripTier,3);
 assert.equal(d.scaledCantrips.length,2);
 assert.equal(d.scaledCantrips.find(s=>s.name==='Eldritch Blast').scaled,'3 beams of 1d10 force');
 assert.equal(d.scaledCantrips.find(s=>s.name==='Fire Bolt').scaled,'3d10 fire');
});


// ---- Smarter Builder & Item Rules ----

test('Attunement requirement gates effects and enforces 3-slot limit',()=>{
 const c=character('2014','Fighter',5);c.guided=false;c.stats.dex=14;
 const cloak=srdItem('Cloak of Protection');
 const plate=srdItem('Plate Armor');
 assert.equal(itemRequiresAttunement(cloak),true);
 assert.equal(itemRequiresAttunement(plate),false);

 // Non-attunement item applies when equipped
 c.items.push({id:plate.id,name:plate.name,qty:1,equipped:true});
 assert.equal(derived(c,data).ac,18);

 // Attunement item equipped-but-unattuned does NOT apply effects
 c.items.push({id:cloak.id,name:cloak.name,qty:1,equipped:true,attuned:false});
 let d=derived(c,data);
 assert.equal(d.ac,18,'Unattuned Cloak of Protection must not add AC');
 assert.equal(d.saves.dex,2,'Unattuned Cloak of Protection must not add save bonus');
 assert.equal(d.attunedCount,0);
 assert.equal(d.attunedMax,3);

 // Attuning activates effects
 c.items[1].attuned=true;
 d=derived(c,data);
 assert.equal(d.ac,19);
 assert.equal(d.saves.dex,3);
 assert.equal(d.attunedCount,1);

 // >3 attuned items triggers validation error
 for(const name of ['Gauntlets of Ogre Power','Amulet of Health','Headband of Intellect']){
  const r=srdItem(name);
  c.items.push({id:r.id,name:r.name,qty:1,equipped:true,attuned:true});
 }
 assert.equal(derived(c,data).attunedCount,4);
 const v=validate(c,data);
 assert.ok(v.errors.some(e=>e.includes('Too many attuned items (4 / 3)')),'Expected attunement limit error, got: '+v.errors.join('; '));

 // Backward compatibility in normalizeCharacter
 const norm=normalizeCharacter(JSON.parse(JSON.stringify(c)));
 assert.equal(norm.items[1].attuned,true);
});

test('Artificer L10/14/18, Mystic Conflux, and custom attunementSlotsBonus stack cleanly',async()=>{
 const {buildCustomEntry,combineCatalogue}=await import('../custom-content.mjs');
 const artClass={id:'local:classes:2014:artificer',name:'Artificer',category:'classes',edition:'2014',source:'Homebrew',rights:'Author-owned',hitDie:8,saves:['con','int'],details:['Artificer test class.']};
 const bonusRing=buildCustomEntry({mode:'new',category:'items',edition:'2014',name:'Ring of Extra Attunement',itemType:'Ring',rarity:'Rare',details:'+1 attunement slot.',effects:{attunementSlotsBonus:1}}).entry;
 const mysticFeat=buildCustomEntry({mode:'new',category:'feats',edition:'2014',name:'Mystic Conflux',details:'You can attune to up to four magic items.'}).entry;
 const mysticExplicit=buildCustomEntry({mode:'new',category:'feats',edition:'2014',name:'Mystic Conflux (Explicit)',details:'+1 attunement slot.',effects:{attunementSlotsBonus:1}}).entry;
 const cat=combineCatalogue(data,[{id:'local-custom-entries',name:'My custom content',entries:[artClass,bonusRing,mysticFeat,mysticExplicit]}]);

 // Artificer scaling: L9 -> 3, L10 -> 4, L14 -> 5, L18 -> 6
 const a=newCharacter('art','2014');a.classes=[{id:artClass.id,level:9,subclass:''}];
 assert.equal(derived(a,cat).attunedMax,3);
 a.classes[0].level=10;assert.equal(derived(a,cat).attunedMax,4);
 a.classes[0].level=14;assert.equal(derived(a,cat).attunedMax,5);
 a.classes[0].level=18;assert.equal(derived(a,cat).attunedMax,6);

 // Mystic Conflux adds +1 (without double-counting if explicit attunementSlotsBonus is present)
 a.feats=[mysticFeat.id];
 assert.equal(derived(a,cat).attunedMax,7);
 a.feats=[mysticExplicit.id];
 assert.equal(derived(a,cat).attunedMax,7,'Mystic Conflux with explicit attunementSlotsBonus must not double-count');

 // Custom attunementSlotsBonus stacks on top of Artificer + Mystic Conflux
 a.items=[{id:bonusRing.id,name:bonusRing.name,qty:1,equipped:true}];
 assert.equal(derived(a,cat).attunedMax,8);

 // normalizePack validates attunementSlotsBonus
 assert.throws(()=>normalizePack({schema:1,entries:[{...bonusRing,effects:{attunementSlotsBonus:99}}]}),/attunementSlotsBonus/);
});

test('requiresUnarmored and requiresNoShield prevent Bracers of Defense from stacking with armor or shield',()=>{
 for(const ed of ['2014','2024']){
  const c=character(ed,'Fighter',5);c.guided=false;c.stats.dex=16;
  const bracers=srdItem('Bracers of Defense',ed);
  c.items.push({id:bracers.id,name:bracers.name,qty:1,equipped:true,attuned:true});
  assert.equal(derived(c,data).ac,15,ed+' unarmored + Bracers of Defense = 10 + 3 + 2');

  // Equipping Plate drops Bracers bonus
  const plate=srdItem('Plate Armor',ed);
  c.items.push({id:plate.id,name:plate.name,qty:1,equipped:true});
  assert.equal(derived(c,data).ac,18,ed+' Plate Armor disables Bracers of Defense');

  // Removing Plate and equipping Shield also disables Bracers bonus
  c.items.pop();
  const shield=srdItem('Shield',ed);
  c.items.push({id:shield.id,name:shield.name,qty:1,equipped:true});
  assert.equal(derived(c,data).ac,15,ed+' Shield disables Bracers of Defense (13 + 2 shield, not 17)');
 }
});

test('Restricted ASI choices and capped ability bonuses (Belt of Dwarvenkind & Ioun Stones)',async()=>{
 const {buildCustomEntry,combineCatalogue}=await import('../custom-content.mjs');
 // Half-feat restricted to STR or DEX
 const halfFeat=buildCustomEntry({mode:'new',category:'feats',edition:'2014',name:'Nimble Brawler',details:'+1 STR or DEX.',effects:{asiChoices:{preset:'1',abilities:['str','dex']}}}).entry;
 // 2024-style 3-stat background
 const bg3=buildCustomEntry({mode:'new',category:'backgrounds',edition:'2024',name:'Guild Smith',details:'+2/+1 or +1/+1/+1 to STR, CON, or CHA.',effects:{asiChoices:{preset:'2-1-or-1-1-1',abilities:['str','con','cha']}}}).entry;
 const cat=combineCatalogue(data,[{id:'local-custom-entries',name:'My custom content',entries:[halfFeat,bg3]}]);

 const f=character('2024','Fighter',1);f.background=bg3.id;f.stats={str:10,dex:10,con:10,int:10,wis:10,cha:10};
 const bgGroup=creationState(f,cat).groups.find(g=>g.source==='Guild Smith'&&g.type==='asi');
 assert.ok(bgGroup,'Background ASI group present');
 // 3 abilities => 6 (+2/+1) + 1 (+1/+1/+1) = 7 options, all using only str/con/cha
 assert.equal(bgGroup.options.length,7);
 for(const o of bgGroup.options)for(const k of Object.keys(o.bonuses))assert.ok(['str','con','cha'].includes(k),k);

 // Half-feat restricted to str/dex
 const c14=character('2014','Fighter',4);c14.stats={str:14,dex:14,con:10,int:10,wis:10,cha:10};
 const advGroup=creationState(c14,cat).groups.find(g=>g.type==='advancement');
 c14.creationChoices[advGroup.key]=['feat:'+halfFeat.id];
 const featGroup=creationState(c14,cat).groups.find(g=>g.source==='Nimble Brawler'&&g.type==='ability');
 assert.deepEqual(featGroup.options.map(o=>o.id),['str','dex']);

 // Capped ability bonuses: SRD Belt of Dwarvenkind (CON +2 up to 20)
 for(const ed of ['2014','2024']){
  const b=character(ed,'Fighter',5);b.guided=false;
  const belt=srdItem('Belt of Dwarvenkind',ed);
  b.items.push({id:belt.id,name:belt.name,qty:1,equipped:true,attuned:true});
  b.stats.con=16;assert.equal(derived(b,data).stats.con,18,ed+' CON 16 -> 18');
  b.stats.con=19;assert.equal(derived(b,data).stats.con,20,ed+' CON 19 -> 20');
  b.stats.con=20;assert.equal(derived(b,data).stats.con,20,ed+' CON 20 -> 20');
  b.stats.con=22;assert.equal(derived(b,data).stats.con,22,ed+' CON 22 stays 22');
  assert.equal(derived(b,data).darkvision,60,ed);
  assert.ok(derived(b,data).resistances.includes('poison'),ed);
 }

 // SRD Ioun Stone of Agility (DEX +2 up to 20)
 const io=character('2014','Rogue',5);io.guided=false;io.stats.dex=19;
 const stone=srdItem('Ioun Stone of Agility','2014');
 io.items.push({id:stone.id,name:stone.name,qty:1,equipped:true,attuned:true});
 assert.equal(derived(io,data).stats.dex,20);
});

test('Choice-based resistances work for Dragonborn, 2024 Tiefling, Ring & Armor of Resistance',()=>{
 // Dragonborn (2014 & 2024)
 for(const [ed,raceName] of [['2014',"Dragonborn (Player's Handbook)"],['2024','Dragonborn']]){
  const c=character(ed,'Fighter',1);c.race=find('races',raceName,ed).id;
  const g=creationState(c,data).groups.find(x=>x.type==='resistance');
  assert.ok(g,ed+' Dragonborn resistance choice group');
  assert.deepEqual(g.options.map(o=>o.id),['acid','cold','fire','lightning','poison']);
  c.creationChoices[g.key]=['cold'];
  assert.ok(derived(c,data).resistances.includes('cold'),ed+' Dragonborn cold resistance');
 }

 // 2024 Tiefling
 const t24=character('2024','Warlock',1);t24.race=find('races','Tiefling','2024').id;
 const tg=creationState(t24,data).groups.find(x=>x.type==='resistance');
 assert.deepEqual(tg.options.map(o=>o.id),['fire','necrotic','poison']);
 t24.creationChoices[tg.key]=['necrotic'];
 assert.ok(derived(t24,data).resistances.includes('necrotic'));

 // Ring of Resistance & Armor of Resistance (inline item resistance picker)
 for(const [ed,itemName] of [['2014','Ring of Resistance'],['2024','Ring of Resistance'],['2014','Armor of Resistance'],['2024','Armor of Resistance']]){
  const c=character(ed,'Fighter',5);c.guided=false;
  const r=srdItem(itemName,ed);
  c.items.push({id:r.id,name:r.name,qty:1,equipped:true,attuned:false,resistance:'cold'});
  if(itemRequiresAttunement(r)){
   assert.deepEqual(derived(c,data).resistances,[],ed+' '+itemName+' unattuned should not grant resistance');
   c.items[0].attuned=true;
  }
  assert.deepEqual(derived(c,data).resistances,['cold'],ed+' '+itemName+' grants chosen cold resistance when active');
 }
});

test('Level-gated effects (minLevel and tieredEffects) respect class and character levels',async()=>{
 const {buildCustomEntry,combineCatalogue}=await import('../custom-content.mjs');
 const sub=buildCustomEntry({
  mode:'new',category:'subclasses',edition:'2014',name:'Plague Ward',parent:'Fighter',
  details:'Level 7 grants poison immunity.',
  effects:{minLevel:7,immunities:['poison'],conditionImmunities:['poisoned']},
 }).entry;
 const race=buildCustomEntry({
  mode:'new',category:'races',edition:'2014',name:'Starborn',
  details:'Gains darkvision at 5 and necrotic resistance at 10.',
  effects:{tieredEffects:[{minLevel:5,darkvision:60},{minLevel:10,resistances:['necrotic']}]},
 }).entry;
 const cat=combineCatalogue(data,[{id:'local-custom-entries',name:'My custom content',entries:[sub,race]}]);

 // Fighter 3 / Wizard 4 (total level 7, but Fighter level is only 3 -> subclass L7 effect MUST stay inactive)
 const c=character('2014','Fighter',3);c.guided=false;c.classes[0].subclass=sub.id;
 c.classes.push({id:find('classes','Wizard','2014').id,level:4,subclass:''});
 c.race=race.id;
 let d=derived(c,cat);
 assert.deepEqual(d.immunities,[],'Subclass minLevel 7 must use class level (3), not total level (7)');
 assert.equal(d.darkvision,60,'Species tiered effect minLevel 5 activates at total level 7');
 assert.deepEqual(d.resistances,[],'Species tiered effect minLevel 10 not active yet at total level 7');

 // Raise Fighter to 7 (total 11): both subclass L7 immunity and species L10 resistance activate
 c.classes[0].level=7;
 d=derived(c,cat);
 assert.deepEqual(d.immunities,['poison']);
 assert.deepEqual(d.conditionImmunities,['poisoned']);
 assert.ok(d.resistances.includes('necrotic'));
});
