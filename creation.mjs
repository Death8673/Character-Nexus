import {classSpellMember,thirdCaster,profaneSoul,profaneMagic} from './spell-rules.mjs';
// Deterministic creation choices: never mutate catalogue records or write grants into manual fields.
const ABILITIES=['str','dex','con','int','wis','cha'];
const DAMAGE_TYPES=['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'];
const SKILL_KEYS=['acrobatics','animalHandling','arcana','athletics','deception','history','insight','intimidation','investigation','medicine','nature','perception','performance','persuasion','religion','sleightOfHand','stealth','survival'];
const camelToKebab=k=>String(k).replace(/([A-Z])/g,'-$1').toLowerCase();
const skillLabel=k=>String(k).replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase());
const effectSkillObj=(k,expertise=false)=>({id:'skill-'+camelToKebab(k),name:'Skill: '+skillLabel(k),...(expertise?{expertise:true}:{})});
function activeEffectBlocks(ef,currentLevel=1){
 if(!ef||typeof ef!=='object')return [];
 const out=[];
 if(currentLevel>=Number(ef.minLevel||1))out.push(ef);
 if(Array.isArray(ef.tieredEffects)){
  for(const t of ef.tieredEffects)if(t&&typeof t==='object'&&currentLevel>=Number(t.minLevel||1))out.push(t);
 }
 return out;
}
function asiPresetOptions(preset,allowedAbilities){
 const pool=Array.isArray(allowedAbilities)&&allowedAbilities.length?ABILITIES.filter(a=>allowedAbilities.includes(a)):ABILITIES;
 const opts=[];
 if(preset==='2-1'||preset==='2-1-or-1-1-1'){
  for(const a of pool)for(const b of pool)if(a!==b)opts.push({id:a+'2-'+b+'1',name:a.toUpperCase()+' +2, '+b.toUpperCase()+' +1',bonuses:{[a]:2,[b]:1}});
 }
 if(preset==='1-1-1'||preset==='2-1-or-1-1-1'){
  for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++)for(let k=j+1;k<pool.length;k++){
   const a=pool[i],b=pool[j],c=pool[k];
   opts.push({id:a+'1-'+b+'1-'+c+'1',name:a.toUpperCase()+' +1, '+b.toUpperCase()+' +1, '+c.toUpperCase()+' +1',bonuses:{[a]:1,[b]:1,[c]:1}});
  }
 }
 return opts;
}
function effectChoices(ef){
 if(!ef)return [];
 const out=[];
 const asiPreset=typeof ef.asiChoices==='string'?ef.asiChoices:(ef.asiChoices?.preset||ef.asiChoices?.type||'');
 const rawPool=Array.isArray(ef.asiChoices?.abilities)&&ef.asiChoices.abilities.length?ef.asiChoices.abilities:(Array.isArray(ef.asiAbilities)&&ef.asiAbilities.length?ef.asiAbilities:ABILITIES);
 const asiPool=ABILITIES.filter(a=>rawPool.includes(a));
 const effectivePool=asiPool.length?asiPool:ABILITIES;
 const lvl=Number(ef.minLevel||1);
 if(asiPreset==='1'){
  out.push({label:'Ability score increase (+1)',choose:1,type:'ability',level:lvl,options:effectivePool.map(a=>({id:a,name:a.toUpperCase()+' +1',bonus:1,max:20}))});
 }else if(['2-1','1-1-1','2-1-or-1-1-1'].includes(asiPreset)){
  const labels={'2-1':'Ability score increases (+2 / +1)','1-1-1':'Ability score increases (+1 / +1 / +1)','2-1-or-1-1-1':'Ability score increases (+2/+1 or +1/+1/+1)'};
  const opts=asiPresetOptions(asiPreset,effectivePool);
  if(opts.length)out.push({label:labels[asiPreset],choose:1,type:'asi',level:lvl,options:opts});
 }
 if(ef.skillChoices&&Number(ef.skillChoices.count)>0){
  const list=(Array.isArray(ef.skillChoices.from)&&ef.skillChoices.from.length?ef.skillChoices.from:SKILL_KEYS).filter(k=>SKILL_KEYS.includes(k));
  if(list.length)out.push({label:'Skill proficiency',choose:Math.min(list.length,Number(ef.skillChoices.count)),type:'proficiency',level:lvl,options:list.map(k=>effectSkillObj(k))});
 }
 if(ef.resistanceChoice&&Number(ef.resistanceChoice.count)>0){
  const list=(Array.isArray(ef.resistanceChoice.from)&&ef.resistanceChoice.from.length?ef.resistanceChoice.from:DAMAGE_TYPES).map(x=>String(x).toLowerCase()).filter(x=>DAMAGE_TYPES.includes(x));
  if(list.length)out.push({label:'Damage resistance',choose:Math.min(list.length,Number(ef.resistanceChoice.count)),type:'resistance',level:lvl,options:list.map(t=>({id:t,name:t[0].toUpperCase()+t.slice(1)}))});
 }
 return out;
}

