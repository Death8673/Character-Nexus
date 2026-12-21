const DB='alluria-nexus',VERSION=1;
export function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,VERSION);r.onupgradeneeded=()=>{for(const name of ['characters','packs','settings'])if(!r.result.objectStoreNames.contains(name))r.result.createObjectStore(name,{keyPath:'id'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function run(store,mode,fn){const db=await openDB();return new Promise((resolve,reject)=>{let t=db.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>{db.close();resolve(r.result);};t.onerror=t.onabort=()=>{db.close();reject(t.error||r.error);};});}
export const list=store=>run(store,'readonly',s=>s.getAll());
export const save=(store,value)=>run(store,'readwrite',s=>s.put(value));
export const remove=(store,id)=>run(store,'readwrite',s=>s.delete(id));
