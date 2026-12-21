import {newCharacter,AB,derived} from './rules.mjs';
export function importExternal(raw,data,edition='2014'){
 const x=raw.data||raw.character||raw;const ddb=Array.isArray(x.classes)&&Array.isArray(x.stats);const dice=Array.isArray(x.properties)||Array.isArray(raw.properties);
 if(!ddb&&!dice)throw Error('Unsupported external JSON. Supply a D&D Beyond character-service response or Dicecloud property export.');
 const c=newCharacter(undefined,edition), warnings=[];c.guided=false;
 const match=(cat,name)=>data.find(e=>e.category===cat&&e.edition===edition&&e.name.toLowerCase()===String(name||'').toLowerCase());
 const id=(cat,name)=>{if(!name)return '';let e=match(cat,name);if(!e)warnings.push(cat+': '+name);return e?.id||'external:'+cat+':'+String(name).toLowerCase().replace(/[^a-z0-9]+/g,'-');};
 const nameOf=v=>v?.definition?.name||v?.name||'';
 c.name=x.name||'Imported adventurer';c.portraitUrl=x.decorations?.avatarUrl||x.avatarUrl||x.picture||'';
 if(ddb){
 c.classes=x.classes.map(v=>({id:id('classes',nameOf(v)),level:Number(v.level),subclass:id('subclasses',v.subclassDefinition?.name)}));
 c.race=id('races',x.race?.fullName||x.race?.baseName);c.background=id('backgrounds',x.background?.definition?.name||x.background?.customBackground?.name);
 AB.forEach((k,i)=>{let n=i+1;let base=x.stats.find(v=>v.id===n)?.value??10;let bonus=x.bonusStats?.find(v=>v.id===n)?.value||0;let override=x.overrideStats?.find(v=>v.id===n)?.value;c.stats[k]=Math.max(1,Math.min(30,override??(base+bonus)));});
 c.items=(x.inventory||[]).filter(v=>nameOf(v)).map(v=>({id:id('items',nameOf(v)),name:nameOf(v),qty:Math.max(1,Number(v.quantity)||1)}));
 const spells=[...Object.values(x.spells||{}).flat(),...(x.classSpells||[]).flatMap(v=>v.spells||[])];c.spells=[...new Map(spells.filter(v=>nameOf(v)).map(v=>{let name=nameOf(v);return [name,{id:id('spells',name),name,level:Number(v.definition?.level||0),prepared:!!v.prepared}]})).values()];
 c.feats=(x.feats||[]).filter(v=>nameOf(v)).map(v=>id('feats',nameOf(v)));c.gold=Number(x.currencies?.gp||0);c.notes=Object.values(x.notes||{}).filter(v=>typeof v==='string').join('\n');warnings.push('Review effective ability scores, proficiencies, HP and equipment modifiers; D&D Beyond calculated modifiers are not fully mapped.');
 }else{
 const p=(x.properties||raw.properties).filter(v=>!v.removed&&!v.inactive);const by=t=>p.filter(v=>v.type===t);const cls=by('class');if(!cls.length)throw Error('Dicecloud export has no class properties.');
 c.classes=cls.map(v=>({id:id('classes',v.name),level:Number(v.level?.value??v.level??1),subclass:''}));AB.forEach(k=>{let v=by('attribute').find(v=>v.variableName===k||v.variableName===({str:'strength',dex:'dexterity',con:'constitution',int:'intelligence',wis:'wisdom',cha:'charisma'}[k]));let n=Number(v?.value?.value??v?.value);if(Number.isInteger(n)&&n>=1&&n<=30)c.stats[k]=n;});
 c.items=by('item').filter(v=>v.name).map(v=>({id:id('items',v.name),name:v.name,qty:Math.max(1,Number(v.quantity?.value??v.quantity)||1)}));c.spells=by('spell').filter(v=>v.name).map(v=>({id:id('spells',v.name),name:v.name,level:Math.max(0,Math.min(9,Number(v.level?.value??v.level)||0)),prepared:!!v.prepared}));c.features=by('feature').map(v=>v.name).filter(Boolean);warnings.push('Dicecloud property export: review species, background, subclasses, calculated stats and resources.');
 }
 c.importReview=warnings;c.notes+=(c.notes?'\n\n':'')+'Import review:\n'+warnings.join('\n');return c;
}