const skillKey=id=>id?.startsWith('skill-')?id.slice(6).replace(/-([a-z])/g,(_,c)=>c.toUpperCase()):null;
const commonLanguages=['Common','Common Sign Language','Draconic','Dwarvish','Elvish','Giant','Gnomish','Goblin','Halfling','Orc'].map(name=>({id:name.toLowerCase().replaceAll(' ','-'),name}));
const uniq=a=>[...new Set(a)];
const normalized=s=>String(s||'').toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]/g,'');
const profKey=o=>normalized(String(o?.name||o?.id||'').replace(/^(Tool|Skill): /i,''));
export function subclassMatches(sub,cls){if(!sub||!cls||sub.category!=='subclasses'||sub.edition!==cls.edition)return false;const parent=sub.parent||'';return parent===cls.id||normalized(parent)===normalized(cls.name)||parent.startsWith('srd:classes:')&&normalized(parent.split(':').at(-1))===normalized(cls.name);}

const allowed=(r,edition)=>r?.edition===edition&&!r.disabled&&r.approval!=='denied'&&((r.approval!=='reference-only'&&!r.referenceOnly)||r.approval==='allowed');
const totalLevel=c=>c.classes.reduce((n,x)=>n+Number(x.level),0);
const spellFilterMatches=(r,f,edition)=>r.category==='spells'&&allowed(r,edition)&&(!f.levels||f.levels.includes(Number(r.level)))&&(!f.names||f.names.some(n=>normalized(n)===normalized(r.name)))&&(!f.schools||f.schools.some(n=>normalized(n)===normalized(r.school)))&&(!f.classes||f.classes.some(n=>classSpellMember(r,n,edition)))&&(!f.ritual||r.ritual===true)&&(!f.attack||/spell attack/i.test((r.details||[]).join(' ')));
const choiceValues=(c,key)=>Array.isArray(c.creationChoices?.[key])?c.creationChoices[key]:[];
export function creationState(c,data){
 const byId=new Map(data.map(x=>[x.id,x])),ancestryLevel=totalLevel(c),baseSaves=byId.get(c.classes[0]?.id)?.saves||[],fixed=[],features=[],langs=[],groups=[],missing=[],skills={},bonuses=Object.fromEntries(ABILITIES.map(a=>[a,0])),originFeats=[],seen=new Set(),warnings=[],saveGrants=[],grantedSpellNames=[],featApplications=[],resistances=[];
 const addFeature=(f,source,level)=>{if((f.level||1)<=level)features.push({...f,source});};
 function grants(b,source,level){if(!b)return;for(const p of b.proficiencies||[])fixed.push(p);for(const p of b.languages||[])langs.push(p);for(const [a,n] of Object.entries(b.bonuses||{}))if(a in bonuses)bonuses[a]+=n;for(const f of b.features||[])addFeature(f,source,level);for(const [at,...spells] of b.grantedSpells||[])if(at<=level)grantedSpellNames.push(...spells);if(b.originFeat)originFeats.push({name:b.originFeat,note:b.originFeatNote||''});}
 function addGroups(b,prefix,source,level){for(const [i,g] of (b?.choices||[]).entries())if((g.level||1)<=level)groups.push({...g,key:prefix+':'+i,source});}
 function applyEffects(ef,key,srcName,markSkills=false,currentLevel=1){
  if(!ef)return;
  const blocks=activeEffectBlocks(ef,currentLevel);
  blocks.forEach((blk,idx)=>{
   for(const [a,n] of Object.entries(blk.abilityBonuses||{}))if(a in bonuses&&Number.isFinite(Number(n)))bonuses[a]+=Number(n);
   for(const k of blk.skillProficiencies||[])if(SKILL_KEYS.includes(k)){const o=effectSkillObj(k);fixed.push(o);if(markSkills){seen.add(o.id);seen.add('prof:'+profKey(o));skills[k]=Math.max(skills[k]||0,1);}}
   for(const k of blk.skillExpertise||[])if(SKILL_KEYS.includes(k)){const o=effectSkillObj(k,true);fixed.push(o);if(markSkills){seen.add(o.id);seen.add('prof:'+profKey(o));skills[k]=2;}}
   for(const a of blk.saveProficiencies||[])if(ABILITIES.includes(a))saveGrants.push(a);
   const ec=effectChoices(blk);if(ec.length)addGroups({choices:ec},key+':effects'+(idx?':t'+idx:''),srcName,currentLevel);
  });
 }
 function source(record,key,level=1,multi=false){if(!record)return;const b=record.builder,ef=record.effects;if(!b&&!ef){missing.push(record.name);return;}if(b){if(b.partial)missing.push(record.name+' (partial)');const grant=multi?b.multi||{}:b;grants(grant,record.name,level);if(multi)for(const f of b.features||[])addFeature(f,record.name,level);addGroups(grant,key,record.name,level);if(multi){const progression=b.progressionChoices||[];addGroups({choices:progression},key+':progression',record.name,level);for(const [i,g] of (b.choices||[]).entries())if((g.level||1)<=level&&((g.level||1)>1||['feature','option'].includes(g.type))&&!progression.some(x=>x.label===g.label&&(x.level||1)===(g.level||1)))groups.push({...g,key:key+':extra-progression:'+i,source:record.name});}}if(ef&&!multi)applyEffects(ef,key,record.name,false,level);}
 // Fixed grants from background and ancestry are known before class skill choices.
 source(byId.get(c.background),'background:'+c.background,ancestryLevel);source(byId.get(c.race),'race:'+c.race,totalLevel(c));
 c.classes.forEach((x,i)=>{let e=byId.get(x.id);source(e,'class:'+x.id,x.level,i>0);let sub=byId.get(x.subclass);if(subclassMatches(sub,e)&&x.level>=(e?.builder?.subclassLevel??(c.edition==='2024'?3:({Cleric:1,Druid:2,Sorcerer:1,Warlock:1,Wizard:2}[e?.name]||3))))source(sub,'subclass:'+sub.id,x.level);});
 // Official 2024 starting language rules (two additional standard languages).
 if(c.edition==='2024'){langs.push({id:'common',name:'Common'});groups.push({key:'standard-languages',label:'Additional languages',type:'language',choose:2,options:commonLanguages,source:'2024 character creation'});}
 for(const p of fixed){const k=skillKey(p.id);if(k){if(seen.has(p.id)&&c.edition==='2014'){const keys=['acrobatics','animal-handling','arcana','athletics','deception','history','insight','intimidation','investigation','medicine','nature','perception','performance','persuasion','religion','sleight-of-hand','stealth','survival'];const duplicates=groups.filter(g=>g.key.startsWith('replacement:')).length;groups.push({key:'replacement:'+duplicates,label:'Replace duplicate skill proficiency',source:'2014 character creation',type:'proficiency',choose:1,options:keys.map(id=>({id:'skill-'+id,name:id.replaceAll('-',' ')}))});}skills[k]=Math.max(skills[k]||0,p.expertise?2:1);}seen.add(p.id);seen.add('prof:'+profKey(p));}
 for(const l of langs)seen.add('language:'+l.id);
 // Heritage first so its fixed grants and nested choices are resolved before choosing skills.
 groups.sort((a,b)=>Number(b.type==='heritage')-Number(a.type==='heritage'));
 let resolved=[];
 function applyFeat(f,key,note=''){
  if((!f?.builder&&!f?.effects)||!allowed(f,c.edition)){if(f?.name)warnings.push('Feat requires staff approval: '+f.name);return;}
  if(f.builder){
   if(f.builder.partial)missing.push(f.name+' (partial)');
   grants(f.builder,f.name,1);for(const p of f.builder.proficiencies||[]){seen.add(p.id);seen.add('prof:'+profKey(p));let k=skillKey(p.id);if(k)skills[k]=Math.max(skills[k]||0,1);}
   for(const l of f.builder.languages||[])seen.add('language:'+l.id);
   const featBuilder=note&&f.name==='Magic Initiate'?{...f.builder,choices:(f.builder.choices||[]).map(g=>g.label==='Magic Initiate class'?{...g,options:g.options.filter(o=>o.name===note)}:g)}:f.builder;addGroups(featBuilder,key,f.name,1);
  }
  if(f.effects)applyEffects(f.effects,key,f.name,true,ancestryLevel);
  featApplications.push(f.name);
 }
 for(const f of originFeats.slice())applyFeat(data.find(r=>r.category==='feats'&&r.edition===c.edition&&r.name===f.name&&!r.disabled&&r.approval!=='denied'),'origin:'+f.name,f.note);
 if(c.edition==='2014'&&byId.get(c.race)?.builder?.startingFeat){const options=data.filter(f=>f.category==='feats'&&f.edition==='2014'&&f.builder&&!f.disabled&&!f.referenceOnly&&f.approval!=='denied').map(f=>({id:f.id,name:f.name}));groups.push({key:'variant-human-feat',source:'Variant Human',label:'Starting feat',type:'originfeat',choose:1,options});}


 if(c.edition==='2024'&&features.some(f=>f.name==='Versatile'&&f.source==='Human')){
  const options=data.filter(f=>f.category==='feats'&&f.edition==='2024'&&f.builder?.featType==='origin'&&!f.disabled&&f.approval!=='denied'&&!originFeats.some(v=>v.name===f.name)).map(f=>({id:f.id,name:f.name}));
  groups.push({key:'human-origin-feat',source:'Human',label:'Origin feat',type:'originfeat',choose:1,options});
 }
 function resolveGroups(start){for(let i=start;i<groups.length;i++){
  let g=groups[i],values=uniq(choiceValues(c,g.key)),options=g.options||[],used=[];
  if(g.countByPB)g={...g,choose:2+Math.floor((Math.max(1,ancestryLevel)-1)/4)};
  if(g.type==='spell-grant')options=[...new Map(data.filter(r=>spellFilterMatches(r,g.spellFilter||{},c.edition)).map(r=>[normalized(r.name),{id:r.id,name:r.name,level:r.level}])).values()].sort((a,b)=>a.name.localeCompare(b.name));
  if(g.type==='named-feat')options=options.flatMap(o=>{const f=data.find(r=>r.category==='feats'&&r.name===o.name&&allowed(r,c.edition)&&r.builder);return f?[{...o,id:f.id}]:[]});
  if(g.type==='weapon-mastery')options=options.filter(o=>fixed.some(p=>normalized(p.name)===normalized(o.name)||normalized(p.name)==='martialweapons'&&o.martial||normalized(p.name)==='simpleweapons'&&!o.martial));
  let valid=options.filter(o=>!((g.type==='proficiency'&&(seen.has(o.id)||seen.has('prof:'+profKey(o))))||(g.type==='language'&&seen.has('language:'+o.id))||(g.type==='resistance'&&seen.has('resistance:'+o.id))||(['feature','option'].includes(g.type)&&seen.has('feature:'+o.id))||(g.type==='expertise'&&skills[o.id]!==1)||(['skill-expertise','proficiency-or-expertise'].includes(g.type)&&skills[skillKey(o.id)]===2)||(g.type==='originfeat'&&!featEligible(byId.get(o.id),c,data,{bonuses,features,proficiencies:fixed}))||(g.type==='ability'&&(Number(c.stats[o.id])+bonuses[o.id]+(o.bonus||1)>(o.max||20)||o.save&&c.edition==='2024'&&(baseSaves.includes(o.id)||saveGrants.includes(o.id))))||(g.type==='asi'&&Object.entries(o.bonuses||{}).some(([a,n])=>Number(c.stats[a])+bonuses[a]+n>20))));
  for(const v of values){if(used.length>=g.choose)break;let o=valid.find(o=>o.id===v);if(!o)continue;used.push(v);
   if(['proficiency','skill-expertise','proficiency-or-expertise'].includes(g.type)){fixed.push(o);seen.add(o.id);seen.add('prof:'+profKey(o));let k=skillKey(o.id);if(k)skills[k]=Math.max(skills[k]||0,g.type==='skill-expertise'||g.type==='proficiency-or-expertise'&&skills[k]===1?2:1);}
   if(g.type==='language'){langs.push(o);seen.add('language:'+o.id);}
    if(g.type==='resistance'){resistances.push(o.id);seen.add('resistance:'+o.id);}
   if(['feature','option'].includes(g.type)){seen.add('feature:'+o.id);if(o.grantedSpells)grantedSpellNames.push(...o.grantedSpells);if(o.feature)addFeature(o.feature,g.source,999);else addFeature({name:o.name,level:g.level||1,details:[]},g.source,999);}
   if(g.type==='spell-grant')grantedSpellNames.push(o.name);
   if(g.type==='weapon-mastery')addFeature({name:'Weapon mastery: '+o.name,level:g.level||1,details:['Chosen mastery weapon.']},g.source,999);
   if(['originfeat','named-feat'].includes(g.type)){originFeats.push({name:o.name,note:g.source});applyFeat(byId.get(o.id),g.key+':'+o.id);}
   if(g.type==='ability'&&o.id in bonuses){bonuses[o.id]+=o.bonus||1;if(o.save)saveGrants.push(o.id);}if(g.type==='expertise')skills[o.id]=2;
   if(g.type==='asi')for(const [a,n] of Object.entries(o.bonuses||{}))if(a in bonuses)bonuses[a]+=n;
   if(g.type==='heritage'&&o.grants){grants(o.grants,g.source+' / '+o.name,ancestryLevel);for(const p of o.grants.proficiencies||[]){seen.add(p.id);let k=skillKey(p.id);if(k)skills[k]=Math.max(skills[k]||0,1);}for(const l of o.grants.languages||[])seen.add('language:'+l.id);addGroups(o.grants,g.key+':'+o.id,g.source+' / '+o.name,ancestryLevel);}
  }
  if(valid.length<g.choose){warnings.push(g.source+': '+g.label+' needs manual review ('+valid.length+' eligible catalogue options for '+g.choose+' choices).');resolved.push({...g,options:valid,selected:used,manualReview:true});}else resolved.push({...g,options:valid,selected:used});
 }}
 resolveGroups(0);
 // Expertise only grants expertise to proficient skills, not an extra proficiency.
 for(const x of c.classes){let e=byId.get(x.id);if(!e?.builder)continue;let levels=e.name==='Rogue'?[1,6]:e.name==='Bard'?(c.edition==='2024'?[2,9]:[3,10]):[];for(const l of levels.filter(l=>x.level>=l)){let key='expertise:'+x.id+':'+l,options=Object.entries(skills).filter(([,n])=>n===1).map(([k])=>({id:k,name:k.replace(/([A-Z])/g,' $1').replace(/^./,a=>a.toUpperCase())}));let selected=uniq(choiceValues(c,key)).filter(v=>options.some(o=>o.id===v)).slice(0,2);for(const k of selected)skills[k]=2;resolved.push({key,label:'Expertise (level '+l+')',source:e.name,type:'expertise',choose:2,options,selected});}}

 // Each ASI level is an actual choice, not a free unlimited feat entry.
 const selectedFeats=[];
 for(const x of c.classes){
  const e=byId.get(x.id);if(!e)continue;
  const standard=['Artificer','Barbarian','Bard','Cleric','Druid','Fighter','Monk','Paladin','Ranger','Rogue','Sorcerer','Warlock','Wizard','Magus','Kindred','Blood Hunter','Pugilist'];
  const schedule=standard.includes(e.name)?[4,8,12,16,19,...(e.name==='Fighter'?[6,14]:e.name==='Rogue'?[10]:[])]:[];
  const levels=uniq([...schedule,...(e.builder?.features||[]).filter(f=>/^(ability score improvement|epic boon)$/i.test(f.name)).map(f=>f.level)]).filter(l=>l<=x.level).sort((a,b)=>a-b);
  for(const l of levels){
   const epic=c.edition==='2024'&&l===19,key='advancement:'+e.id+':'+l;
   let options=[];
   if(!epic){for(const a of ABILITIES){options.push({id:a+'2',name:a.toUpperCase()+' +2',bonuses:{[a]:2}});}
   for(let i=0;i<ABILITIES.length;i++)for(let j=i+1;j<ABILITIES.length;j++){const a=ABILITIES[i],b=ABILITIES[j];options.push({id:a+'1-'+b+'1',name:a.toUpperCase()+' +1, '+b.toUpperCase()+' +1',bonuses:{[a]:1,[b]:1}});}}
   options=options.filter(o=>Object.entries(o.bonuses||{}).every(([a,n])=>Number(c.stats[a])+bonuses[a]+n<=20));
   for(const f of data.filter(f=>f.category==='feats'&&f.edition===c.edition&&!f.disabled&&!f.referenceOnly&&f.approval!=='denied'&&f.builder&&f.name!=='Ability Score Improvement')){
    const kind=f.builder.featType;if(c.edition==='2024'&&(epic?kind!=='epic-boon':!['general','origin'].includes(kind)))continue;
    if((!f.builder.repeatable&&(selectedFeats.includes(f.id)||originFeats.some(v=>v.name===f.name)))||!featEligible(f,c,data,{bonuses,features,proficiencies:fixed,levelOverride:l+ancestryLevel-Number(x.level)}))continue;
    options.push({id:'feat:'+f.id,name:f.name,feat:f.id});
   }
   const selected=uniq(choiceValues(c,key)).filter(v=>options.some(o=>o.id===v)).slice(0,1);
   for(const v of selected){let o=options.find(o=>o.id===v);if(o.feat){selectedFeats.push(o.feat);const before=groups.length;applyFeat(byId.get(o.feat),key+':'+o.feat);resolveGroups(before);}else for(const [a,n] of Object.entries(o.bonuses||{}))bonuses[a]+=n;}
   resolved.push({key,label:epic?'Epic boon (level '+l+')':'Ability improvement or feat (level '+l+')',source:e.name,type:'advancement',choose:1,options,selected});
  }
 }
 return {groups:resolved,selectedFeats,skills,bonuses,resistances:uniq(resistances),proficiencies:[...new Map(fixed.map(p=>[profKey(p),p])).values()].filter(p=>!skillKey(p.id)),languages:[...new Map(langs.map(p=>[p.id,p])).values()],features,originFeats,saveGrants:uniq(saveGrants),grantedSpellNames:uniq(grantedSpellNames),featApplications,missing:uniq(missing),warnings};
}
export function setCreationChoice(c,state,key,id,checked){
 const g=state.groups.find(x=>x.key===key);if(!g||!g.options.some(o=>o.id===id))return false;
 let values=new Set(g.selected);if(checked){if(values.size>=g.choose)return false;values.add(id);}else values.delete(id);
 c.creationChoices={...(c.creationChoices||{}),[key]:[...values]};return true;
}
export function effectiveStats(c,state){return Object.fromEntries(ABILITIES.map(a=>[a,Number(c.stats[a])+(c.guided?state.bonuses[a]||0:0)]));}
export function featEligible(r,c,data,state=creationState(c,data)){
 if(!r?.builder)return true;const p=r.builder.prerequisites,level=state.levelOverride??c.classes.reduce((n,x)=>n+x.level,0),stats=effectiveStats(c,state);
 if(Array.isArray(p))return p.every(x=>!x.ability_score||stats[x.ability_score.index]>=x.minimum_score);
 if(c.edition==='2024'&&r.name==='Grappler'&&Math.max(stats.str,stats.dex)<13)return false;
 if(!p)return true;
 if(p.minimum_level&&level<p.minimum_level)return false;
 if(p.anyStats&&!Object.entries(p.anyStats).some(([a,n])=>stats[a]>=n))return false;
 const casting=state.features.some(f=>/Spellcasting|Pact Magic/i.test(f.name));
 if(p.spellcasting&&!casting)return false;
 if(p.preparedCaster&&!c.classes.some(cl=>['Cleric','Druid','Paladin','Wizard','Artificer'].includes(data.find(r=>r.id===cl.id)?.name)))return false;
 if(p.classes&&!c.classes.some(cl=>p.classes.includes(data.find(r=>r.id===cl.id)?.name)))return false;
 const background=data.find(r=>r.id===c.background)?.name;
 if(p.spellcastingOrBackground&&!casting&&background!==p.spellcastingOrBackground)return false;
 if(p.martialOrBackground&&background!==p.martialOrBackground&&!state.proficiencies.some(x=>normalized(x.name)==='martialweapons'))return false;
 if(p.proficiency&&!(state.proficiencies||[]).some(o=>normalized(o.id)===normalized(p.proficiency)||normalized(o.name)===normalized(p.proficiency)))return false;
 if(p.feature_named&&!state.features.some(f=>f.name===p.feature_named))return false;
 return true;
}

