// Fotos das rodadas, guardadas no próprio aparelho (IndexedDB). Uma "partida" = uma pasta.
import { pruneList, MAX_MATCHES } from './score.js';

let dbp = null;
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const done = t => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = t.onabort = () => rej(t.error || new Error('Falha ao gravar')); });
export function db() {
  return dbp ||= new Promise((res, rej) => {
    if (!('indexedDB' in globalThis)) return rej(new Error('Este navegador não guarda fotos.'));
    const r = indexedDB.open('esquiva-zona-fotos', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('matches', { keyPath: 'id' });
      r.result.createObjectStore('photos', { keyPath: 'id', autoIncrement: true }).createIndex('matchId', 'matchId');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbp = null; rej(r.error); };
  });
}

// match = {id (início em ms), title, mode, rounds}; photo = {round, pts, special, at}; blob = JPEG
export async function addPhoto(match, photo, blob) {
  const d = await db(), t = d.transaction(['matches', 'photos'], 'readwrite');
  const ms = t.objectStore('matches');
  if (!(await req(ms.getKey(match.id)))) ms.put({ ...match });
  t.objectStore('photos').add({ ...photo, matchId: match.id, blob });
  await done(t);
  await prune();
}
async function prune() {
  const d = await db(), ids = await req(d.transaction('matches').objectStore('matches').getAllKeys());
  for (const id of pruneList(ids, MAX_MATCHES)) await deleteMatch(id);
}
export async function listMatches() {
  const d = await db(), t = d.transaction(['matches', 'photos']);
  const ms = await req(t.objectStore('matches').getAll()), out = [];
  for (const m of ms) {
    const keys = await req(t.objectStore('photos').index('matchId').getAllKeys(m.id));
    out.push({ ...m, count: keys.length, photoIds: keys });
  }
  return out.filter(m => m.count > 0).sort((a, b) => b.id - a.id);
}
export async function listPhotos(matchId) {
  const d = await db(), ps = await req(d.transaction('photos').objectStore('photos').index('matchId').getAll(matchId));
  return ps.sort((a, b) => a.round - b.round);
}
export async function getPhoto(id) { const d = await db(); return req(d.transaction('photos').objectStore('photos').get(id)); }
export async function deleteMatch(id) {
  const d = await db(), t = d.transaction(['matches', 'photos'], 'readwrite');
  const keys = await req(t.objectStore('photos').index('matchId').getAllKeys(id));
  for (const k of keys) t.objectStore('photos').delete(k);
  t.objectStore('matches').delete(id);
  await done(t);
}
export async function deletePhoto(id) {
  const d = await db(), p = await getPhoto(id); if (!p) return;
  const t = d.transaction(['matches', 'photos'], 'readwrite');
  t.objectStore('photos').delete(id);
  const left = (await req(t.objectStore('photos').index('matchId').getAllKeys(p.matchId))).filter(k => k !== id);
  if (!left.length) t.objectStore('matches').delete(p.matchId);   // pasta vazia some
  await done(t);
}
export async function deleteAll() {
  const d = await db(), t = d.transaction(['matches', 'photos'], 'readwrite');
  t.objectStore('photos').clear(); t.objectStore('matches').clear(); await done(t);
}
