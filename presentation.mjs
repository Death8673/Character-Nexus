import {isReferenceText} from './coverage.mjs';
// Presentation-only transformations: the catalogue, rights and policy metadata stay intact.
export const categoryArt={classes:'smithing',subclasses:'catalogue',feats:'stamina',backgrounds:'guides',races:'welcome',spells:'alchemy',items:'make'};
export const categoryNames={classes:'Classes',subclasses:'Subclasses',feats:'Feats',backgrounds:'Backgrounds',races:'Races',spells:'Spells',items:'Items'};
export function displaySource(source=''){
 return source.replace(/^Alluria Crafting Handbook$/i,'Crafting Handbook').replace(/^Alluria craftperk.*$/i,'Crafting Perks').replace(/^SRD 5\.1 \/ 5e-bits 2014$/i,'SRD 5.1');
}
export function displayDetails(record){
 return (record.details||[]).filter(s=>!isReferenceText(s)&&!/^(Historical reference\. Check !allowed|Captured spell reference\. Staff approval|Reference only: .*Not confirmed in the saved Alluria allowlist|Rules text not included\. Consult the listed source\.|Listed in the saved Alluria allowlist|Crafting perk registry entry\. Check current !craftperk)/i.test(s));
}
export function displayEdition(edition){return edition==='unknown'?'Edition unconfirmed':edition;}
export function entryAvailability(r){return r.disabled?'Disabled':r.approval==='denied'?'Unavailable':(r.referenceOnly||r.approval==='reference-only')&&r.approval!=='allowed'?'Reference only':'';}

