import {spellBudget,addSpellSelection} from './spell-rules.mjs';
import {enrichBuilder} from './builder-enrichment.mjs';
import {enrichClass} from './class-enrichment.mjs';
import {guideSummary} from './guide-summaries.mjs';
import {structuredDetails,enrichCatalogueMetadata} from './metadata.mjs';
import {coverage,isReferenceText} from './coverage.mjs';
import {importExternal} from './import.mjs';
import {portraitUrl,portraitData,readPortrait,sheetsUrl} from './portrait.mjs';
import {creationState,setCreationChoice,featEligible,spellEligible,subclassMatches} from './creation.mjs';
import {categoryArt,categoryNames,displaySource,displayDetails,displayEdition,entryAvailability} from './presentation.mjs';
import {AB,SKILLS,DAMAGE_TYPES,WEAPON_PROPERTIES,ARMOR_CATEGORIES,itemDefaultEquipped,isItemEquipped,itemRequiresAttunement,isItemAttuned,newCharacter,mergeCatalogue,selectable,sourceKey,isEnabled,derived,validate,normalizeCharacter,normalizePack,classEntry} from './rules.mjs';
import {list,save,remove} from './storage.mjs';
import {CUSTOM_PACK_ID,CATEGORIES,FEAT_TYPES,SPELL_SCHOOLS,ITEM_TYPES,RARITIES,CASTER_TYPES,ASI_CHOICE_PRESETS,WEAPON_ABILITIES,combineCatalogue,customPackOf,customEntryFor,upsertCustom,removeCustom,exportCustomPack,buildCustomEntry,formFromRecord,isCustomId} from './custom-content.mjs';
import {exportXlsx} from './export.mjs';
import {COMBAT_TOGGLES,applyShortRest,applyLongRest,sanitizeUsedSlots,sanitizeUsedHitDice,sanitizeUsedResources,sanitizeActiveToggles} from './combat.mjs';
const $=id=>document.getElementById(id);
function el(tag,attrs={},...children){let n=document.createElement(tag);for(let [k,v] of Object.entries(attrs)){if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(k==='class')n.className=v;else if(k==='checked')n.checked=v;else if(k==='value')n.value=v;else if(v!==null&&v!==undefined)n.setAttribute(k,v);}for(let c of children.flat(Infinity)){if(c!==null&&c!==undefined)n.append(c instanceof Node?c:document.createTextNode(String(c)));}return n;}
const button=(label,fn,attrs={})=>el('button',{type:'button',onclick:fn,...attrs},label);
const label=(name,node)=>el('label',{},name,node);
const input=(value,fn,type='text',attrs={})=>el('input',{type,value,onchange:e=>fn(type==='number'?Number(e.target.value):e.target.value),...attrs});
function select(opts,value,fn){let s=el('select',{onchange:e=>fn(e.target.value)},opts.map(([v,n])=>el('option',{value:v},n)));s.value=value;return s;}
const sign=n=>n>=0?'+'+n:String(n);
const title=s=>s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,x=>x.toUpperCase());
const groups=['classes','subclasses','feats','backgrounds','races','spells','items'];
let base=[],data=[],packs=[],policy={},config={disabledEditions:[],disabledSources:[],disabledRecords:[]},chars=[],current=null,category='classes',limit=40,tab='Overview',installPrompt;
let lastRestMsg='';
const status=(s)=>{$('status').textContent=s;};
function show(id){for(let part of ['compendium','characters','data']){$(part).hidden=part!==id;$('open-'+part).setAttribute('aria-pressed',part===id);}if(id==='characters')renderVault();if(id==='data')renderData();}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('offline-install').hidden=false;});$('offline-install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('offline-install').hidden=true;}};
function download(filename,blob){let url=URL.createObjectURL(blob),a=el('a',{href:url,download:filename});a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
const jsonDownload=(n,data)=>download(n,new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
function refreshData(){data=enrichCatalogueMetadata(mergeCatalogue(combineCatalogue(base,packs)).map(enrichClass).map(enrichBuilder)).map(e=>({...e,approval:Object.hasOwn(policy,e.id)?policy[e.id]:e.approval,disabled:!isEnabled(e,config)}));const options=[...new Map(data.map(e=>[sourceKey(e),displaySource(e.catalogSource||e.source).replace(/,\s*(pg\.|p\.|page)\s*.*$/i,'')+(sourceKey(e).endsWith('(2024)')&&!/2024/.test(e.catalogSource||e.source)?' (2024)':'')])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));let previous=$('source').value;$('source').replaceChildren(el('option',{value:''},'All sources'),el('option',{value:'local'},'Local packs'),...options.map(([k,n])=>el('option',{value:'book:'+k},n)));$('source').value=[...$('source').options].some(o=>o.value===previous)?previous:'';renderCompendium();}
let activeEntry=null;
function renderCompendium(){
 const counts=new Map();for(const r of data)if(!r.disabled)counts.set(r.category,(counts.get(r.category)||0)+1);
 $('categories').replaceChildren(...groups.map(g=>button(el('span',{class:'category-content'},el('img',{src:'./assets/'+categoryArt[g]+'.svg',alt:'',loading:'eager'}),el('span',{class:'category-caption'},categoryNames[g],el('small',{},(counts.get(g)||0).toLocaleString()))),()=>{category=g;limit=40;activeEntry=null;$('entry').replaceChildren(el('h3',{},'Select an entry'));renderCompendium();},{'aria-label':categoryNames[g],'aria-pressed':category===g,class:'category-card'})));
 const q=$('query').value.toLowerCase().trim(),src=$('source').value,sl=$('spell-filter').value;
 $('spell-filter').disabled=category!=='spells';
 let results=data.filter(x=>x.category===category&&!x.disabled&&(!$('edition-filter').value||x.edition===$('edition-filter').value)&&(!q||[x.name,x.source,x.catalogSource,x.school,...(x.aliases||[]),...(x.classes||[])].join(' ').toLowerCase().includes(q))&&(!src||(src==='local'?x.local:src.startsWith('book:')?sourceKey(x)===src.slice(5):x.source.includes(src)))&&(category!=='spells'||sl===''||Number(sl)===x.level)).sort((a,b)=>a.name.localeCompare(b.name));
 $('count').textContent=results.length.toLocaleString()+' '+categoryNames[category].toLowerCase();
 if(activeEntry&&!results.some(r=>r.id===activeEntry)){activeEntry=null;$('entry').replaceChildren(el('h3',{},'Select an entry'));}
 $('results').replaceChildren(...results.slice(0,limit).map(r=>button(el('span',{class:'result-text'},el('strong',{},r.name),el('small',{},displaySource(r.catalogSource||r.source))),()=>showEntry(r),{class:'result','aria-pressed':activeEntry===r.id,'data-record':r.id})).map((b,i)=>{let r=results[i];b.append(el('span',{class:'result-meta'},el('small',{class:'edition-chip'},displayEdition(r.edition)),r.level!=null?el('small',{},r.level?'Level '+r.level:'Cantrip'):null));return b;}));
 if(!results.length)$('results').append(el('p',{class:'muted empty-state'},'No matching entries.'));
 $('more').hidden=results.length<=limit;
}
function showEntry(r){
 activeEntry=r.id;for(const b of $('results').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.record===r.id);
 const details=displayDetails(r),availability=entryAvailability(r);
 let nodes=[el('div',{class:'entry-heading'},el('img',{src:'./assets/'+categoryArt[r.category]+'.svg',alt:''}),el('div',{},el('h3',{},r.name),el('p',{class:'muted'},displaySource(r.catalogSource||r.source)+' · '+displayEdition(r.edition)+(r.rulesSource?' · Rules: '+r.rulesSource:'')),availability?el('span',{class:'flag'},availability):null)),el('img',{class:'ornate-divider',src:'./assets/divider.svg',alt:''}),...(r.classes?.length?[el('p',{},'Classes: '+r.classes.join(', '))]:[]),...details.filter(s=>!((r.hitDie!=null&&/^Hit die:/i.test(s))||(r.saves?.length&&/^Saving throws:/i.test(s))||(r.builder?.proficiencies&&/^Proficiencies:/i.test(s)))).map(s=>ruleParagraph(s))];
 nodes.push(recordCompleteness(r));if(r.builder?.choices?.length)nodes.push(entryChoices(r));if(r.effects)nodes.push(entryEffectsSummary(r.effects));const summary=guideSummary(r);if(summary)nodes.push(el('h4',{},'Player options guide'),el('p',{},summary));const facts=structuredDetails(r);if(facts.length)nodes.splice(2,0,el('dl',{class:'record-facts'},...facts.flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v)])));if(r.builder?.features?.length)nodes.push(featureLayout(r,details));if(r.category==='classes')nodes.push(relatedSubclasses(r));if(!details.length&&!r.builder?.features?.length&&!summary)nodes.push(el('p',{class:'muted'},'Rules text is not available for this entry.'));
 if(r.capturedVersions?.length||r.capturedItems?.length)nodes.push(el('details',{class:'versions'},el('summary',{},'Source versions'),...[...(r.capturedVersions||[]),...(r.capturedItems||[])].map(v=>el('p',{class:'muted'},displaySource(v.source)+' · '+displayEdition(v.edition)))));
 let actions=el('div',{class:'entry-actions'});if(r.recipe)actions.append(el('a',{href:'../'},'Open crafting handbook'));if(current&&selectable(r,current.edition)&&['spells','items','feats'].includes(r.category))actions.append(button('Add to '+current.name,()=>addRecord(r)));actions.append(button('Export entry template',()=>jsonDownload(r.name+'-entry.json',{schema:1,entries:[{...r,enrich:true,rights:'Specify your content rights here'}]})));const mine=customEntryFor(packs,r.id);if(mine&&!mine.enrich){actions.append(button('Edit custom entry',()=>openCustomEditor({mode:'edit',record:mine})),button('Delete custom entry',()=>deleteCustomEntry(r.id,r.name)));}else if(mine){actions.append(button('Edit local rules',()=>openCustomEditor({mode:'enrich',record:r,stored:mine})),button('Revert local rules',()=>deleteCustomEntry(r.id,r.name,true)));}else if(!r.local){actions.append(button(r.referenceOnly||r.approval==='reference-only'?'Add rules text':'Add local rules',()=>openCustomEditor({mode:'enrich',record:r})));}
 actions.append(button('Disable this version',async()=>{await toggleConfig('disabledRecords',r.id,true);$('entry').replaceChildren(el('h3',{},'Record disabled'),el('p',{},'Restore it in Settings & backups.'));}));nodes.push(actions);$('entry').replaceChildren(...nodes);if(matchMedia('(max-width: 600px)').matches)$('entry').scrollIntoView({block:'start',behavior:'auto'});
}