export function spellEligible(r,c,data){
 if(!r||r.category!=='spells')return false;
 return c.classes.some(cl=>{
  const e=data.find(x=>x.id===cl.id);if(!e)return false;
  const found=data.find(x=>x.id===cl.subclass),sub=subclassMatches(found,e)&&cl.level>=(e.builder?.subclassLevel??(c.edition==='2024'?3:({Cleric:1,Druid:2,Sorcerer:1,Warlock:1,Wizard:2}[e.name]||3)))?found:null;
  const listed=(rows)=>rows?.some(([at,...names])=>cl.level>=at&&names.some(n=>normalized(n)===normalized(r.name)));
  if(listed(sub?.builder?.grantedSpells)||listed(e.builder?.grantedSpells))return true;
  const third=thirdCaster(e,sub),profane=profaneSoul(e,sub)?profaneMagic(cl.level):null;
  const expanded=[c.background,c.race].some(id=>data.find(x=>x.id===id)?.builder?.accessSpellLevels?.some(([at,...names])=>at===Number(r.level)&&names.some(n=>normalized(n)===normalized(r.name))));
  if(!expanded&&!listed(sub?.builder?.accessSpells)&&!classSpellMember(r,third?'Wizard':profane?'Warlock':e.name,c.edition)&&!(c.edition==='2014'&&sub?.name==='Divine Soul'&&classSpellMember(r,'Cleric',c.edition)))return false;
  const sc=e.builder?.levels?.find(x=>x.level===cl.level)?.spellcasting;
  if(profane)return r.level>=0&&r.level<=profane.slotLevel;
  if(third&&cl.level>=3)return r.level===0||r.level<=(cl.level>=19?4:cl.level>=13?3:cl.level>=7?2:1);
  if(sc){if(r.level===0)return (sc.cantrips_known||0)>0;if(e.name==='Warlock')return r.level<=Math.min(5,Math.ceil(cl.level/2))||(r.level>=6&&cl.level>=({6:11,7:13,8:15,9:17}[r.level]||99));return (sc['spell_slots_level_'+r.level]||0)>0;}
  if(e.name==='Artificer')return r.level===0||r.level<=Math.min(5,Math.floor((cl.level+3)/4));
  return false;
 });
}
