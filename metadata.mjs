export function structuredDetails(r){const rows=[];const add=(label,v)=>{if(v!==undefined&&v!==null&&v!==''&&(!Array.isArray(v)||v.length))rows.push([label,Array.isArray(v)?v.map(x=>typeof x==='object'?x.name||JSON.stringify(x):x).join(', '):typeof v==='boolean'?(v?'Yes':'No'):typeof v==='object'?JSON.stringify(v):String(v)]);};for(const [label,key] of [['Hit die','hitDie'],['Saving throws','saves'],['Spellcasting ability','casting'],['Speed','speed'],['Size','size'],['Level','level'],['School','school'],['Casting time','castingTime'],['Range','range'],['Components','components'],['Duration','duration'],['Concentration','concentration'],['Ritual','ritual'],['Rarity','rarity'],['Attunement','attunement'],['Damage','damage'],['Properties','properties'],['Weight','weight'],['Cost','cost']])add(label,key==='hitDie'&&r[key]!=null?'d'+r[key]:key==='saves'&&Array.isArray(r[key])?r[key].map(x=>String(x).toUpperCase()):r[key]);add('Proficiencies',r.builder?.proficiencies);return rows;}


// Decode the structured fields that are already present in the imported rules
// records. Keep the original body intact and never copy across editions.
const spellAliases={
 "Drawmij's Instant Summons":"Instant Summons","Evard's Black Tentacles":"Black Tentacles",
 "Leomund's Secret Chest":"Secret Chest","Leomund's Tiny Hut":"Tiny Hut","Melf's Acid Arrow":"Acid Arrow",
 "Mordenkainen's Faithful Hound":"Faithful Hound","Mordenkainen's Magnificent Mansion":"Magnificent Mansion",
 "Mordenkainen's Private Sanctum":"Private Sanctum","Mordenkainen's Sword":"Arcane Sword",
 "Nystul's Magic Aura":"Arcanist's Magic Aura","Otiluke's Freezing Sphere":"Freezing Sphere",
 "Otiluke's Resilient Sphere":"Resilient Sphere","Rary's Telepathic Bond":"Telepathic Bond",
 "Tasha's Hideous Laughter":"Hideous Laughter","Tenser's Floating Disk":"Floating Disk",
 "Bigby's Hand":"Arcane Hand","Otto's Irresistible Dance":"Irresistible Dance"
};
const normalized=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const aliasLookup=new Map(Object.entries(spellAliases).map(([k,v])=>[normalized(k),v]));
// Ritual casting information omitted by the revised SRD import. Curated from
// the spell types in the official rules; unknown/non-SRD spells remain unset.
const revisedRituals=new Set(('Alarm|Animal Messenger|Augury|Beast Sense|Ceremony|Commune|Commune with Nature|Comprehend Languages|Contact Other Plane|Detect Magic|Detect Poison and Disease|Divination|Drawmij\'s Instant Summons|Find Familiar|Gentle Repose|Identify|Illusory Script|Instant Summons|Leomund\'s Tiny Hut|Magic Mouth|Phantom Steed|Purify Food and Drink|Rary\'s Telepathic Bond|Silence|Speak with Animals|Telepathic Bond|Tenser\'s Floating Disk|Tiny Hut|Floating Disk|Unseen Servant|Water Breathing|Water Walk|Feign Death').split('|').map(normalized));
export function enrichSpellMetadata(r){
 if(r.category!=='spells')return r;
 const patch={};
 for(const line of r.details||[]){
  if(typeof line!=='string')continue;
  const legacy=line.match(/^([^;\n]+);\s*([^;\n]+);\s*([^;\n]+)$/);
  if(legacy&&/^(?:\d+\s*(?:action|bonus action|reaction|minute|hour|round|day)|special)/i.test(legacy[1])){
   patch.castingTime=legacy[1];patch.range=legacy[2];patch.duration=legacy[3];
  }
  for(const [k,re] of [['castingTime',/^Casting time:\s*(.+)/i],['range',/^Range:\s*(.+?)(?=\s+Components?:|$)/i],['components',/(?:^|\s)Components?:\s*(.+)/i],['duration',/^Duration:\s*(.+)/i],['school',/^School:\s*(.+)/i]]){
   const m=line.match(re);if(m)patch[k]=m[1].trim();
  }
  for(const [k,re] of [['concentration',/^Concentration:\s*(Yes|No)/i],['ritual',/(?:^|;\s*)Ritual:\s*(Yes|No)/i]]){const m=line.match(re);if(m)patch[k]=m[1].toLowerCase()==='yes';}
 }
 if(/ritual/i.test(patch.castingTime||r.castingTime||''))patch.ritual=true;
 if(/concentration/i.test(patch.duration||r.duration||''))patch.concentration=true;
 if(r.edition==='2024'&&revisedRituals.has(normalized(r.name)))patch.ritual=true;
 return {...r,...patch};
}
export function enrichCatalogueMetadata(records){
 const parsed=records.map(enrichSpellMetadata),index=new Map();
 for(const r of parsed)if(r.category==='spells'&&r.classes?.length&&r.details?.length&&(r.rulesSource||r.rights==='CC-BY-4.0'))index.set(r.edition+':'+normalized(r.name),r);
 return parsed.map(r=>{
  if(r.category!=='spells'||r.classes?.length||r.local)return r;
  const name=r.name.replace(/\s*\((?:Cantrip|\d+(?:st|nd|rd|th))\)\s*•\s*Legacy$/i,'').trim();
  const target=index.get(r.edition+':'+normalized(aliasLookup.get(normalized(name))||name));
  if(!target||r.level!==target.level||target.id===r.id)return r;
  const fields=['school','classes','castingTime','range','components','duration','concentration','ritual','details','rulesSource'];
  const patch=Object.fromEntries(fields.filter(k=>target[k]!==undefined).map(k=>[k,target[k]]));
  return {...r,...patch,canonicalName:target.name,rulesSource:target.rulesSource||'SRD 5.1',rulesReference:target.id};
 });
}