async function persist({render=true}={}){if(!current)return;const target=current;target.updatedAt=Date.now();const snapshot=structuredClone(target);try{await save('characters',snapshot);let i=chars.findIndex(x=>x.id===target.id);if(i<0)chars.push(target);else chars[i]=target;status('Saved locally · '+new Date().toLocaleTimeString());if(render)renderVault();}catch(e){status('Save failed — export a backup: '+e.message);}}
function update(fn){fn(current);void persist();}
async function create(){let edition=$('new-edition').value;let first=data.find(x=>x.category==='classes'&&x.name==='Fighter'&&selectable(x,edition))||data.find(x=>x.category==='classes'&&selectable(x,edition));if(!first){status('No eligible classes for '+edition+'; check content toggles.');return;}current=newCharacter(undefined,edition);current.classes[0].id=first.id;current.guided=true;tab='Build';await persist();show('characters');}
const options=cat=>data.filter(x=>x.category===cat&&selectable(x,current?.edition||'2014')&&(!current?.guided||cat!=='spells'||current.manualSpellAccess||spellEligible(x,current,data))&&(!current?.guided||cat!=='feats'||featEligible(x,current,data))).sort((a,b)=>a.name.localeCompare(b.name)).map(x=>[x.id,x.name+(x.local?' · local':'')+(x.builder?'':' · manual')]);
const withCurrent=(opts,id)=>id&&!opts.some(x=>x[0]===id)?[[id,'Unresolved / denied: '+id],...opts]:opts;
const selection=(cat,value,fn,empty='Choose…')=>select([['',empty],...withCurrent(options(cat),value)],value,fn);
function renderVault(){ $('char-list').replaceChildren(...chars.map(c=>button(el('span',{class:'vault-char'},portraitThumb(c),el('span',{},c.name+' · '+c.edition)),()=>{current=c;tab='Overview';lastRestMsg='';renderVault();},{'aria-pressed':current?.id===c.id,'aria-label':c.name+' · '+c.edition})));
 if(!current){$('sheet').replaceChildren(el('p',{},'Create a character to get started.'));return;}
 const c=current,d=derived(c,data),v=validate(c,data);
 const tabs=['Build','Overview','Creation','Skills','Spells','Inventory','Actions','Features','Portrait','Export'];
 let head=el('div',{class:'sheet-head'},portraitThumb(c,true),el('span',{class:'flag'},c.edition+' rules'),label('Character name',input(c.name,x=>update(c=>c.name=x))),button('Backup JSON',()=>jsonDownload(c.name+'.nexus.json',c)),button('Delete',async()=>{if(confirm('Delete this local character? This cannot be undone without a backup.')){await remove('characters',c.id);chars=chars.filter(x=>x.id!==c.id);current=chars[0]||null;renderVault();}},{class:'danger'}));
 const metrics=el('div',{class:'metrics'},[['Level',d.level],['Proficiency',sign(d.pb)],['HP',(c.currentHP??d.hp)+'/'+d.hp],['AC',d.ac],['Initiative',sign(d.initiative)],['Speed',d.speed+' ft.']].map(([n,x])=>el('div',{class:'metric'},el('small',{},n),el('b',{},x))));
 let nav=el('nav',{class:'sheet-tabs'},tabs.map(t=>button(t,()=>{tab=t;renderVault();},{'aria-pressed':t===tab})));
 const content=tab==='Build'?buildWizard(c,d):tab==='Overview'?overview(c,d):tab==='Creation'?creationPanel(c,d):tab==='Skills'?skills(c,d):tab==='Spells'?spells(c,d):tab==='Inventory'?inventory(c,d):tab==='Actions'?actions(c,d):tab==='Features'?features(c):tab==='Portrait'?portraitPanel(c):exportPanel(c,v,d);
 const idx=tabs.indexOf(tab);const navigate=t=>{tab=t;renderVault();$('sheet').querySelector('.sheet-tabs')?.scrollIntoView({block:'start',behavior:'smooth'});};const bottom=tab==='Build'?null:el('div',{class:'sheet-bottom-nav'},button(idx>0?'Back · '+tabs[idx-1]:'Back',()=>navigate(tabs[idx-1]),{disabled:idx<=0}),button(idx<tabs.length-1?'Next · '+tabs[idx+1]:'Next',()=>navigate(tabs[idx+1]),{disabled:idx>=tabs.length-1}));$('sheet').replaceChildren(head,metrics,nav,content,...(bottom?[bottom]:[]));
}
const panel=(heading,...kids)=>el('div',{class:'panel'},el('h3',{},heading),...kids);
function creationPanel(c,d){
 const state=d.creation;
 const toggle=label('Guided character creation',el('input',{type:'checkbox',checked:!!c.guided,onchange:e=>update(c=>{if(e.target.checked&&!c.guided){if(!confirm('Guided mode uses base ability scores and applies ancestry/background/advancement bonuses automatically. Existing manual skill and save overrides are cleared. Continue?')){renderVault();return;}c.skills={};c.saveOverrides=null;}c.guided=e.target.checked;})}));
 if(!c.guided)return panel('Creation mode',toggle,el('p',{class:'muted'},'Manual mode preserves existing imported effective ability scores and skill overrides.'));
 const pending=state.groups.filter(g=>g.selected.length!==g.choose).length;
 return el('div',{},panel('Creation choices',toggle,el('p',{class:'flag'},pending?pending+' choices to complete':'All modelled choices completed'),...state.groups.map(g=>el('fieldset',{class:'choice-group'},el('legend',{},g.source+' · '+g.label),el('p',{class:'muted'},g.selected.length+' / '+g.choose+' selected'),g.type==='advancement'?advancementPicker(c,g):el('div',{class:'choice-options'},g.options.map(o=>el('label',{class:'choice-option'},el('input',{type:'checkbox',checked:g.selected.includes(o.id),disabled:g.selected.length>=g.choose&&!g.selected.includes(o.id)?true:null,onchange:e=>update(c=>setCreationChoice(c,state,g.key,o.id,e.target.checked))}),o.name.replace(/^Skill: /,'')))))),
 state.missing.length?el('p',{class:'notice'},'Manual rules review needed for '+state.missing.join(', ')+'.'):null),
 panel('Automatic grants',el('p',{},'Saving throws: '+d.saveProficiencies.map(a=>a.toUpperCase()).join(', ')),el('p',{},'Skills: '+(Object.keys(state.skills).map(k=>title(k)+(state.skills[k]===2?' (expertise)':'')).join(', ')||'None yet')),el('p',{},'Weapons, armour and tools: '+(state.proficiencies.map(p=>p.name).join(', ')||'None yet')),el('p',{},'Languages: '+(state.languages.map(p=>p.name).join(', ')||'None yet')),el('p',{},'Ability increases: '+(Object.entries(state.bonuses).filter(([,n])=>n).map(([a,n])=>a.toUpperCase()+' +'+n).join(', ')||'None')),el('p',{},'Origin and advancement feats: '+([...state.originFeats.map(f=>f.name),...state.selectedFeats.map(id=>data.find(r=>r.id===id)?.name)].filter(Boolean).join(', ')||'None yet'))));
}
const subclassAt=(e,edition)=>e?.builder?.subclassLevel??(edition==='2024'?3:({Cleric:1,Sorcerer:1,Warlock:1,Druid:2,Wizard:2}[e?.name]||3));
function overview(c,d,part='all'){
 let stats=el('div',{class:'stats'},AB.map(a=>{const totBonus=(c.guided?d.creation.bonuses[a]||0:0)+(d.itemBonuses?.[a]||0);const floor=d.abilityFloors?.[a]||0;const note=floor&&d.stats[a]===floor&&floor>(c.stats[a]+totBonus)?'Total '+d.stats[a]+' (floor '+floor+')':totBonus?'Total '+d.stats[a]+' ('+sign(totBonus)+')':'';return el('div',{class:'stat'},el('small',{},a.toUpperCase()),input(c.stats[a],x=>update(c=>c.stats[a]=Math.max(1,Math.min(30,Math.trunc(x)))),'number',{min:1,max:30,'aria-label':a.toUpperCase()}),el('strong',{},sign(d.mods[a])),note?el('small',{},note):null);}));
 let lines=c.classes.map((x,i)=>{const ce=classEntry(x,data);let unlocked=x.level>=subclassAt(ce,c.edition);let subs=data.filter(e=>unlocked&&e.category==='subclasses'&&selectable(e,c.edition)&&ce&&subclassMatches(e,ce)).map(e=>[e.id,e.name]);return el('div',{class:'class-line'},label('Class',select(withCurrent(options('classes'),x.id),x.id,z=>update(c=>{c.classes[i].id=z;c.classes[i].subclass='';}))),label('Level',input(x.level,z=>update(c=>{c.classes[i].level=Math.min(20-c.classes.reduce((n,x,j)=>n+(j===i?0:x.level),0),Math.max(1,Math.trunc(z)));if(c.classes[i].level<subclassAt(ce,c.edition))c.classes[i].subclass='';}),'number',{min:1,max:20})),label('Subclass',select([['',unlocked?'None selected':'Unlocks at level '+subclassAt(ce,c.edition)],...withCurrent(subs,x.subclass)],x.subclass,z=>update(c=>c.classes[i].subclass=z))),button('Remove',()=>update(c=>c.classes.splice(i,1)),c.classes.length===1?{disabled:true}:{}));});
 if(part==='scores')return panel('Ability scores',stats);if(part==='class')return panel('Class & progression',...lines,button('+ Multiclass',()=>{let x=options('classes').find(([id])=>!c.classes.some(y=>y.id===id));if(x&&d.level<20)update(c=>c.classes.push({id:x[0],level:1,subclass:''}));}));
 return el('div',{},panel('Identity & progression',el('div',{class:'row'},label('Race / lineage',selection('races',c.race,x=>update(c=>c.race=x))),label('Background',selection('backgrounds',c.background,x=>update(c=>c.background=x)))),...lines,button('+ Multiclass',()=>{let x=options('classes').find(([id])=>!c.classes.some(y=>y.id===id));if(x&&d.level<20)update(c=>c.classes.push({id:x[0],level:1,subclass:''}));}),el('p',{class:'muted'},c.guided?'First row is the starting class. Enter base ability scores; guided bonuses apply automatically.':'First row is the starting class. Enter effective ability scores manually.'),button(c.guided?'Choose proficiencies and features':'Enable guided creation',()=>{tab='Creation';renderVault();})),panel('Ability scores',stats),restAndResourcesPanel(c,d),combatTogglesPanel(c,d),panel('Combat overrides',el('div',{class:'row'},label('AC override (blank = unarmoured)',el('input',{type:'number',min:0,placeholder:String(d.ac),value:c.acOverride??'',onchange:e=>update(c=>c.acOverride=e.target.value===''?null:Number(e.target.value))})),label('HP bonus / adjustment',input(c.hpBonus,x=>update(c=>c.hpBonus=Math.trunc(x)),'number')),label('Current HP (local only)',input(c.currentHP??d.hp,x=>update(c=>c.currentHP=Math.max(0,Math.min(d.hp,Math.trunc(x)))),'number',{min:0,max:d.hp}))),el('p',{class:'muted'},'Automatic AC, HP, speed, saves, and initiative include modelled ancestry, feats, equipped armor/shields, and custom mechanical effects. Manual overrides still take precedence.')),defensesPanel(d),panel('Notes',el('textarea',{onchange:e=>update(c=>c.notes=e.target.value)},c.notes)));
}
function skills(c,d){return el('div',{},panel('Saving throws',el('div',{class:'skill-grid'},AB.map(a=>el('label',{class:'skill'},a.toUpperCase(),el('span',{},sign(d.saves[a])),el('input',{type:'checkbox',checked:d.saveProficiencies.includes(a),onchange:e=>update(c=>{let s=new Set(d.saveProficiencies);e.target.checked?s.add(a):s.delete(a);c.saveOverrides=[...s];})})))),button('Reset to starting class',()=>update(c=>c.saveOverrides=null))),panel('Skill proficiency',el('p',{class:'muted'},c.guided?'Proficiency and expertise come from Creation.':'Select proficiency or expertise manually.'),el('div',{class:'skill-grid'},Object.keys(SKILLS).map(k=>el('label',{class:'skill'},title(k),el('span',{},sign(d.skillMods[k])),c.guided?el('span',{class:'flag'},['None','Proficient','Expertise'][d.skillProficiencies[k]]):select([['0','None'],['1','Proficient'],['2','Expertise']],String(c.skills[k]||0),x=>update(c=>c.skills[k]=Number(x))))))));}
function addRecord(r){if(!current||!selectable(r,current.edition))return;if(current.guided&&r.category==='spells'&&!current.manualSpellAccess&&!spellEligible(r,current,data)){status('Spell is outside the modelled class spell lists or level.');return;}if(current.guided&&r.category==='feats'){status('Choose feats through the Creation tab or switch to manual mode.');return;}update(c=>{if(r.category==='spells'){const error=addSpellSelection(c,r,spellBudget(c,data,creationState(c,data)));if(error)status(error);}if(r.category==='items'){let x=c.items.find(x=>x.id===r.id);if(x)x.qty++;else c.items.push({id:r.id,name:r.name,qty:1,equipped:itemDefaultEquipped(r)});}if(r.category==='feats'&&!c.feats.includes(r.id))c.feats.push(r.id);});}
function picker(cat,cmd){let s=selection(cat,'',id=>{let r=data.find(e=>e.id===id);if(r)cmd(r);});return s;}
function spells(c,d){
 const cantripMap=new Map((d.scaledCantrips||[]).map(x=>[x.id,x]));
 const cantripBadge=x=>{if(x.level!==0)return null;const sc=cantripMap.get(x.id);return sc?el('span',{class:'cantrip-badge',title:'Cantrip tier '+sc.tier+' (level '+d.level+')'},sc.scaled):null;};
 return el('div',{},
  panel('Spellcasting',
   spellcastingBanner(d),
   el('div',{class:'row'},label('Default casting ability',select([['','Automatic'],...AB.map(a=>[a,a.toUpperCase()])],c.castingAbility,x=>update(c=>c.castingAbility=x)))),
   spellSlotTracker(c,d),
   el('details',{class:'versions slot-override-box'},el('summary',{},'Max spell slots & overrides'),
    el('div',{class:'slots'},d.slots.map((n,i)=>label('Lv '+(i+1),input(n,x=>update(c=>{c.slotsOverride=[...d.slots];c.slotsOverride[i]=Math.max(0,Math.trunc(x));}),'number',{min:0,max:99})))),
    button('Reset calculated slots',()=>update(c=>c.slotsOverride=null))
   ),
   d.pactPools.length?el('p',{class:'notice'},'Pact magic: '+d.pactPools.map(p=>p.source+' '+p.count+' × level '+p.slotLevel).join(' · ')+(d.pactPools.length>1?' (multiclass progression requires verification)':'')+'; restores on Short or Long Rest.'):null
  ),
  panel('Spellbook',
   c.guided?label('Include spells granted by other sources (manual override)',el('input',{type:'checkbox',checked:!!c.manualSpellAccess,onchange:e=>update(c=>c.manualSpellAccess=e.target.checked)})):null,
   d.spellBudget?el('p',{class:'notice'},'Cantrips: '+d.spellBudget.counts.cantrips+'/'+d.spellBudget.cantrips+' · '+(d.spellBudget.mode==='known'?'Spells known: ':'Prepared spells: ')+d.spellBudget.counts.leveled+'/'+d.spellBudget.limit+(d.spellBudget.arcanum?' · Mystic Arcanum: '+d.spellBudget.counts.arcanum+'/'+d.spellBudget.arcanum:'')):null,
   spellChecklist(c),
   ...d.grantedSpells.map(x=>el('div',{class:'item-line'},el('span',{class:'grow'},x.name+' · '+(x.level?'Lv '+x.level:'Cantrip'),' ',cantripBadge(x)),el('span',{class:'flag'},'Feature grant'))),
   ...d.unresolvedGrantedSpells.map(x=>el('p',{class:'notice'},'Granted spell missing from permitted catalogue: '+x)),
   ...c.spells.map((x,i)=>el('div',{class:'item-line'},el('span',{class:'grow'},x.name+' · '+(x.level?'Lv '+x.level:'Cantrip'),' ',cantripBadge(x)),label('Prepared',el('input',{type:'checkbox',checked:x.prepared||!!d.spellBudget?.fixed||x.level===0,disabled:!!(d.spellBudget&&(d.spellBudget.fixed||x.level===0||(d.spellBudget.arcanum&&x.level>=6))),onchange:e=>{if(e.target.checked&&d.spellBudget&&d.spellBudget.counts.leveled>=d.spellBudget.limit){e.target.checked=false;status('Prepared spell limit reached. Unprepare another spell first.');return;}update(c=>c.spells[i].prepared=e.target.checked);}})),button('Remove',()=>update(c=>c.spells.splice(i,1))))),
   el('p',{class:'muted'},'Single-class guided spell limits exclude automatic feature grants. Multiclass, special spell choices and manual overrides require review.')
  )
 );
}
function inventory(c,d){
 const attBar=el('div',{class:'attunement-bar'+(d.attunedCount>d.attunedMax?' is-over':'')},el('strong',{},'Attuned: '+d.attunedCount+' / '+d.attunedMax),d.attunedCount>d.attunedMax?el('span',{class:'flag'},'Exceeds attunement limit'):el('span',{class:'muted'},'Items requiring attunement only apply mechanical effects when both Equipped and Attuned.'));
 return panel('Equipment & gold',starterPanel(c),attBar,label('Gold (gp)',input(c.gold,x=>update(c=>c.gold=Math.max(0,Math.trunc(x))),'number',{min:0})),inventoryChecklist(c),...c.items.map((x,i)=>{
  const rec=data.find(r=>r.id===x.id);
  const eq=isItemEquipped(x,rec);
  const reqAtt=itemRequiresAttunement(rec);
  const att=isItemAttuned(x,rec);
  const resChoice=rec?.effects?.resistanceChoice;
  const resList=resChoice?(Array.isArray(resChoice.from)&&resChoice.from.length?resChoice.from:DAMAGE_TYPES):null;
  const resPicker=resList?(()=>{const s=select([['','Resistance…'],...resList.map(t=>[t,title(t)])],x.resistance||'',v=>update(c=>{c.items[i].resistance=v;}));s.className='item-res-select';s.setAttribute('aria-label','Resistance type for '+x.name);return s;})():null;
  return el('div',{class:'item-line'},
   el('span',{class:'grow'},x.name,reqAtt&&eq&&!att?el('small',{class:'attune-hint'},' (attune to activate)'):null),
   resPicker,
   el('label',{class:'custom-check equip-toggle'},el('input',{type:'checkbox',checked:eq,'aria-label':'Equip '+x.name,onchange:e=>update(c=>{c.items[i].equipped=e.target.checked;})}),'Equipped'),
   reqAtt?el('label',{class:'custom-check equip-toggle'},el('input',{type:'checkbox',checked:att,'aria-label':'Attune '+x.name,onchange:e=>update(c=>{c.items[i].attuned=e.target.checked;})}),'Attuned'):null,
   input(x.qty,z=>update(c=>c.items[i].qty=Math.max(1,Math.trunc(z))),'number',{min:1,'aria-label':x.name+' quantity'}),
   button('Remove',()=>update(c=>c.items.splice(i,1)))
  );
 }),el('p',{class:'muted'},'Equipped weapons, armor, shields, and items with mechanical effects update AC, attacks, stats, saves, and defenses automatically.'));
}
function actions(c,d){
 return el('div',{},
  restAndResourcesPanel(c,d),
  combatTogglesPanel(c,d),
  actionsSpellcastingPanel(d),
  panel('Attacks',equippedWeaponAttacksPanel(d),weaponSuggestions(c,d),el('p',{class:'muted'},'Custom attacks and overrides (optional). Equipped weapons with mechanical effects appear automatically above.'),...c.attacks.map((a,i)=>el('div',{class:'class-line'},label('Name',input(a.name,x=>update(c=>c.attacks[i].name=x))),label('Bonus',input(a.bonus,x=>update(c=>c.attacks[i].bonus=Math.trunc(x)),'number')),label('Damage',input(a.damage,x=>update(c=>c.attacks[i].damage=x))),button('Remove',()=>update(c=>c.attacks.splice(i,1))))),button('+ Attack',()=>update(c=>c.attacks.push({name:'New attack',bonus:d.pb+d.mods.str,damage:'1d6'}))),button('Roll d20 + initiative',()=>{let a=new Uint32Array(1);crypto.getRandomValues(a);status('Initiative: '+(a[0]%20+1+d.initiative));}))
 );
}
function features(c){const d=derived(c,data);return el('div',{},c.guided?panel('Granted features',...d.creation.originFeats.map(f=>el('p',{},f.name+(f.note?' ('+f.note+')':'')+' · Origin feat')),...d.creation.selectedFeats.map(id=>el('p',{},data.find(r=>r.id===id)?.name||id)),...d.creation.features.map(f=>el('details',{class:'versions'},el('summary',{},f.name+' · '+f.source+' · Lv '+f.level),...(f.details||[]).map(t=>el('p',{},t))))):null,panel('Feats',c.guided?button('Choose advancement feats',()=>{tab='Creation';renderVault();}):label('Add feat',picker('feats',addRecord)),...c.feats.map((id,i)=>el('div',{class:'item-line'},el('span',{class:'grow'},data.find(x=>x.id===id)?.name||id),button('Remove',()=>update(c=>c.feats.splice(i,1)))))),panel('Feature names for Avrae',el('p',{class:'muted'},'One feature per line; recognised names can link to Avrae actions.'),el('textarea',{onchange:e=>update(c=>c.features=e.target.value.split('\n').map(s=>s.trim()).filter(Boolean))},c.features.join('\n'))));}
function portraitThumb(c,large=false){
 let src='';try{src=portraitData(c.portraitData||'')||portraitUrl(c.portraitUrl||'');}catch{}
 return el('span',{class:'portrait-thumb'+(large?' portrait-large':'')},src?el('img',{src,alt:c.name+' portrait',referrerpolicy:'no-referrer',onerror:e=>{e.target.hidden=true;e.target.parentElement.classList.add('portrait-fallback');}}):el('span',{class:'portrait-initial'},c.name.trim().slice(0,1).toUpperCase()||'?'));
}
async function copyText(value){try{await navigator.clipboard.writeText(value);status('Copied.');}catch{status('Clipboard unavailable; select and copy the text manually.');}}
function portraitPanel(c){
 return panel('Character portrait',el('div',{class:'portrait-editor'},portraitThumb(c,true),el('div',{},el('p',{},'Add an image from your device or an existing public HTTPS image URL.'),label('Upload image',el('input',{type:'file',accept:'image/png,image/jpeg,image/webp,image/gif',onchange:async e=>{let file=e.target.files[0];if(!file)return;try{let value=await readPortrait(file);if(current?.id!==c.id){status('Character changed; select the original character to upload.');return;}update(x=>x.portraitData=value);}catch(err){status(err.message);}}})),button('Remove uploaded image',()=>update(x=>x.portraitData=''),c.portraitData?{}:{disabled:true}),label('Public image URL for Avrae',input(c.portraitUrl||'',v=>{try{let url=portraitUrl(v);update(x=>x.portraitUrl=url);}catch(e){status(e.message);renderVault();}},'url',{placeholder:'https://…/portrait.webp'})),button('Clear URL',()=>update(x=>x.portraitUrl=''),c.portraitUrl?{}:{disabled:true}))),el('p',{class:'muted'},'Uploaded images stay on this device and travel in Nexus JSON backups. Only a public HTTPS URL is imported by Avrae; no image is uploaded automatically.'),c.portraitUrl?el('div',{class:'row'},el('code',{},'!portrait update '+c.portraitUrl),button('Copy Avrae portrait command',()=>copyText('!portrait update '+c.portraitUrl))):null);
}
function exportPanel(c,v,d){const sheetInput=el('input',{type:'url',placeholder:'https://docs.google.com/spreadsheets/d/…',value:c.avraeSheetUrl||''});return panel('Export to Avrae',el('p',{},'Download an XLSX matching the Avrae Google Sheets 2.1 importer layout. Upload it to Google Drive, open as Google Sheets, share with Avrae, then import the Google Sheets URL in Discord.'),el('ol',{},el('li',{},'Download the workbook.'),el('li',{},'Upload to Drive and convert to Google Sheets.'),el('li',{},'Share with avrae-320@avrae-bot.iam.gserviceaccount.com.'),el('li',{},'Run ',el('code',{},'!import <Google Sheet URL>'),' in Discord.')),el('div',{class:'notice'},el('p',{},'A direct Nexus URL is not supported by Avrae. Use the Google Sheets bridge. The sheet must be readable by Avrae.'),el('a',{href:'https://drive.google.com/drive/my-drive',target:'_blank',rel:'noopener'},'Open Google Drive'),label('Converted Google Sheets URL',sheetInput),button('Copy !import command',()=>{try{let url=sheetsUrl(sheetInput.value);c.avraeSheetUrl=url;void persist({render:false});void copyText('!import '+url+' '+c.edition);}catch(e){status(e.message);}}),button('Copy !update command',()=>copyText('!update')),c.portraitUrl?el('p',{},'Portrait URL included automatically.'):c.portraitData?el('p',{},'Local portrait not included in Avrae; add a public URL on the Portrait tab.'):null,el('p',{class:'muted'},'Avrae imports no live inventory/counters; re-import may reset resources.')),v.errors.length?el('div',{class:'notice danger'},el('b',{},'Fix before export'),el('ul',{},v.errors.map(x=>el('li',{},x)))):null,v.warnings.length?el('div',{class:'notice'},el('b',{},'Review before play'),el('ul',{},v.warnings.map(x=>el('li',{},x)))):null,button('Download Avrae workbook',()=>{try{download(c.name+'-avrae.xlsx',new Blob([exportXlsx(c,data)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));status('Workbook generated. Validate in Discord before play.');}catch(e){status('Export failed: '+e.message);}},v.errors.length?{disabled:true}:{}),button('Print / save character PDF',()=>printCharacter(c,d)),button('Download Nexus backup',()=>jsonDownload(c.name+'.nexus.json',c)));}
async function toggleConfig(key,value,disabled){let set=new Set(config[key]||[]);disabled?set.add(value):set.delete(value);config={...config,[key]:[...set]};await save('settings',{id:'content-config',config});refreshData();renderData();if(!$('characters').hidden)renderVault();}
function renderControls(){
 const editions=['2014','2024','unknown'];$('edition-controls').replaceChildren(...editions.map(k=>el('label',{class:'skill'},k==='unknown'?'Unknown edition references':k+' edition',el('input',{type:'checkbox',checked:!config.disabledEditions.includes(k),onchange:e=>toggleConfig('disabledEditions',k,!e.target.checked)}))));
 let q=$('source-control-search').value.toLowerCase(),sources=new Map();for(let e of data){let k=sourceKey(e),old=sources.get(k);sources.set(k,{label:displaySource(e.catalogSource||e.source).replace(/,\s*(pg\.|p\.|page)\s*.*$/i,'')+(k.endsWith('(2024)')&&!/2024/.test(e.catalogSource||e.source)?' (2024)':''),count:(old?.count||0)+1});}
 $('source-controls').replaceChildren(...[...sources].filter(([k,v])=>k.includes(q)||v.label.toLowerCase().includes(q)).sort((a,b)=>a[1].label.localeCompare(b[1].label)).map(([k,v])=>el('label',{class:'skill'},v.label+' ('+v.count+')',el('input',{type:'checkbox',checked:!config.disabledSources.includes(k),onchange:e=>toggleConfig('disabledSources',k,!e.target.checked)}))));
 $('disabled-records').replaceChildren(...config.disabledRecords.map(id=>el('div',{class:'item-line'},el('span',{class:'grow'},data.find(e=>e.id===id)?.name||id),button('Restore',()=>toggleConfig('disabledRecords',id,false)))));
 $('config-summary').textContent=config.disabledSources.length+' sources, '+config.disabledRecords.length+' individual records and '+config.disabledEditions.length+' editions disabled on this device.';
}
function renderData(){renderControls();const rows=Object.entries(coverage(data)).sort(([a],[b])=>a.localeCompare(b));$('coverage-report').replaceChildren(el('p',{},'Rules-source coverage is not a guarantee of complete mechanics. Reference entries require source review.'),el('table',{},el('thead',{},el('tr',{},...['Edition / category','Entries','Rules source','Builder data','Partial descriptions','Index only'].map(x=>el('th',{},x)))),el('tbody',{},...rows.map(([k,v])=>el('tr',{},...([k,v.total,v.rules,v.builder,v.partial,v.reference].map(x=>el('td',{},String(x))))))))); $('pack-list').replaceChildren(...packs.map(p=>el('div',{class:'item-line'},el('span',{class:'grow'},p.name+' · '+p.entries.length+' entries'+(p.id===CUSTOM_PACK_ID?' · created in the app':'')),button('Remove local pack',async()=>{if(confirm('Remove this pack? Referenced options may become unresolved.')){await remove('packs',p.id);packs=packs.filter(x=>x.id!==p.id);refreshData();renderData();}}))));$('policy-status').textContent=Object.keys(policy).length+' custom permissions.';}
async function fileRead(e,fn){try{let f=e.target.files[0];if(!f)return;if(f.size>15e6)throw Error('File exceeds 15 MB.');await fn(JSON.parse(await f.text()),f.name);status('Import complete.');}catch(err){status('Import failed: '+err.message);}finally{e.target.value='';}}
$('pack-template').onclick=()=>jsonDownload('nexus-pack-template.json',{schema:1,entries:[{id:'local:example:feat',name:'Example feat',category:'feats',edition:'2014',source:'My original homebrew',rights:'Author-owned',details:['Replace this sample with your own content.'],builder:{featType:'general',prerequisites:[]}}]});
$('policy-template').onclick=()=>jsonDownload('nexus-policy-template.json',{schema:1,decisions:{'srd:classes:fighter':'allowed'}});
$('pack-file').onchange=e=>fileRead(e,async(raw,name)=>{let entries=normalizePack(raw);for(const x of entries){const prior=data.find(y=>y.id===x.id);if(prior&&(!x.enrich||prior.category!==x.category||prior.edition!==x.edition||prior.name!==x.name||prior.local))throw Error('Pack collides with an existing record. To extend a built-in entry, match its ID, name, category and edition, and set enrich: true.');if(prior){Object.assign(x,{...prior,...x,approval:prior.approval==='reference-only'&&x.builder?'unverified':prior.approval,referenceOnly:prior.referenceOnly&&!x.builder,local:true});}}let p={id:crypto.randomUUID(),name,entries};await save('packs',p);packs.push(p);refreshData();renderData();});
$('policy-file').onchange=e=>fileRead(e,async raw=>{if(raw?.schema!==1||!raw.decisions||typeof raw.decisions!=='object'||Array.isArray(raw.decisions)||Object.values(raw.decisions).some(x=>!['allowed','denied'].includes(x)))throw Error('Invalid policy snapshot.');policy=Object.fromEntries(Object.entries(raw.decisions).filter(([k])=>data.some(x=>x.id===k)));await save('settings',{id:'policy',decisions:policy});refreshData();renderData();});
$('character-file').onchange=e=>fileRead(e,async raw=>{current=normalizeCharacter(raw);await persist();show('characters');});
$('external-file').onchange=e=>fileRead(e,async raw=>{const imported=importExternal(raw,data,$('import-edition').value);if(!confirm('Import '+imported.name+'? '+imported.importReview.length+' review notes will be saved on the character.'))throw Error('Import cancelled.');current=normalizeCharacter(imported);tab='Overview';await persist();show('characters');});
$('persist').onclick=async()=>{try{status(await navigator.storage.persist()?'Persistent storage granted.':'Browser declined persistence; keep backups.');}catch(e){status('Storage persistence unavailable.');}};
$('query').oninput=$('source').onchange=$('spell-filter').onchange=$('edition-filter').onchange=()=>{limit=40;renderCompendium();};$('more').onclick=()=>{limit+=40;renderCompendium();};
$('open-compendium').onclick=()=>show('compendium');$('open-characters').onclick=()=>show('characters');$('open-data').onclick=()=>show('data');$('new-char').onclick=create;$('source-control-search').oninput=renderControls;$('config-export').onclick=()=>jsonDownload('nexus-content-config.json',{schema:1,config});$('config-file').onchange=e=>fileRead(e,async raw=>{if(raw?.schema!==1||!raw.config||!['disabledEditions','disabledSources','disabledRecords'].every(k=>Array.isArray(raw.config[k])&&raw.config[k].every(x=>typeof x==='string')))throw Error('Invalid content config.');config=raw.config;await save('settings',{id:'content-config',config});refreshData();renderData();});
for(let i=0;i<10;i++)$('spell-filter').append(el('option',{value:i},i===0?'Cantrips':'Level '+i));
// ---- In-app custom content editor ----
let customDialog=null,customForm=null;
const AB_NAMES={str:'STR',dex:'DEX',con:'CON',int:'INT',wis:'WIS',cha:'CHA'};
function field(text,node,cls=''){return el('label',{class:'custom-field '+cls},text,node);}
function checks(name,opts,selected,attrs={}){return el('div',{class:'custom-checks',role:'group',...attrs},opts.map(([v,n])=>el('label',{class:'custom-check'},el('input',{type:'checkbox',name,'value':v,checked:selected.includes(v)}),n)));}
function ensureCustomDialog(){
 if(customDialog)return;
 customDialog=el('dialog',{id:'custom-editor',class:'custom-editor','aria-labelledby':'custom-editor-title'});
 document.body.append(customDialog);
 customDialog.addEventListener('click',e=>{if(e.target===customDialog)customDialog.close();});
}
function openCustomEditor({mode='new',record=null,stored=null,category:cat=category}={}){
 ensureCustomDialog();
 const enrich=mode==='enrich';
 const seed=mode==='edit'?record:enrich?(stored||record):null;
 const stubOnly=enrich&&!stored&&(record.referenceOnly||record.approval==='reference-only'||!(record.details||[]).some(t=>!isReferenceText(t)));
 const f=seed?formFromRecord(enrich&&!stored?{...record,details:stubOnly?[]:displayDetails(record)}:seed,mode):{mode:'new',category:CATEGORIES.includes(cat)?cat:'feats',edition:['2014','2024'].includes($('edition-filter').value)?$('edition-filter').value:(current?.edition||'2014'),source:'Custom homebrew',rights:'Author-owned',details:'',hitDie:8,saves:[],classes:[]};
 if(enrich&&stored)Object.assign(f,formFromRecord(stored,'edit'),{mode:'enrich',details:(stored.details||[]).join('\n')});
 f.mode=mode;
 const locked=enrich;
 const lockAttrs=locked?{disabled:'',readonly:''}:{};
 const form=el('form',{class:'custom-form',novalidate:''});
 const head=el('div',{class:'custom-editor-head'},el('h3',{id:'custom-editor-title'},mode==='new'?'Add custom entry':mode==='edit'?'Edit custom entry':stored?'Edit local rules':record.referenceOnly||record.approval==='reference-only'?'Add rules text':'Add local rules'),button('✕',()=>customDialog.close(),{'aria-label':'Close','class':'custom-close'}));
 const name=el('input',{type:'text',name:'name',value:f.name||'',maxlength:'160',required:'',...lockAttrs});
 const categorySel=select(CATEGORIES.map(c=>[c,categoryNames[c]]),f.category,()=>syncCategory());
 categorySel.name='category';if(locked)categorySel.disabled=true;
 const editionOpts=[['2014','2014'],['2024','2024']];if(f.edition==='unknown')editionOpts.push(['unknown','Edition unconfirmed']);
 const editionSel=select(editionOpts,f.edition,()=>{refreshParents();refreshSpellClasses();});
 editionSel.name='edition';if(locked)editionSel.disabled=true;
 const source=el('input',{type:'text',name:'source',value:f.source||'Custom homebrew',maxlength:'120'});
 const rights=el('input',{type:'text',name:'rights',value:f.rights||'Author-owned',maxlength:'120'});
 const details=el('textarea',{name:'details',rows:'8',placeholder:'Paste or write the rules and description. Each line becomes its own paragraph.'});
 details.value=f.details||'';
 const common=el('div',{class:'custom-grid'},field('Name',name),field('Category',categorySel),field('Edition',editionSel),field('Source',source),field('Rights',rights));
 // Classes
 const hitDie=select([['6','d6'],['8','d8'],['10','d10'],['12','d12']],String(f.hitDie||8),()=>{});hitDie.name='hitDie';
 const saves=checks('saves',AB.map(a=>[a,AB_NAMES[a]]),f.saves||[]);
 const casterType=select(CASTER_TYPES,f.casterType||'',()=>syncCaster());casterType.name='casterType';
 const casting=select([['','Choose ability'],...AB.map(a=>[a,AB_NAMES[a]])],f.casting||'',()=>{});casting.name='casting';
 const cantrips=el('input',{type:'checkbox',name:'cantrips',checked:f.cantrips!==false});
 const casterFields=el('div',{class:'custom-grid'},field('Spellcasting ability',casting),el('label',{class:'custom-check'},cantrips,'Has cantrips'));
 const classSection=el('fieldset',{class:'custom-section','data-for':'classes'},el('legend',{},'Class rules'),el('div',{class:'custom-grid'},field('Hit die',hitDie),field('Saving throws (choose two)',saves),field('Spellcasting',casterType)),casterFields,el('p',{class:'muted'},'Spellcasting adds the standard spell-slot progression for the chosen caster type, so spell lists and slot checks work in the builder. Leave it off for non-casters.'));
 // Subclasses
 const parentSel=el('select',{name:'parentChoice'});
 const parentText=el('input',{type:'text',name:'parentText',placeholder:'Or type a class name or ID',value:''});
 const subclassSection=el('fieldset',{class:'custom-section','data-for':'subclasses'},el('legend',{},'Subclass'),el('div',{class:'custom-grid'},field('Parent class',parentSel),field('Parent class (free text)',parentText)),el('p',{class:'muted'},'The subclass appears under this class in the Character Builder automatically.'));
 function refreshParents(){
  const ed=editionSel.value;
  const classes=data.filter(x=>x.category==='classes'&&(x.edition===ed||ed==='unknown')).sort((a,b)=>a.name.localeCompare(b.name));
  parentSel.replaceChildren(el('option',{value:''},'Choose a class…'),...classes.map(c=>el('option',{value:c.id},c.name+' · '+displayEdition(c.edition)+(c.local?' · local':''))));
  const p=f.parent||'';
  if(p&&classes.some(c=>c.id===p)){parentSel.value=p;parentText.value='';}
  else if(p){const byName=classes.find(c=>c.name.toLowerCase()===p.toLowerCase());if(byName){parentSel.value=byName.id;parentText.value='';}else{parentSel.value='';parentText.value=p;}}
 }
 parentText.addEventListener('input',()=>{if(parentText.value.trim())parentSel.value='';});
 parentSel.addEventListener('change',()=>{if(parentSel.value)parentText.value='';});
 // Spells
 const spellLevel=select(Array.from({length:10},(_,i)=>[String(i),i===0?'Cantrip':'Level '+i]),String(f.level??0),()=>{});spellLevel.name='level';
 const schoolOpts=[['', 'Not specified'],...SPELL_SCHOOLS.map(s=>[s,s])];if(f.school&&!SPELL_SCHOOLS.includes(f.school))schoolOpts.push([f.school,f.school]);
 const school=select(schoolOpts,f.school||'',()=>{});school.name='school';
 const txt=(n,v,ph='')=>el('input',{type:'text',name:n,value:v||'',placeholder:ph,maxlength:'160'});
 const castingTime=txt('castingTime',f.castingTime,'e.g. 1 action'),range=txt('range',f.range,'e.g. 60 feet'),duration=txt('duration',f.duration,'e.g. Instantaneous'),components=txt('components',f.components,'e.g. V, S, M');
 const ritual=el('input',{type:'checkbox',name:'ritual',checked:!!f.ritual}),concentration=el('input',{type:'checkbox',name:'concentration',checked:!!f.concentration});
 const spellClasses=el('div',{class:'custom-checks',role:'group','aria-label':'Classes that can cast this spell'});
 function refreshSpellClasses(){
  const ed=editionSel.value;
  const names=[...new Set(data.filter(x=>x.category==='classes'&&(x.edition===ed||ed==='unknown')).map(x=>x.name))].sort((a,b)=>a.localeCompare(b));
  for(const n of f.classes||[])if(!names.includes(n))names.push(n);
  const chosen=[...spellClasses.querySelectorAll('input:checked')].map(i=>i.value);
  const selected=chosen.length?chosen:(f.classes||[]);
  spellClasses.replaceChildren(...names.map(n=>el('label',{class:'custom-check'},el('input',{type:'checkbox',name:'classes',value:n,checked:selected.includes(n)}),n)));
 }
 const spellSection=el('fieldset',{class:'custom-section','data-for':'spells'},el('legend',{},'Spell'),el('div',{class:'custom-grid'},field('Level',spellLevel),field('School',school),field('Casting time',castingTime),field('Range',range),field('Duration',duration),field('Components',components),el('label',{class:'custom-check'},ritual,'Ritual'),el('label',{class:'custom-check'},concentration,'Concentration')),field('Classes that can cast it',spellClasses));
 // Items
 const typeOpts=[['', 'Not specified'],...ITEM_TYPES.map(s=>[s,s])];if(f.itemType&&!ITEM_TYPES.includes(f.itemType))typeOpts.push([f.itemType,f.itemType]);
 const itemType=select(typeOpts,f.itemType||'',()=>{});itemType.name='itemType';
 const rarityOpts=[['', 'Not specified'],...RARITIES.map(s=>[s,s])];if(f.rarity&&!RARITIES.includes(f.rarity))rarityOpts.push([f.rarity,f.rarity]);
 const rarity=select(rarityOpts,f.rarity||'',()=>{});rarity.name='rarity';
 const attunement=el('input',{type:'checkbox',name:'attunement',checked:!!f.attunement});
 const itemSection=el('fieldset',{class:'custom-section','data-for':'items'},el('legend',{},'Item'),el('div',{class:'custom-grid'},field('Item type',itemType),field('Rarity',rarity),el('label',{class:'custom-check'},attunement,'Requires attunement')));
 // Feats
 const featType=select([['','Not specified'],...FEAT_TYPES.map(t=>[t,t.replace('-',' ').replace(/^./,c=>c.toUpperCase())])],f.featType||'',()=>{});featType.name='featType';
 const minLevel=el('input',{type:'number',name:'minLevel',min:'1',max:'20',value:f.minLevel||''});
 const prereqAbility=select([['','None'],...AB.map(a=>[a,AB_NAMES[a]])],f.prereqAbility||'',()=>{});prereqAbility.name='prereqAbility';
 const prereqScore=el('input',{type:'number',name:'prereqScore',min:'1',max:'30',value:f.prereqScore||'',placeholder:'e.g. 13'});
 const prereqFeature=txt('prereqFeature',f.prereqFeature,'e.g. Spellcasting');
 const prereqSpellcasting=el('input',{type:'checkbox',name:'prereqSpellcasting',checked:!!f.prereqSpellcasting});
 const repeatable=el('input',{type:'checkbox',name:'repeatable',checked:!!f.repeatable});
 const featSection=el('fieldset',{class:'custom-section','data-for':'feats'},el('legend',{},'Feat'),el('div',{class:'custom-grid'},field('Feat type',featType),field('Minimum level',minLevel),field('Ability prerequisite',prereqAbility),field('Minimum ability score',prereqScore),field('Required feature (name)',prereqFeature),el('label',{class:'custom-check'},prereqSpellcasting,'Requires spellcasting'),el('label',{class:'custom-check'},repeatable,'Repeatable')),el('p',{class:'muted'},'In 2024, advancement choices offer origin and general feats (epic boons at level 19). Prerequisites are checked automatically.'));
 // Species
 const speed=el('input',{type:'number',name:'speed',min:'0',max:'200',value:f.speed||'',placeholder:'e.g. 30'});
 const raceSection=el('fieldset',{class:'custom-section','data-for':'races'},el('legend',{},'Species (optional)'),field('Speed (feet)',speed));
 const bgSection=el('fieldset',{class:'custom-section','data-for':'backgrounds'},el('p',{class:'muted'},'Backgrounds use the name, source, rules text, and optional Mechanical automation below (ASIs, skill proficiencies, etc.).'));
 // Mechanical automation (optional)
 const ef=f.effects||{};
 const hasEffects=!!(ef&&Object.keys(ef).length);
 const numIn=(name,val,attrs={})=>el('input',{type:'number',name,value:val??'',...attrs});
 const abBonusInputs=Object.fromEntries(AB.map(a=>[a,numIn('ef_ab_'+a,ef.abilityBonuses?.[a]??'',{min:'-10',max:'10',placeholder:'0'})]));
 const asiPresetVal=typeof ef.asiChoices==='string'?ef.asiChoices:(ef.asiChoices?.preset||'');
 const asiAbilitiesVal=Array.isArray(ef.asiChoices?.abilities)?ef.asiChoices.abilities:[];
 const asiPreset=select(ASI_CHOICE_PRESETS,asiPresetVal,()=>{});asiPreset.name='ef_asiChoices';
 const asiWrap=field('ASI choice preset (guided builder)',asiPreset);
 const efAsiAbilities=checks('ef_asiAb',AB.map(a=>[a,AB_NAMES[a]]),asiAbilitiesVal);
 const capEntry=Object.entries(ef.cappedAbilityBonuses||{})[0]||['',{bonus:'',max:''}];
 const capAbility=select([['','None'],...AB.map(a=>[a,AB_NAMES[a]])],capEntry[0]||'',()=>{});capAbility.name='ef_capAbility';
 const capBonus=numIn('ef_capBonus',capEntry[1]?.bonus??'',{min:'-10',max:'10',placeholder:'e.g. 2'});
 const capMax=numIn('ef_capMax',capEntry[1]?.max??'',{min:'1',max:'30',placeholder:'e.g. 20'});
 const floorEntry=Object.entries(ef.abilityFloors||{})[0]||['',''];
 const floorAbility=select([['','None'],...AB.map(a=>[a,AB_NAMES[a]])],floorEntry[0]||'',()=>{});floorAbility.name='ef_floorAbility';
 const floorScore=numIn('ef_floorScore',floorEntry[1]||'',{min:'1',max:'30',placeholder:'e.g. 19'});
 const skillOpts=Object.keys(SKILLS).map(k=>[k,title(k)]);
 const efSkillProf=checks('ef_skillProf',skillOpts,ef.skillProficiencies||[]);
 const efSkillExp=checks('ef_skillExp',skillOpts,ef.skillExpertise||[]);
 const efSkillChoiceCount=numIn('ef_skillChoiceCount',ef.skillChoices?.count??'',{min:'0',max:'6',placeholder:'0'});
 const efSkillChoiceFrom=checks('ef_skillChoiceFrom',skillOpts,ef.skillChoices?.from||[]);
 const efSaveProf=checks('ef_saveProf',AB.map(a=>[a,AB_NAMES[a]]),ef.saveProficiencies||[]);
 const efSaveBonus=numIn('ef_saveBonus',ef.saveBonus??'',{min:'-10',max:'10',placeholder:'0'});
 const efAcBonus=numIn('ef_acBonus',ef.acBonus??'',{min:'-10',max:'20',placeholder:'0'});
 const efReqUnarmored=el('input',{type:'checkbox',name:'ef_reqUnarmored',checked:!!ef.requiresUnarmored});
 const efReqNoShield=el('input',{type:'checkbox',name:'ef_reqNoShield',checked:!!ef.requiresNoShield});
 const efInitBonus=numIn('ef_initBonus',ef.initiativeBonus??'',{min:'-10',max:'20',placeholder:'0'});
 const efSpeedBonus=numIn('ef_speedBonus',ef.speedBonus??'',{min:'-30',max:'120',step:'5',placeholder:'0'});
 const efHpPerLevel=numIn('ef_hpPerLevel',ef.hpPerLevel??'',{min:'-10',max:'20',placeholder:'0'});
 const efDarkvision=numIn('ef_darkvision',ef.darkvision??'',{min:'0',max:'300',step:'5',placeholder:'e.g. 60'});
 const efAttuneBonus=numIn('ef_attuneBonus',ef.attunementSlotsBonus??'',{min:'-3',max:'10',placeholder:'0'});
 const efMinLevel=numIn('ef_minLevel',ef.minLevel??'',{min:'1',max:'20',placeholder:'1'});
 // Weapon automation
 const efW=ef.weapon||{};
 const efWeaponDmg=txt('ef_w_damage',efW.damage,'e.g. 1d8');
 const efWeaponType=select([['','Not specified'],...DAMAGE_TYPES.map(t=>[t,title(t)])],efW.damageType||'',()=>{});efWeaponType.name='ef_w_type';
 const efWeaponAb=select(WEAPON_ABILITIES,efW.ability||'auto',()=>{});efWeaponAb.name='ef_w_ability';
 const efWeaponMagic=numIn('ef_w_magic',efW.magicBonus??'',{min:'-5',max:'10',placeholder:'0'});
 const efWeaponVers=txt('ef_w_versatile',efW.versatileDamage,'e.g. 1d10');
 const efWeaponProf=el('input',{type:'checkbox',name:'ef_w_prof',checked:efW.proficient!==false});
 const efWeaponProps=checks('ef_w_props',WEAPON_PROPERTIES.map(p=>[p,title(p)]),efW.properties||[]);
 const weaponSub=el('fieldset',{class:'custom-sub'},el('legend',{},'Weapon attack & damage automation'),el('div',{class:'custom-grid'},field('Damage dice',efWeaponDmg),field('Damage type',efWeaponType),field('Attack ability',efWeaponAb),field('Magic bonus (+1/+2/+3)',efWeaponMagic),field('Versatile 2H dice (optional)',efWeaponVers),el('label',{class:'custom-check'},efWeaponProf,'Proficient by default')),field('Weapon properties',efWeaponProps));
 // Armor / shield automation
 const efA=ef.armor||{};
 const efArmorCat=select([['','Not armor / shield'],...ARMOR_CATEGORIES.map(k=>[k,title(k)])],efA.category||'',()=>{});efArmorCat.name='ef_a_cat';
 const efArmorBase=numIn('ef_a_base',efA.baseAC??'',{min:'0',max:'30',placeholder:'e.g. 14 (or 2 for shield)'});
 const efArmorMaxDex=numIn('ef_a_maxDex',efA.maxDex??'',{min:'0',max:'10',placeholder:'Blank = auto'});
 const efArmorMagic=numIn('ef_a_magic',efA.acBonus??'',{min:'-5',max:'10',placeholder:'0'});
 const armorSub=el('fieldset',{class:'custom-sub'},el('legend',{},'Armor & shield AC automation'),el('div',{class:'custom-grid'},field('Armor category',efArmorCat),field('Base AC',efArmorBase),field('Max DEX bonus',efArmorMaxDex),field('Magic AC bonus',efArmorMagic)));
 // Defenses
 const dmgOpts=DAMAGE_TYPES.map(t=>[t,title(t)]);
 const efRes=checks('ef_res',dmgOpts,ef.resistances||[]);
 const efImm=checks('ef_imm',dmgOpts,ef.immunities||[]);
 const efVul=checks('ef_vul',dmgOpts,ef.vulnerabilities||[]);
 const efCondImm=txt('ef_condImm',(ef.conditionImmunities||[]).join(', '),'e.g. charmed, poisoned');
 const efResChoiceCount=numIn('ef_resChoiceCount',ef.resistanceChoice?.count??'',{min:'0',max:'5',placeholder:'0'});
 const efResChoiceFrom=checks('ef_resChoiceFrom',dmgOpts,ef.resistanceChoice?.from||[]);
 const effectsDetails=el('details',{class:'custom-effects',...(hasEffects?{open:''}:{})},
  el('summary',{},'Mechanical automation (optional)'),
  el('div',{class:'custom-effects-body'},
   el('fieldset',{class:'custom-sub'},el('legend',{},'ASIs & ability scores'),
    el('div',{class:'custom-ab-grid'},...AB.map(a=>field(AB_NAMES[a]+' bonus',abBonusInputs[a]))),
    el('div',{class:'custom-grid'},asiWrap,field('Ability floor (stat)',floorAbility),field('Ability floor (minimum score)',floorScore)),
    field('Allowed ASI abilities (optional — leave blank for all 6)',efAsiAbilities),
    el('div',{class:'custom-grid'},field('Capped ability bonus (stat)',capAbility),field('Capped bonus (+N)',capBonus),field('Max score cap',capMax))
   ),
   weaponSub,
   armorSub,
   el('fieldset',{class:'custom-sub'},el('legend',{},'Skills, saves & combat bonuses'),
    el('div',{class:'custom-grid'},field('All saves bonus',efSaveBonus),field('Flat AC bonus',efAcBonus),field('Initiative bonus',efInitBonus),field('Speed bonus (ft.)',efSpeedBonus),field('HP per level',efHpPerLevel),field('Darkvision (ft.)',efDarkvision),field('Attunement slots bonus',efAttuneBonus),field('Unlocks at level (optional)',efMinLevel)),
    el('div',{class:'row'},el('label',{class:'custom-check'},efReqUnarmored,'Only while unarmored'),el('label',{class:'custom-check'},efReqNoShield,'Only without a shield')),
    field('Saving throw proficiencies',efSaveProf),
    field('Skill proficiencies',efSkillProf),
    field('Skill expertise',efSkillExp),
    el('details',{class:'custom-sub-more'},el('summary',{},'Skill choice grant (optional)'),el('div',{class:'custom-grid'},field('Choose N skills',efSkillChoiceCount)),field('Allowed skills (leave blank for any)',efSkillChoiceFrom))
   ),
   el('fieldset',{class:'custom-sub'},el('legend',{},'Resistances, immunities & vulnerabilities'),
    field('Damage resistances',efRes),
    field('Damage immunities',efImm),
    field('Damage vulnerabilities',efVul),
    field('Condition immunities (comma-separated)',efCondImm),
    el('details',{class:'custom-sub-more'},el('summary',{},'Choice-based resistance (optional)'),el('div',{class:'custom-grid'},field('Choose N resistances',efResChoiceCount)),field('Allowed damage types (leave blank for any)',efResChoiceFrom))
   )
  )
 );
 const errors=el('div',{class:'custom-errors',role:'alert',hidden:''});
 const idNote=el('p',{class:'muted custom-id'});
 const saveBtn=el('button',{type:'submit',class:'custom-save'},'Save to my custom content');
 const foot=el('div',{class:'custom-editor-foot'},idNote,el('div',{class:'row'},enrich&&stored?button('Revert local rules',async()=>{customDialog.close();await deleteCustomEntry(record.id,record.name,true);}):null,mode==='edit'?button('Delete',async()=>{customDialog.close();await deleteCustomEntry(record.id,record.name);}):null,button('Cancel',()=>customDialog.close()),saveBtn));
 const lockNote=locked?el('p',{class:'notice'},'This adds your own rules text to the built-in entry “'+record.name+'”. Its name, category and edition stay fixed so the text attaches to the right entry. Saved only on this device.'):null;
 form.append(head,...[lockNote].filter(Boolean),common,classSection,subclassSection,spellSection,itemSection,featSection,raceSection,bgSection,effectsDetails,field('Rules & description',details,'custom-details'),errors,foot);
 function syncCaster(){casterFields.hidden=!casterType.value;}
 function syncItemEffects(){
  const isItem=categorySel.value==='items',t=itemType.value;
  weaponSub.hidden=!isItem||(!!t&&t!=='Weapon'&&!efWeaponDmg.value.trim());
  armorSub.hidden=!isItem||(!!t&&t!=='Armor'&&t!=='Shield'&&!efArmorCat.value);
 }
 itemType.addEventListener('change',syncItemEffects);
 function syncCategory(){
  const c=categorySel.value;
  for(const s of form.querySelectorAll('.custom-section'))s.hidden=s.dataset.for!==c;
  effectsDetails.hidden=c==='spells';
  asiWrap.hidden=c==='items';
  syncItemEffects();
  if(c==='subclasses')refreshParents();
  if(c==='spells')refreshSpellClasses();
  idNote.textContent=mode==='new'?'A unique ID is created automatically when you save.':locked?'Entry ID: '+record.id:'ID: '+(record?.id||'');
 }
 syncCaster();refreshParents();refreshSpellClasses();syncCategory();
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  const val=n=>form.elements[n]?.value??'';
  const checked=n=>[...form.querySelectorAll('input[name="'+n+'"]:checked')].map(i=>i.value);
  const values={mode,id:record?.id,name:val('name'),category:categorySel.value,edition:editionSel.value,source:val('source'),rights:val('rights'),details:details.value,
   hitDie:hitDie.value,saves:checked('saves'),casterType:casterType.value,casting:casting.value,cantrips:cantrips.checked,
   parent:parentText.value.trim()||parentSel.value,
   level:Number(spellLevel.value),school:school.value,castingTime:castingTime.value,range:range.value,duration:duration.value,components:components.value,ritual:ritual.checked,concentration:concentration.checked,classes:checked('classes'),
   itemType:itemType.value,rarity:rarity.value,attunement:attunement.checked,
   featType:featType.value,minLevel:minLevel.value,prereqAbility:prereqAbility.value,prereqScore:prereqScore.value,prereqFeature:prereqFeature.value,prereqSpellcasting:prereqSpellcasting.checked,repeatable:repeatable.checked,
    speed:speed.value,
    effects:{
     abilityBonuses:Object.fromEntries(AB.map(a=>[a,abBonusInputs[a].value])),
     abilityFloors:floorAbility.value&&floorScore.value?{[floorAbility.value]:floorScore.value}:{},
     cappedAbilityBonuses:capAbility.value&&capBonus.value!==''?{[capAbility.value]:{bonus:capBonus.value,max:capMax.value||20}}:{},
     asiChoices:categorySel.value==='items'?'':(asiPreset.value?(checked('ef_asiAb').length?{preset:asiPreset.value,abilities:checked('ef_asiAb')}:asiPreset.value):''),
     skillProficiencies:checked('ef_skillProf'),
     skillExpertise:checked('ef_skillExp'),
     skillChoices:efSkillChoiceCount.value?{count:efSkillChoiceCount.value,from:checked('ef_skillChoiceFrom')}:null,
     saveProficiencies:checked('ef_saveProf'),
     saveBonus:efSaveBonus.value,
     acBonus:efAcBonus.value,
     requiresUnarmored:efReqUnarmored.checked,
     requiresNoShield:efReqNoShield.checked,
     initiativeBonus:efInitBonus.value,
     speedBonus:efSpeedBonus.value,
     hpPerLevel:efHpPerLevel.value,
     darkvision:efDarkvision.value,
     attunementSlotsBonus:efAttuneBonus.value,
     minLevel:efMinLevel.value,
     weapon:categorySel.value==='items'&&efWeaponDmg.value.trim()?{damage:efWeaponDmg.value,damageType:efWeaponType.value,ability:efWeaponAb.value,magicBonus:efWeaponMagic.value,versatileDamage:efWeaponVers.value,proficient:efWeaponProf.checked,properties:checked('ef_w_props')}:null,
     armor:categorySel.value==='items'&&efArmorCat.value?{category:efArmorCat.value,baseAC:efArmorBase.value,maxDex:efArmorMaxDex.value,acBonus:efArmorMagic.value}:null,
     resistances:checked('ef_res'),
     immunities:checked('ef_imm'),
     vulnerabilities:checked('ef_vul'),
     conditionImmunities:efCondImm.value,
     resistanceChoice:efResChoiceCount.value?{count:efResChoiceCount.value,from:checked('ef_resChoiceFrom')}:null,
    }};
  const pack=customPackOf(packs);
  const takenIds=new Set([...data.map(x=>x.id),...packs.flatMap(p=>p.entries.map(x=>x.id))]);
  if(mode==='edit')takenIds.delete(record.id);
  const prior=enrich?record:mode==='edit'?record:null;
  const {entry,errors:errs}=buildCustomEntry(values,{takenIds,prior});
  if(mode==='new'){
   const clash=data.find(x=>x.category===entry.category&&x.edition===entry.edition&&x.name.toLowerCase()===entry.name.toLowerCase()&&!isCustomId(x.id));
   if(clash&&!clash.local)errs.push('A built-in entry named “'+clash.name+'” already exists in this category and edition. Open it in the Compendium and use “'+(clash.referenceOnly||clash.approval==='reference-only'?'Add rules text':'Add local rules')+'” to add your text to it, or choose a different name.');
  }
  if(errs.length){errors.replaceChildren(el('strong',{},'Please fix:'),el('ul',{},...errs.map(m=>el('li',{},m))));errors.hidden=false;errors.scrollIntoView({block:'nearest'});return;}
  errors.hidden=true;
  try{
   const next=upsertCustom(packs,normalizePack({schema:1,entries:[entry]})[0]);
   await save('packs',customPackOf(next));
   packs=next;refreshData();
   if(!$('data').hidden)renderData();
   if(!$('characters').hidden)renderVault();
   customDialog.close();
   if(!$('compendium').hidden){const saved=data.find(x=>x.id===entry.id);if(saved){if(saved.category!==category){category=saved.category;limit=40;renderCompendium();}showEntry(saved);}}
   status((enrich?(stored?'Updated local rules for ':'Added rules text to '):mode==='edit'?'Updated custom entry ':'Added custom entry ')+'“'+entry.name+'” · saved in My custom content on this device.');
  }catch(err){errors.replaceChildren('Could not save: '+err.message);errors.hidden=false;}
 });
 customDialog.replaceChildren(form);
 customForm=form;
 customDialog.showModal();
 name.focus();
}
async function deleteCustomEntry(id,name,revert=false){
 if(!confirm(revert?'Remove your local rules for “'+name+'”? The built-in entry returns to its original state.':'Delete the custom entry “'+name+'”? Characters using it may show it as unresolved.'))return;
 try{
  const next=removeCustom(packs,id),pack=customPackOf(next);
  if(pack)await save('packs',pack);else await remove('packs',CUSTOM_PACK_ID);
  packs=next;refreshData();
  if(!$('data').hidden)renderData();
  if(!$('characters').hidden)renderVault();
  const again=data.find(x=>x.id===id);
  if(!$('compendium').hidden){if(again)showEntry(again);else{activeEntry=null;$('entry').replaceChildren(el('h3',{},'Select an entry'));}}
  status(revert?'Removed local rules for “'+name+'”.':'Deleted custom entry “'+name+'”.');
 }catch(err){status('Could not update custom content: '+err.message);}
}
$('custom-add-compendium').onclick=()=>openCustomEditor({mode:'new'});
$('custom-add-settings').onclick=()=>openCustomEditor({mode:'new',category:'feats'});
$('custom-export').onclick=()=>{
 const pack=customPackOf(packs);
 if(!pack||!pack.entries.length){status('No custom content yet. Use “+ Add custom entry” or “Add rules text” on a Compendium entry.');return;}
 const out=exportCustomPack(packs);
 try{normalizePack(out);}catch(err){status('Custom content export failed validation: '+err.message);return;}
 jsonDownload('nexus-my-custom-content.json',out);
 status('Exported '+out.entries.length+' custom entr'+(out.entries.length===1?'y':'ies')+'.');
};
async function start(){try{let m=await (await fetch('./data/manifest.json')).json();base=mergeCatalogue((await Promise.all(m.files.map(async path=>{let r=await fetch(path);if(!r.ok)throw Error('Catalog load failed: '+path);return r.json();}))).flat());[chars,packs]=await Promise.all([list('characters'),list('packs')]);let settings=await list('settings');policy=settings.find(x=>x.id==='policy')?.decisions||{};config=settings.find(x=>x.id==='content-config')?.config||config;current=chars[0]||null;refreshData();status(data.length+' compendium entries · '+chars.length+' local characters');if('serviceWorker'in navigator){try{await navigator.serviceWorker.register('./sw.js');navigator.serviceWorker.ready.then(()=>status('Offline cache ready · '+data.length+' entries · local character storage'));}catch(e){status('Nexus loaded, offline installation unavailable: '+e.message);}}}catch(e){status('Nexus could not initialize: '+e.message);}}
show('compendium');start();

