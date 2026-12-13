import { UMX_HQ, verifyUmxBytes } from './umx-profile.js';
const DB = 'audio-plus-umx';
function openDb() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('models');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
export async function saveUmxModel(bytes) {
  await verifyUmxBytes(bytes);
  const db=await openDb();
  try {
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('models','readwrite');
      tx.objectStore('models').put(bytes,'vocals');
      tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error);
    });
  } finally { db.close(); }
}
export async function hasUmxModel() {
  const db=await openDb();
  try {
    return await new Promise((resolve,reject)=>{
      const req=db.transaction('models','readonly').objectStore('models').count('vocals');
      req.onsuccess=()=>resolve(req.result>0);req.onerror=()=>reject(req.error);
    });
  }finally{db.close();}
}
export async function readUmxModel() {
  const db=await openDb();
  try {
    return await new Promise((resolve,reject)=>{
      const req=db.transaction('models','readonly').objectStore('models').get('vocals');
      req.onsuccess=()=>resolve(req.result??null); req.onerror=()=>reject(req.error);
    });
  } finally { db.close(); }
}
export async function loadUmxModel() {
  const local=await readUmxModel();
  if(local) return local;
  // Optional manually installed model in the unpacked extension folder.
  let response;
  try{response=await fetch(chrome.runtime.getURL('model.onnx'),{cache:'no-store'});}
  catch{throw new Error('Select model.onnx in the Karaoke panel first.');}
  if(!response.ok) throw new Error('Select model.onnx in the Karaoke panel first.');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==UMX_HQ.bytes) throw new Error('Select the correct UMX-HQ model.onnx.');
  return bytes;
}
