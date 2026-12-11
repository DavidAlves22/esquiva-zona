// Tela "Fotos": pastas por partida, miniaturas, foto grande, compartilhar e apagar.
import * as store from './store.js';
import { fileName } from './score.js';

const root = document.getElementById('gal');
// Endereços das imagens: os da tela atual (cur) são liberados só quando a próxima tela entra; os da tela em construção ficam em next.
let cur = [], next = [];
const revokeAll = list => list.forEach(u => URL.revokeObjectURL(u));
const objUrl = b => { const u = URL.createObjectURL(b); next.push(u); return u; };
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const btn = (label, onclick, cls = 'ghost') => h('button', { class: cls, type: 'button', onclick }, label);
const modeName = m => m === 'solo' ? 'todos juntos' : '2 times';
const when = d => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export async function openGallery() { root.hidden = false; await showList(); }
function close() { revokeAll(cur); revokeAll(next); cur = []; next = []; root.hidden = true; }
function setView(...nodes) { root.replaceChildren(h('div', { class: 'gal-in' }, ...nodes)); revokeAll(cur); cur = next; next = []; root.scrollTop = 0; }
const fail = e => { console.warn(e); setView(h('p', { class: 'msg' }, e?.message || 'Não foi possível abrir as fotos.'), btn('Voltar', close)); };

async function share(m, photos) {
  const files = photos.map(p => new File([p.blob], fileName(m.id, p.round), { type: 'image/jpeg' }));
  try {
    if (navigator.canShare?.({ files })) { await navigator.share({ files, title: m.title }); return 'ok'; }
  } catch (e) { if (e?.name === 'AbortError') return 'cancel'; console.warn(e); }
  for (const f of files) {   // sem compartilhamento: baixa os arquivos
    const a = h('a', { href: URL.createObjectURL(f), download: f.name }); document.body.append(a); a.click(); a.remove();
  }
  return 'download';
}
const shareMsg = r => r === 'download' ? 'Este navegador não abre o compartilhamento: as fotos foram baixadas.' : '';

async function showList() {
  try {
    const ms = await store.listMatches();
    const note = h('p', { class: 'msg', role: 'status' });
    const top = h('div', { class: 'gal-top' }, btn('← Voltar', close), h('h2', {}, 'Fotos'), ms.length ? btn('Apagar todas', async () => {
      if (!confirm(`Apagar TODAS as fotos (${ms.length} partida${ms.length > 1 ? 's' : ''})? Não dá para desfazer.`)) return;
      try { await store.deleteAll(); await showList(); } catch (e) { fail(e); }
    }, 'ghost danger') : null);
    if (!ms.length) return setView(top, h('p', {}, 'Nenhuma foto ainda. Ligue "Salvar fotos das rodadas" no menu e jogue uma partida.'));
    const cards = [];
    for (const m of ms) {
      const thumbs = h('div', { class: 'thumbs' });
      for (const id of m.photoIds.slice(0, 4)) { const p = await store.getPhoto(id); if (p) thumbs.append(h('img', { src: objUrl(p.blob), alt: '', loading: 'lazy' })); }
      cards.push(h('div', { class: 'gal-card' },
        h('div', { class: 'gal-head' }, h('b', {}, m.title), h('span', {}, `${m.count} foto${m.count > 1 ? 's' : ''} · ${modeName(m.mode)}`)),
        thumbs,
        h('div', { class: 'gal-act' },
          btn('Abrir', () => showFolder(m), 'go sm'),
          btn('Compartilhar', async () => { try { note.textContent = shareMsg(await share(m, await store.listPhotos(m.id))); } catch (e) { fail(e); } }),
          btn('Apagar pasta', async () => {
            if (!confirm(`Apagar a pasta "${m.title}" e suas ${m.count} foto${m.count > 1 ? 's' : ''}? Não dá para desfazer.`)) return;
            try { await store.deleteMatch(m.id); await showList(); } catch (e) { fail(e); }
          }, 'ghost danger'))));
    }
    setView(top, note, ...cards);
  } catch (e) { fail(e); }
}

async function showFolder(m) {
  try {
    const photos = await store.listPhotos(m.id);
    if (!photos.length) return showList();
    const note = h('p', { class: 'msg', role: 'status' });
    const grid = h('div', { class: 'gal-grid' }, photos.map((p, i) => h('button', { class: 'gal-ph', type: 'button', 'aria-label': `Foto da rodada ${p.round}`, onclick: () => showViewer(m, photos, i) },
      h('img', { src: objUrl(p.blob), alt: `Rodada ${p.round}`, loading: 'lazy' }), h('span', {}, `Rodada ${p.round}`))));
    setView(
      h('div', { class: 'gal-top' }, btn('← Pastas', showList), h('h2', {}, m.title)),
      h('div', { class: 'gal-act' },
        btn('Compartilhar pasta', async () => { try { note.textContent = shareMsg(await share(m, photos)); } catch (e) { fail(e); } }, 'go sm'),
        btn('Apagar pasta', async () => {
          if (!confirm(`Apagar a pasta "${m.title}" e suas ${photos.length} fotos? Não dá para desfazer.`)) return;
          try { await store.deleteMatch(m.id); await showList(); } catch (e) { fail(e); }
        }, 'ghost danger')),
      note, grid);
  } catch (e) { fail(e); }
}

function showViewer(m, photos, i) {
  const p = photos[i], note = h('p', { class: 'msg', role: 'status' });
  setView(
    h('div', { class: 'gal-top' }, btn('← Fotos', () => showFolder(m)), h('h2', {}, `${m.title} · rodada ${p.round}`)),
    h('img', { class: 'gal-big', src: objUrl(p.blob), alt: `Foto da rodada ${p.round}` }),
    h('p', { class: 'hint' }, `Tirada em ${when(p.at)}`),
    h('div', { class: 'gal-act' },
      btn('Compartilhar', async () => { try { note.textContent = shareMsg(await share(m, [p])); } catch (e) { fail(e); } }, 'go sm'),
      btn('Apagar foto', async () => {
        if (!confirm(`Apagar esta foto (rodada ${p.round})? Não dá para desfazer.`)) return;
        try { await store.deletePhoto(p.id); const left = photos.filter(x => x.id !== p.id); if (left.length) showFolder(m); else showList(); } catch (e) { fail(e); }
      }, 'ghost danger'),
      i > 0 ? btn('‹ Anterior', () => showViewer(m, photos, i - 1)) : null,
      i < photos.length - 1 ? btn('Próxima ›', () => showViewer(m, photos, i + 1)) : null),
    note);
}