const buildSteps=['Home','Species','Class','Background','Abilities','Choices','Spells','Equipment','Review'];
function buildWizard(c,d){
 const hasMagic=c.classes.some(x=>{const e=data.find(r=>r.id===x.id),sub=data.find(r=>r.id===x.subclass);return !!e?.casting||['Artificer','Magus','Bard','Cleric','Druid','Paladin','Ranger','Sorcerer','Warlock','Wizard'].includes(e?.name)||/eldritch knight|arcane trickster/i.test(sub?.name||'');})||c.spells.length>0||d.creation.features.some(f=>/spellcasting|innate magic|cantrip|magic initiate/i.test(f.name||'')); 
 const stages=buildSteps.map((_,i)=>i).filter(i=>i!==6||hasMagic);let step=Math.max(0,Math.min(8,c.buildStep||0));if(!stages.includes(step))step=7;const pos=stages.indexOf(step);const go=i=>update(x=>x.buildStep=i);
 const scoreCost={8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9};
 let content=[()=>panel('Begin your adventure',el('p',{},'Rules edition: '+c.edition),label('Character name',input(c.name,x=>update(c=>c.name=x))),button('Character portrait',()=>{tab='Portrait';renderVault();})),()=>panel('Choose species',selection('races',c.race,x=>update(c=>c.race=x))),()=>overview(c,d,'class'),()=>panel('Choose background',selection('backgrounds',c.background,x=>update(c=>c.background=x))),()=>el('div',{},panel('Ability generation',button('Enter Discord rolls',()=>{const raw=prompt('Enter six rolled scores in STR, DEX, CON, INT, WIS, CHA order, separated by spaces or commas.',AB.map(k=>c.stats[k]).join(' '));if(raw===null)return;const values=raw.trim().split(/[\s,]+/).map(Number);if(values.length!==6||values.some(v=>!Number.isInteger(v)||v<3||v>18)){alert('Enter exactly six whole-number rolls between 3 and 18.');return;}update(c=>{c.abilityMethod='manual';AB.forEach((k,i)=>c.stats[k]=values[i]);});}),button('Standard array',()=>update(c=>{c.abilityMethod='array';AB.forEach((k,i)=>c.stats[k]=[15,14,13,12,10,8][i]);})),button('Roll 4d6 drop lowest',()=>update(c=>AB.forEach(k=>c.stats[k]=Array.from({length:4},()=>1+Math.floor(Math.random()*6)).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0)))),button('Start point buy',()=>update(c=>{c.abilityMethod='pointbuy';AB.forEach(k=>c.stats[k]=8);})),el('p',{},c.abilityMethod==='pointbuy'&&AB.every(k=>scoreCost[c.stats[k]]!==undefined)?'Point buy: '+AB.reduce((n,k)=>n+scoreCost[c.stats[k]],0)+' / 27 points (manual allocation)':'Manual or rolled scores')),overview(c,d,'scores')),()=>creationPanel(c,d),()=>spells(c,d),()=>inventory(c),()=>panel('Review character',el('p',{},c.name+' · Level '+d.level),...validate(c,data).errors.map(x=>el('p',{class:'notice'},String(x))),...validate(c,data).warnings.map(x=>el('p',{class:'muted'},String(x))),button('View character sheet',()=>{tab='Overview';renderVault();}))][step]();
 return el('div',{class:'build-wizard'},el('nav',{class:'build-steps'},...stages.map((i,n)=>button((n+1)+'. '+buildSteps[i],()=>go(i),{'aria-pressed':i===step}))),el('p',{class:'flag'},'Step '+(pos+1)+' of '+stages.length),...(c.guided&&d.creation.groups.some(g=>g.selected.length<g.choose)?[el('div',{class:'notice'},d.creation.groups.filter(g=>g.selected.length<g.choose).length+' required choices outstanding. ',button('Complete choices',()=>go(5)))]:[]),content,el('div',{class:'row wizard-actions'},button('Back',()=>go(stages[pos-1]),{disabled:pos===0}),button(step===8?'Character sheet':'Next',()=>{if(step===8){tab='Overview';renderVault();}else go(stages[pos+1]);})));}

function printMechanicalSections(c,d,add){
 const defLines=[];
 if(d.darkvision)defLines.push('Darkvision: '+d.darkvision+' ft.');
 if(d.saveBonus)defLines.push('All saves bonus: '+sign(d.saveBonus));
 if(d.resistances?.length)defLines.push('Resistances: '+d.resistances.join(', '));
 if(d.immunities?.length)defLines.push('Immunities: '+d.immunities.join(', '));
 if(d.vulnerabilities?.length)defLines.push('Vulnerabilities: '+d.vulnerabilities.join(', '));
 if(d.conditionImmunities?.length)defLines.push('Condition immunities: '+d.conditionImmunities.join(', '));
 if(defLines.length){add('h2','Defenses and senses');add('p',defLines.join("\n"));}
 const atkLines=[...(d.weaponAttacks||[]).map(w=>w.name+': '+sign(w.toHit)+' to hit, '+w.damage+(w.versatile?' (2H: '+w.versatile+')':'')+(w.properties.length?' ['+w.properties.join(', ')+']':'')),...c.attacks.map(a=>a.name+': '+sign(a.bonus)+' to hit, '+a.damage)];
 if(atkLines.length){add('h2','Attacks');add('p',atkLines.join("\n"));}
 if(d.casting){const spLines=['Spellcasting ability: '+d.casting.toUpperCase()+' | Spell attack: '+sign(d.spellAttack)+' | Spell save DC: '+d.spellDC];for(const sc of d.scaledCantrips||[])spLines.push(sc.name+' (cantrip): '+sc.scaled);add('h2','Spellcasting');add('p',spLines.join("\n"));}
 if(d.combatNotes?.length){add('h2','Active combat notes');add('p',d.combatNotes.join("\n"));}
}
function printCharacter(c,d){const w=window.open('','_blank');if(!w){status('Allow pop-ups to print your character.');return;}const doc=w.document;doc.title=c.name+' — Character sheet';const add=(tag,value)=>{const n=doc.createElement(tag);n.textContent=value;doc.body.append(n);};const css=doc.createElement('style');css.textContent='body{font:12pt system-ui;color:#111;margin:24px}h1,h2{break-after:avoid}p{white-space:pre-wrap} @media print{body{margin:0}}';doc.head.append(css);add('h1',c.name);add('p',c.edition+' rules · Level '+d.level+' · '+c.classes.map(x=>(data.find(r=>r.id===x.id)?.name||x.id)+' '+x.level).join(' / '));add('p','Species: '+(data.find(r=>r.id===c.race)?.name||'—')+' | Background: '+(data.find(r=>r.id===c.background)?.name||'—'));add('h2','Ability scores');add('p',AB.map(k=>k.toUpperCase()+' '+d.stats[k]+' ('+sign(d.mods[k])+')').join(' · '));add('p','AC '+d.ac+' | HP '+d.hp+' | Initiative '+sign(d.initiative)+' | Proficiency +'+d.pb);add('h2','Saving throws and skills');add('p',Object.entries(d.saves).map(([k,v])=>k.toUpperCase()+' '+sign(v)).join(' · '));add('p',Object.entries(d.skillMods).map(([k,v])=>k+' '+sign(v)).join(' · '));printMechanicalSections(c,d,add);add('h2','Features and feats');add('p',[...d.creation.features.map(f=>f.name),...c.features,...d.creation.selectedFeats.map(id=>data.find(r=>r.id===id)?.name||id)].join('\n'));add('h2','Spells');add('p',c.spells.map(x=>x.name+' (level '+x.level+')').join('\n')||'None');add('h2','Inventory');add('p',c.items.map(x=>x.qty+' × '+x.name+(isItemEquipped(x,data.find(r=>r.id===x.id))?' (equipped)':'')).join('\n')+'\nGold: '+c.gold);add('h2','Notes');add('p',c.notes||'');w.focus();w.print();}

const starterPackages={"2014":{"Barbarian":[["Greataxe",1],["Handaxe",2],["Explorer's Pack",1],["Javelin",4]],"Bard":[["Rapier",1],["Diplomat's Pack",1],["Lute",1],["Leather Armor",1],["Dagger",1]],"Cleric":[["Mace",1],["Scale Mail",1],["Light Crossbow",1],["Crossbow Bolt",20],["Priest's Pack",1],["Shield",1],["Holy Symbol",1]],"Druid":[["Shield",1],["Scimitar",1],["Leather Armor",1],["Explorer's Pack",1],["Druidic Focus",1]],"Fighter":[["Chain Mail",1],["Longsword",1],["Shield",1],["Light Crossbow",1],["Crossbow Bolt",20],["Explorer's Pack",1]],"Monk":[["Shortsword",1],["Explorer's Pack",1],["Dart",10]],"Paladin":[["Longsword",1],["Shield",1],["Javelin",5],["Priest's Pack",1],["Chain Mail",1],["Holy Symbol",1]],"Ranger":[["Scale Mail",1],["Shortsword",2],["Explorer's Pack",1],["Longbow",1],["Arrow",20]],"Rogue":[["Rapier",1],["Shortbow",1],["Arrow",20],["Burglar's Pack",1],["Leather Armor",1],["Dagger",2],["Thieves' Tools",1]],"Sorcerer":[["Light Crossbow",1],["Crossbow Bolt",20],["Component Pouch",1],["Explorer's Pack",1],["Dagger",2]],"Warlock":[["Light Crossbow",1],["Crossbow Bolt",20],["Component Pouch",1],["Scholar's Pack",1],["Leather Armor",1],["Quarterstaff",1],["Dagger",2]],"Wizard":[["Quarterstaff",1],["Component Pouch",1],["Scholar's Pack",1],["Spellbook",1]]},"2024":{"Magus":[["Studded Leather Armor",1],["Longbow",1],["Arrow",20],["Quiver",1],["Rapier",1],["Component Pouch",1],["Diamond (50 gp)",1]]}};
function starterPanel(c){const name=data.find(r=>r.id===c.classes[0]?.id)?.name;const pack=starterPackages[c.edition]?.[name];if(!pack)return el('p',{class:'muted'},'Starting equipment package not yet modelled for this class and edition.');const key=c.edition+':'+name;const claimed=!!c.starterClassClaim;const gold=name==='Magus'&&c.edition==='2024'?4:0;const grant=(cash=false)=>{if(c.starterClassClaim)return;update(x=>{if(x.starterClassClaim)return;x.starterClassClaim=key;if(cash){x.gold+=200;return;}x.gold+=gold;for(const [name,qty] of pack){const r=data.find(r=>r.category==='items'&&r.edition===x.edition&&r.name.toLowerCase()===name.toLowerCase());const id=r?.id||'starter:'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-');const existing=x.items.find(i=>i.id===id);if(existing)existing.qty+=qty;else x.items.push({id,name:r?.name||name,qty,equipped:itemDefaultEquipped(r)});}});};return el('div',{class:'notice'},el('h4',{},'Starting class equipment'),el('p',{},pack.map(([n,q])=>q+' × '+n).join(', ')+(gold?' · '+gold+' gp':'')),el('p',{class:'muted'},claimed?'Starting class equipment or gold already claimed.':'One standard equipment combination; alternative choices and background grants are not yet modelled.'),button('Add starting equipment',()=>grant(),{disabled:claimed}),name==='Magus'&&c.edition==='2024'?button('Take 200 gp instead',()=>grant(true),{disabled:claimed}):null);}

function advancementPicker(c,g){const selected=g.options.find(o=>o.id===g.selected[0]);const root=el('div',{class:'advancement-picker'});const body=el('div',{});const commit=id=>update(x=>{x.creationChoices={...x.creationChoices,[g.key]:id?[id]:[]};});const feats=g.options.filter(o=>o.feat),asi=g.options.filter(o=>o.bonuses);function show(mode){body.replaceChildren();if(mode==='feat'){const results=el('div',{});const search=el('input',{type:'search',placeholder:'Search eligible feats', 'aria-label':'Search eligible feats'});const render=()=>{const q=search.value.toLowerCase().trim();results.replaceChildren(select([['','Choose feat'],...feats.filter(o=>o.id===selected?.id||o.name.toLowerCase().includes(q)).map(o=>[o.id,o.name])],selected?.feat?selected.id:'',commit));};search.addEventListener('input',render);body.append(search,results);render();}else{const doubles=asi.filter(o=>Object.values(o.bonuses).includes(2));const splits=asi.filter(o=>Object.keys(o.bonuses).length===2);const sub=el('div',{});const draw=kind=>{sub.replaceChildren();if(kind==='double'){sub.append(select([['','Choose ability (+2)'],...doubles.map(o=>[o.id,o.name])],doubles.some(o=>o.id===selected?.id)?selected.id:'',commit));}else{let first=Object.keys(selected?.bonuses||{})[0]||'';const second=el('div',{});const drawSecond=()=>{second.replaceChildren(select([['','Choose second ability (+1)'],...splits.filter(o=>first&&o.bonuses[first]).map(o=>[o.id,Object.keys(o.bonuses).find(k=>k!==first).toUpperCase()])],splits.some(o=>o.id===selected?.id&&o.bonuses[first])?selected.id:'',commit));};sub.append(label('First ability (+1)',select([['','Choose ability'],...AB.filter(k=>splits.some(o=>o.bonuses[k])).map(k=>[k,k.toUpperCase()])],first,k=>{first=k;drawSecond();})),label('Second ability (+1)',second));drawSecond();}};body.append(el('div',{class:'row'},button('+2 to one ability',()=>draw('double')),button('+1 to two abilities',()=>draw('split'))),sub);draw(selected&&Object.keys(selected.bonuses||{}).length===2?'split':'double');}}root.append(el('div',{class:'row'},asi.length?button('Ability Score Improvement',()=>show('asi')):null,feats.length?button('Choose a feat',()=>show('feat')):null,selected?button('Clear selection',()=>commit('')):null),body);if(selected)root.append(el('p',{class:'flag'},'Selected: '+selected.name));if(selected?.feat||!asi.length)show('feat');else if(selected)show('asi');else body.append(el('p',{class:'muted'},'Choose an ability improvement or a feat above.'));return root;}

const spellFilters={query:'',level:'all',selected:false,school:'all',source:'all'};
function spellChecklist(c){const root=el('div',{class:'spell-checklist'}),list=el('div',{class:'spell-checklist-results'}),count=el('p',{class:'muted'});const search=el('input',{type:'search',placeholder:'Search spells',value:spellFilters.query,'aria-label':'Search spells'});const level=select([['all','All levels'],['0','Cantrips'],...Array.from({length:9},(_,i)=>[String(i+1),'Level '+(i+1)])],spellFilters.level,v=>{spellFilters.level=v;draw();});const draw=()=>{const q=spellFilters.query.toLowerCase().trim();const known=new Set(c.spells.map(x=>x.id));const rows=data.filter(r=>r.category==='spells'&&selectable(r,c.edition)&&(known.has(r.id)||!c.guided||c.manualSpellAccess||spellEligible(r,c,data))&&(spellFilters.selected?known.has(r.id):!known.has(r.id))&&(spellFilters.level==='all'||String(r.level)===spellFilters.level)&&(spellFilters.school==='all'||String(r.school||'Unknown')===spellFilters.school)&&(spellFilters.source==='all'||String(r.catalogSource||r.source||'Unknown')===spellFilters.source)&&r.name.toLowerCase().includes(q)).sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name));count.textContent=known.size+' selected · '+rows.length+' matching spells';list.replaceChildren(...rows.map(r=>el('label',{class:'spell-check-row'},el('input',{type:'checkbox',checked:known.has(r.id),onchange:e=>{const top=list.scrollTop;update(x=>{if(e.target.checked){const error=addSpellSelection(x,r,spellBudget(x,data,creationState(x,data)));if(error)status(error);}else x.spells=x.spells.filter(s=>s.id!==r.id);});requestAnimationFrame(()=>{const next=document.querySelector('.spell-checklist-results');if(next)next.scrollTop=top;});}}),el('span',{},r.name),el('small',{},r.level?'Lv '+r.level:'Cantrip'))));};search.addEventListener('input',()=>{spellFilters.query=search.value;draw();});const filterOptions=(key,get,labelText)=>select([['all',labelText],...Array.from(new Set(data.filter(r=>r.category==='spells'&&selectable(r,c.edition)).map(get))).sort().map(v=>[v,v])],spellFilters[key],v=>{spellFilters[key]=v;draw();});root.append(el('div',{class:'row'},search,level,filterOptions('school',r=>String(r.school||'Unknown'),'All schools'),filterOptions('source',r=>String(r.catalogSource||r.source||'Unknown'),'All sources'),label('Show selected spells instead',el('input',{type:'checkbox',checked:spellFilters.selected,onchange:e=>{spellFilters.selected=e.target.checked;draw();}}))),count,list);draw();return root;}

const itemFilters={query:'',type:'all',rarity:'all',source:'all',selected:false};
function inventoryChecklist(c){const root=el('div',{class:'spell-checklist'}),list=el('div',{class:'spell-checklist-results'}),count=el('p',{class:'muted'});const records=data.filter(r=>r.category==='items'&&selectable(r,c.edition));const type=r=>String(r.itemType||r.equipmentCategory?.name||r.equipment_category?.name||r.type||'Unclassified');const rarity=r=>String(r.rarity?.name||r.rarity||'Unspecified');const source=r=>String(r.catalogSource||r.source||'Unknown');const search=el('input',{type:'search',placeholder:'Search equipment',value:itemFilters.query,'aria-label':'Search equipment'});const filter=(key,get,title)=>select([['all',title],...Array.from(new Set(records.map(get))).sort().map(v=>[v,v])],itemFilters[key],v=>{itemFilters[key]=v;draw();});function draw(){const known=new Map(c.items.map(x=>[x.id,x]));const q=itemFilters.query.toLowerCase().trim();const rows=records.filter(r=>(!itemFilters.selected||known.has(r.id))&&(itemFilters.type==='all'||type(r)===itemFilters.type)&&(itemFilters.rarity==='all'||rarity(r)===itemFilters.rarity)&&(itemFilters.source==='all'||source(r)===itemFilters.source)&&r.name.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name));count.textContent=c.items.length+' inventory entries · '+rows.length+' matching items';list.replaceChildren(...rows.map(r=>el('label',{class:'spell-check-row'},el('input',{type:'checkbox',checked:known.has(r.id),onchange:e=>{const top=list.scrollTop;update(x=>{if(e.target.checked){if(!x.items.some(i=>i.id===r.id))x.items.push({id:r.id,name:r.name,qty:1,equipped:itemDefaultEquipped(r)});}else x.items=x.items.filter(i=>i.id!==r.id);});requestAnimationFrame(()=>{const next=document.querySelector('.inventory-checklist .spell-checklist-results');if(next)next.scrollTop=top;});}}),el('span',{},r.name),el('small',{},known.has(r.id)?'× '+known.get(r.id).qty:rarity(r)))));}root.classList.add('inventory-checklist');search.addEventListener('input',()=>{itemFilters.query=search.value;draw();});root.append(el('div',{class:'row'},search,filter('type',type,'All item types'),filter('rarity',rarity,'All rarities'),filter('source',source,'All sources'),label('Selected only',el('input',{type:'checkbox',checked:itemFilters.selected,onchange:e=>{itemFilters.selected=e.target.checked;draw();}}))),count,list);draw();return root;}

function weaponSuggestions(c,d){const autoIds=new Set((d.weaponAttacks||[]).map(w=>w.id));const rows=[];for(const item of c.items){const r=data.find(x=>x.id===item.id);if(!r||autoIds.has(r.id)||!isItemEquipped(item,r))continue;const details=(r.details||[]).join(' ');const damage=details.match(/Damage:\s*(\d+d\d+)\s+([a-z]+)/i);if(!damage)continue;const ranged=/longbow|shortbow|crossbow|sling|blowgun|dart/i.test(r.name);const finesse=/dagger|rapier|shortsword|scimitar|whip|finesse/i.test(r.name+' '+details);const ability=ranged?'dex':finesse&&d.mods.dex>d.mods.str?'dex':'str';const prof=d.creation.proficiencies.map(p=>p.name.toLowerCase());const simple=/club|dagger|greatclub|handaxe|javelin|light hammer|mace|quarterstaff|sickle|spear|light crossbow|dart|shortbow|sling/i.test(r.name);const proficient=prof.some(p=>p===r.name.toLowerCase()||p.includes(simple?'simple weapon':'martial weapon'));const magic=Number(r.name.match(/\+(\d)\b/)?.[1]||0);const bonus=d.mods[ability]+(proficient?d.pb:0)+magic;const dmg=damage[1]+sign(d.mods[ability]+magic)+' '+damage[2].toLowerCase();rows.push(el('div',{class:'item-line'},el('span',{class:'grow'},r.name+' · '+sign(bonus)+' to hit · '+dmg),button(c.attacks.some(x=>x.name===r.name)?'Update attack':'Add attack',()=>update(x=>{const existing=x.attacks.find(v=>v.name===r.name);if(existing)Object.assign(existing,{bonus,damage:dmg});else x.attacks.push({name:r.name,bonus,damage:dmg});}))));}return el('div',{class:'notice'},el('h4',{},'Attacks from inventory'),el('p',{class:'muted'},'Add a weapon to Inventory first. Suggested attacks use available weapon damage and proficiency data; review special properties and magical effects.'),...(rows.length?rows:[el('p',{},'No weapons with recognised damage data found.'),button('Open inventory',()=>{tab='Inventory';renderVault();})]));}

function entryChoices(r){return el('section',{class:'catalogue-features'},el('h3',{},'Character builder choices'),...r.builder.choices.map(g=>el('details',{class:'feature-block'},el('summary',{},(g.level>1?'Level '+g.level+' · ':'')+g.label+' — choose '+g.choose),g.type==='spell-grant'?el('p',{},'Choose '+(g.spellFilter?.levels||[]).map(l=>l===0?'cantrip':'level '+l).join(' or ')+' spell'+(g.choose===1?'':'s')+(g.spellFilter?.classes?' · '+g.spellFilter.classes.join(', '):'')+(g.spellFilter?.schools?' · '+g.spellFilter.schools.join(', '):'')+(g.spellFilter?.ritual?' · Ritual only':'')):el('ul',{},...(g.options||[]).map(o=>el('li',{},o.name))))));}
function ruleParagraph(raw){const lines=String(raw).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(lines.length===1&&!/^[-•*]\s/.test(lines[0]))return el('p',{class:'rule-text'},lines[0]);const out=el('div',{class:'rule-text'});let list=null;for(const line of lines){if(/^[-•*]\s/.test(line)){if(!list){list=el('ul',{});out.append(list);}list.append(el('li',{},line.replace(/^[-•*]\s*/,'')));}else{list=null;out.append(el('p',{},line));}}return out;}
function featureLayout(r,details){
 const fs=r.builder.features.slice().sort((a,b)=>(a.level||0)-(b.level||0));
 const section=el('section',{class:'catalogue-features'},el('h3',{},'Feature progression'));
 if(r.category==='classes'){
  const levels=r.builder.levels||[], casting=levels.some(row=>row.spellcasting), slot=Array.from({length:9},(_,i)=>i+1).filter(n=>levels.some(row=>row.spellcasting?.['spell_slots_level_'+n]>0));
  const columns=[['Cantrips','cantrips_known'],['Known','spells_known'],['Prepared','prepared_spells']].filter(([,k])=>levels.some(row=>row.spellcasting?.[k]!=null));
  const table=el('table',{class:'progression-table'},el('thead',{},el('tr',{},el('th',{},'Level'),el('th',{},'Proficiency'),el('th',{},'Features'),...columns.map(([label])=>el('th',{},label)),...slot.map(n=>el('th',{},'Slot '+n)))),el('tbody',{},...Array.from({length:20},(_,i)=>{const sc=levels.find(l=>Number(l.level)===i+1)?.spellcasting||{};return el('tr',{},el('td',{},String(i+1)),el('td',{},'+'+(2+Math.floor(i/4))),el('td',{},fs.filter(f=>Number(f.level)===i+1).map(f=>f.name).join(', ')||'—'),...columns.map(([,k])=>el('td',{},sc[k]??'—')),...slot.map(n=>el('td',{},sc['spell_slots_level_'+n]||'—')))})));
  if(casting)section.append(el('p',{class:'muted'},'Spellcasting progression uses class level, not total character level.'));
  section.append(el('div',{class:'progression-scroll'},table));
 }
 for(const f of fs){const body=(f.details||[]).filter(t=>!details.includes(t));if(!body.length&&f.details?.length)continue;section.append(el('article',{class:'feature-block'},el('h4',{},(f.level?'Level '+f.level+' — ':'')+f.name),...body.map(t=>ruleParagraph(t))));}
 return section;
}
function recordCompleteness(r){const text=(r.details||[]).filter(t=>!isReferenceText(t));const fs=r.builder?.features||[];const missing=fs.filter(f=>!(f.details||[]).length||(f.details||[]).some(t=>/pending|consult source|require further|gain selected/i.test(t)));const status=r.rulesSource?'Open rules source':text.length||fs.length?'Partial mechanical reference':'Index only';return el('div',{class:'catalogue-status'},el('strong',{},status),el('p',{},(fs.length?fs.length+' feature entries. ':'')+(missing.length?missing.length+' feature entries require review. ':'')+(r.builder?.partial?'Builder automation is partial. ':'')+(!r.rulesSource?'Not a verified complete rules entry.':'')));}
function relatedSubclasses(r){const rows=data.filter(x=>x.category==='subclasses'&&subclassMatches(x,r));return el('section',{class:'catalogue-features'},el('h3',{},'Subclasses'),...(rows.length?rows.map(x=>button(x.name,()=>{category='subclasses';limit=40;$('query').value=x.name;$('edition-filter').value=x.edition;$('source').value='';renderCompendium();showEntry(x);} )):[el('p',{class:'muted'},'No linked subclass records found.') ]));}


function defensesPanel(d){
 const rows=[];
 if(d.darkvision)rows.push(['Darkvision',d.darkvision+' ft.']);
 if(d.saveBonus)rows.push(['All saving throws',sign(d.saveBonus)]);
 if(d.resistances?.length)rows.push(['Damage resistances',d.resistances.map(title).join(', ')]);
 if(d.immunities?.length)rows.push(['Damage immunities',d.immunities.map(title).join(', ')]);
 if(d.vulnerabilities?.length)rows.push(['Damage vulnerabilities',d.vulnerabilities.map(title).join(', ')]);
 if(d.conditionImmunities?.length)rows.push(['Condition immunities',d.conditionImmunities.map(title).join(', ')]);
 if(!rows.length)return null;
 return panel('Defenses & senses',el('dl',{class:'record-facts defense-facts'},...rows.flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v)])));
}
function equippedWeaponAttacksPanel(d){
 const list=d.weaponAttacks||[];
 if(!list.length)return null;
 return el('div',{class:'notice auto-weapons'},el('h4',{},'Equipped weapon attacks (automatic)'),...list.map(w=>el('div',{class:'item-line auto-weapon-row'},el('div',{class:'grow'},el('strong',{},w.name),' · ',el('b',{},sign(w.toHit)),' to hit · ',el('span',{},w.damage),w.versatile?el('small',{class:'muted'},' · 2H: '+w.versatile):null,(w.properties?.length||w.bonuses?.length)?el('div',{class:'weapon-props'},...(w.properties||[]).map(p=>el('span',{class:'edition-chip'},title(p))),...(w.bonuses||[]).map(b=>el('span',{class:'combat-bonus-chip'},b))):null),el('small',{class:'muted'},w.ability.toUpperCase()+(w.proficient?' + PB':'')+(w.magicBonus?' '+sign(w.magicBonus):'')))));
}
function entryEffectsSummary(ef){
 const rows=[];
 if(ef.abilityBonuses)rows.push(['Ability bonuses',Object.entries(ef.abilityBonuses).map(([a,n])=>a.toUpperCase()+' '+sign(n)).join(', ')]);
 if(ef.asiChoices){const p=typeof ef.asiChoices==='string'?ef.asiChoices:ef.asiChoices.preset;const ab=Array.isArray(ef.asiChoices?.abilities)&&ef.asiChoices.abilities.length?' ('+ef.asiChoices.abilities.map(a=>a.toUpperCase()).join('/')+')':'';rows.push(['ASI choice',(ASI_CHOICE_PRESETS.find(([v])=>v===p)?.[1]||p)+ab]);}
 if(ef.cappedAbilityBonuses)rows.push(['Capped ability bonuses',Object.entries(ef.cappedAbilityBonuses).map(([a,cfg])=>a.toUpperCase()+' '+sign(cfg.bonus)+' (max '+(cfg.max??20)+')').join(', ')]);
 if(ef.abilityFloors)rows.push(['Ability floors',Object.entries(ef.abilityFloors).map(([a,n])=>a.toUpperCase()+' '+n).join(', ')]);
 if(ef.skillProficiencies?.length)rows.push(['Skill proficiencies',ef.skillProficiencies.map(title).join(', ')]);
 if(ef.skillExpertise?.length)rows.push(['Skill expertise',ef.skillExpertise.map(title).join(', ')]);
 if(ef.skillChoices?.count)rows.push(['Skill choices','Choose '+ef.skillChoices.count+(ef.skillChoices.from?.length?' from '+ef.skillChoices.from.map(title).join(', '):' (any)')]);
 if(ef.saveProficiencies?.length)rows.push(['Save proficiencies',ef.saveProficiencies.map(a=>a.toUpperCase()).join(', ')]);
 if(ef.saveBonus)rows.push(['Save bonus',sign(ef.saveBonus)+' to all saves']);
 if(ef.weapon?.damage)rows.push(['Weapon automation',ef.weapon.damage+(ef.weapon.damageType?' '+ef.weapon.damageType:'')+(ef.weapon.magicBonus?' ('+sign(ef.weapon.magicBonus)+')':'')+(ef.weapon.properties?.length?' · '+ef.weapon.properties.join(', '):'')]);
 if(ef.armor?.category)rows.push(['Armor automation',title(ef.armor.category)+' · Base AC '+(ef.armor.baseAC??2)+(ef.armor.acBonus?' '+sign(ef.armor.acBonus):'')]);
 if(ef.acBonus){const conds=[ef.requiresUnarmored?'unarmored only':'',ef.requiresNoShield?'no shield':''].filter(Boolean);rows.push(['AC bonus',sign(ef.acBonus)+(conds.length?' ('+conds.join(', ')+')':'')]);}
 if(ef.speedBonus)rows.push(['Speed bonus',sign(ef.speedBonus)+' ft.']);
 if(ef.hpPerLevel)rows.push(['HP per level',sign(ef.hpPerLevel)+'/level']);
 if(ef.initiativeBonus)rows.push(['Initiative bonus',sign(ef.initiativeBonus)]);
 if(ef.darkvision)rows.push(['Darkvision',ef.darkvision+' ft.']);
 if(ef.resistances?.length)rows.push(['Resistances',ef.resistances.map(title).join(', ')]);
 if(ef.immunities?.length)rows.push(['Immunities',ef.immunities.map(title).join(', ')]);
 if(ef.vulnerabilities?.length)rows.push(['Vulnerabilities',ef.vulnerabilities.map(title).join(', ')]);
 if(ef.conditionImmunities?.length)rows.push(['Condition immunities',ef.conditionImmunities.map(title).join(', ')]);
 if(ef.resistanceChoice?.count)rows.push(['Resistance choice','Choose '+ef.resistanceChoice.count+(ef.resistanceChoice.from?.length?' from '+ef.resistanceChoice.from.map(title).join(', '):' (any)')]);
 if(ef.attunementSlotsBonus)rows.push(['Attunement slots',sign(ef.attunementSlotsBonus)]);
 if(ef.minLevel&&ef.minLevel>1)rows.push(['Unlocks at level','Level '+ef.minLevel]);
 if(!rows.length)return null;
 return el('section',{class:'catalogue-features'},el('h3',{},'Mechanical automation'),el('dl',{class:'record-facts'},...rows.flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v)])));
}


function pipRow(labelText,max,used,onSet,meta=''){
 const pips=[];
 const rem=Math.max(0,max-used);
 if(max<=12){
  for(let k=1;k<=max;k++){
   const spent=k<=used;
   pips.push(el('button',{type:'button',class:'pip'+(spent?' is-spent':''),'aria-pressed':String(spent),'aria-label':labelText+' '+k+' of '+max+(spent?' (spent)':' (available)'),title:spent?'Spent — click to recover':'Available — click to spend',onclick:()=>onSet(spent?k-1:k)}));
  }
 }
 return el('div',{class:'tracker-row'},
  el('div',{class:'tracker-info'},el('strong',{},labelText),meta?el('small',{class:'muted'},' · '+meta):null),
  el('div',{class:'tracker-controls'},
   ...(pips.length?[el('div',{class:'pip-group'},...pips)]:[]),
   el('span',{class:'tracker-count'},rem+'/'+max),
   max>12?button('−',()=>onSet(Math.min(max,used+1)),rem<=0?{disabled:true,'aria-label':'Spend '+labelText}:{'aria-label':'Spend '+labelText}):null,
   max>12?button('+',()=>onSet(Math.max(0,used-1)),used<=0?{disabled:true,'aria-label':'Recover '+labelText}:{'aria-label':'Recover '+labelText}):null
  )
 );
}

function spellSlotTracker(c,d){
 const rows=[];
 const used=sanitizeUsedSlots(c.usedSlots);
 d.slots.forEach((max,i)=>{
  if(max<=0)return;
  const lv=String(i+1);
  const u=Math.min(max,used[lv]||0);
  rows.push(pipRow('Level '+(i+1)+' slots',max,u,next=>update(ch=>{ch.usedSlots=sanitizeUsedSlots(ch.usedSlots);ch.usedSlots[lv]=Math.max(0,Math.min(max,next));}),'Long Rest'));
 });
 if(d.pactPools?.length){
  const totalPact=d.pactPools.reduce((s,p)=>s+p.count,0);
  const lvNote=d.pactPools.length===1?'Lv '+d.pactPools[0].slotLevel:'Pact';
  const u=Math.min(totalPact,used.pact||0);
  rows.push(pipRow('Pact Magic ('+lvNote+')',totalPact,u,next=>update(ch=>{ch.usedSlots=sanitizeUsedSlots(ch.usedSlots);ch.usedSlots.pact=Math.max(0,Math.min(totalPact,next));}),'Short / Long Rest'));
 }
 if(!rows.length)return null;
 return el('div',{class:'tracker-block'},el('h4',{},'Spell slot tracker'),...rows);
}

function spellcastingBanner(d){
 if(!d.casting)return null;
 return el('div',{class:'spell-summary'},
  el('div',{class:'metric'},el('small',{},'Spellcasting Ability'),el('b',{},d.casting.toUpperCase())),
  el('div',{class:'metric'},el('small',{},'Spell Attack Bonus'),el('b',{},sign(d.spellAttack))),
  el('div',{class:'metric'},el('small',{},'Spell Save DC'),el('b',{},d.spellDC))
 );
}

function actionsSpellcastingPanel(d){
 if(!d.casting&&!(d.scaledCantrips||[]).length)return null;
 const cantrips=d.scaledCantrips||[];
 return panel('Spellcasting',
  spellcastingBanner(d),
  cantrips.length?el('div',{class:'notice auto-weapons'},
   el('h4',{},'Scaled cantrips (Level '+d.level+' · Tier '+d.cantripTier+')'),
   ...cantrips.map(sc=>el('div',{class:'item-line'},el('strong',{class:'grow'},sc.name),el('span',{class:'cantrip-badge'},sc.scaled)))
  ):el('p',{class:'muted'},'Add damaging cantrips on the Spells tab to see automatic level scaling here.')
 );
}

function restAndResourcesPanel(c,d){
 const restRow=el('div',{class:'row rest-actions'},
  button('Short Rest',()=>{
   let summary='';
   update(ch=>{const res=applyShortRest(ch,derived(ch,data));summary=res.summary;});
   lastRestMsg=summary;status(summary);renderVault();
  },{class:'rest-btn'}),
  button('Long Rest',()=>{
   let summary='';
   update(ch=>{const res=applyLongRest(ch,derived(ch,data));summary=res.summary;});
   lastRestMsg=summary;status(summary);renderVault();
  },{class:'rest-btn rest-long'})
 );
 const hdRows=(d.hitDice||[]).map(h=>pipRow(
  h.die.toUpperCase()+' Hit Dice',h.total,h.used,
  next=>update(ch=>{ch.usedHitDice=sanitizeUsedHitDice(ch.usedHitDice);ch.usedHitDice[h.die]=Math.max(0,Math.min(h.total,next));}),
  'Recover ½ on Long Rest'
 ));
 const resRows=(d.classResources||[]).map(r=>{
  const restLabel=r.rest==='short'?'Short / Long Rest':(r.shortRestRecover?'Long Rest (+'+r.shortRestRecover+' Short)':'Long Rest');
  if(r.unlimited){
   return el('div',{class:'tracker-row'},el('div',{class:'tracker-info'},el('strong',{},r.name),el('small',{class:'muted'},' · '+r.source)),el('span',{class:'flag'},'Unlimited'));
  }
  if(r.pool){
   const setUsed=next=>update(ch=>{ch.usedResources=sanitizeUsedResources(ch.usedResources);const clamped=Math.max(0,Math.min(r.max,next));if(clamped>0)ch.usedResources[r.id]=clamped;else delete ch.usedResources[r.id];});
   return el('div',{class:'tracker-row'},
    el('div',{class:'tracker-info'},el('strong',{},r.name),el('small',{class:'muted'},' · '+restLabel)),
    el('div',{class:'tracker-controls'},
     el('span',{class:'tracker-count'},r.remaining+'/'+r.max+(r.unit?' '+r.unit:'')),
     button('-5',()=>setUsed(r.used+5),r.remaining<=0?{disabled:true}:{}),
     button('-1',()=>setUsed(r.used+1),r.remaining<=0?{disabled:true}:{}),
     button('+1',()=>setUsed(r.used-1),r.used<=0?{disabled:true}:{}),
     button('+5',()=>setUsed(r.used-5),r.used<=0?{disabled:true}:{})
    )
   );
  }
  return pipRow(r.name,r.max,r.used,next=>update(ch=>{ch.usedResources=sanitizeUsedResources(ch.usedResources);const clamped=Math.max(0,Math.min(r.max,next));if(clamped>0)ch.usedResources[r.id]=clamped;else delete ch.usedResources[r.id];}),restLabel);
 });
 const slotBlock=spellSlotTracker(c,d);
 return panel('Rest & resources',
  restRow,
  lastRestMsg?el('p',{class:'notice rest-feedback'},lastRestMsg):null,
  hdRows.length?el('div',{class:'tracker-block'},el('h4',{},'Hit Dice'),...hdRows):null,
  resRows.length?el('div',{class:'tracker-block'},el('h4',{},'Class resources'),...resRows):null,
  slotBlock
 );
}

function combatTogglesPanel(c,d){
 const styleLabels={defense:'Defense (+1 AC in armor)',archery:'Archery (+2 ranged hit)',dueling:'Dueling (+2 1H melee dmg)',thrown:'Thrown Weapon Fighting (+2 thrown dmg)'};
 const chips=COMBAT_TOGGLES.map(t=>{
  const active=!!d.activeToggles?.[t.id];
  return el('button',{
   type:'button',
   class:'combat-toggle'+(active?' is-active':''),
   'aria-pressed':String(active),
   'data-toggle':t.id,
   onclick:()=>update(ch=>{
    ch.activeToggles=sanitizeActiveToggles(ch.activeToggles);
    if(ch.activeToggles[t.id])delete ch.activeToggles[t.id];
    else ch.activeToggles[t.id]=true;
   })
  },
   el('span',{class:'combat-toggle-head'},el('strong',{},t.label),active?el('span',{class:'active-badge'},'Active'):null),
   el('small',{class:'muted'},t.shortNote)
  );
 });
 return panel('Active combat states',
  el('div',{class:'combat-toggles'},...chips),
  d.combatNotes?.length?el('div',{class:'combat-notes'},...d.combatNotes.map(n=>el('p',{class:'notice'},n))):null,
  d.fightingStyles?.length?el('div',{class:'fighting-styles-bar'},el('small',{class:'muted'},'Active Fighting Styles: '),...d.fightingStyles.map(s=>el('span',{class:'combat-bonus-chip'},styleLabels[s]||title(s)))):null
 );
}
