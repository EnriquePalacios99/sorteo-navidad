const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// quita tildes para que la busqueda funcione sin acentos (rango de marcas combinantes U+0300-U+036F)
const MARKS = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g');
const norm = (s) => s.normalize('NFD').replace(MARKS, '').toLowerCase();

let data, byId = {};
const flipped = new Set();

function confetti() {
  const em = ['🎉', '🎁', '⭐', '🎄', '✨', '🎊'];
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('span');
    s.className = 'confetti'; s.textContent = em[i % em.length];
    s.style.left = Math.random() * 100 + 'vw';
    s.style.animationDuration = 2 + Math.random() * 2.5 + 's';
    s.style.animationDelay = Math.random() * 0.5 + 's';
    document.body.appendChild(s); setTimeout(() => s.remove(), 5500);
  }
}

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}

/* ==== acceso: ver el amigo secreto ==== */
// Regla: cada cartilla se puede abrir una sola vez por dispositivo (se pide confirmar "¿Eres tú?").
// Es un control de buena fe en el navegador, no una seguridad real.
const seenKey = (id) => `sorteo_seen_${data.year}_${id}`;
function seenGet(id) { try { return !!localStorage.getItem(seenKey(id)); } catch { return false; } }
function seenSet(id) { try { localStorage.setItem(seenKey(id), '1'); } catch {} }
const sessionViewed = new Set(); // permite voltear/desvoltear mientras no recargues la pagina
function can(id) { return !seenGet(id) || sessionViewed.has(id); }

// Desde 2027 cada pareja va cifrada con el PIN de su dueño: sin el PIN no se puede leer ni en el codigo.
const revealed = {};
const friendId = (id) => (data.secret ? revealed[id] : data.assign[id]);
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function decrypt(id, pin) {
  const { s, i, c } = data.secret[id];
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(s), iterations: data.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(i) }, key, unb64(c)));
}
function askPin(id) {
  const m = document.createElement('div');
  m.className = 'pin-modal';
  m.innerHTML = `<form class="sheet" role="dialog" aria-modal="true" aria-labelledby="pinT">
    <h3 id="pinT">Hola, ${esc(byId[id].name)}</h3>
    <p>Escribe tu PIN para ver a tu amigo secreto. Solo podrás verlo una vez en este dispositivo.</p>
    <input id="pinIn" aria-label="PIN" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12">
    <div class="err" role="alert"></div>
    <div class="pin-btns"><button type="button" class="cancel">Cancelar</button><button class="save">Ver</button></div></form>`;
  document.body.appendChild(m);
  const input = m.querySelector('input'), err = m.querySelector('.err'), ok = m.querySelector('.save');
  const close = () => m.remove();
  input.focus();
  m.querySelector('.cancel').onclick = close;
  m.addEventListener('keydown', (e) => e.key === 'Escape' && close());
  m.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    ok.disabled = true; err.textContent = ''; ok.textContent = 'Abriendo…';
    try { revealed[id] = await decrypt(id, input.value.replace(/[^a-z0-9]/gi, '').toUpperCase()); }
    catch { err.textContent = 'Ese PIN no es de esta cartilla. Revísalo e inténtalo otra vez.'; ok.disabled = false; ok.textContent = 'Ver'; input.select(); return; }
    if (!m.isConnected) { delete revealed[id]; return; }
    close(); flipped.add(id); seenSet(id); sessionViewed.add(id); render(); confetti();
  };
}
/* ==== fin acceso ==== */

const HUES = [352, 152, 212, 32, 282, 188, 44]; // un color por familia

function cardHtml(person, hue) {
  const friend = byId[friendId(person.id)];
  const see = can(person.id);
  const badge = see ? '' : '✅ ya vista';
  return `
  <div class="flip ${flipped.has(person.id) ? 'flipped' : ''} ${see ? '' : 'locked'}" data-id="${person.id}" style="--h:${hue}">
    <div class="inner">
      <div class="face front">
        ${badge ? `<span class="lock">${badge}</span>` : ''}
        <div class="avatar">🎁</div>
        <div class="nm">${esc(person.name)}</div>
        <div class="hint">Toca para descubrir 🎁</div>
      </div>
      <div class="face back">
        ${see && friend ? `<div class="lab">Te toca regalar a</div>
        <div class="friend-big"><div class="avatar">🎁</div><div class="friend">${esc(friend.name)}</div></div>` : (see ? '' : '<div class="lab" style="margin-top:44px">🔒 Esta cartilla ya fue vista</div>')}
        <div class="tap-back">Toca para volver</div>
      </div>
    </div>
  </div>`;
}

function updateStats() {
  $('statTotal').textContent = Object.keys(byId).length;
  $('statFams').textContent = data.families.length;
}

function render() {
  const q = norm($('search').value.trim());
  const cols = data.families.map((f, i) => {
    const people = f.people.filter((p) => !q || norm(p.name).includes(q) || norm(f.name).includes(q));
    const hue = HUES[i % HUES.length];
    return people.length
      ? `<section><h2 class="fam" style="--h:${hue}"><span>${esc(f.name)}</span><em>${people.length}</em></h2><div class="grid">${people.map((p) => cardHtml(p, hue)).join('')}</div></section>`
      : '';
  }).join('');
  $('board').innerHTML = cols ? `<div class="fams">${cols}</div>` : '<p class="none">No encontré ese nombre 🤔</p>';
  updateStats();
}

$('board').addEventListener('click', (e) => {
  const card = e.target.closest('.flip');
  if (!card) return;
  const id = card.dataset.id;
  if (!can(id)) { toast('🔒 Esta cartilla ya fue vista. Si necesitas verla otra vez, pídeselo al organizador.'); return; }
  if (data.secret && !revealed[id]) { askPin(id); return; }
  if (!data.secret && !flipped.has(id) && !confirm(`¿Eres ${byId[id].name}?\n\nSolo podrás ver tu amigo secreto una vez en este dispositivo.`)) return;
  const on = card.classList.toggle('flipped');
  if (on) { flipped.add(id); confetti(); seenSet(id); sessionViewed.add(id); } // 1ra y unica vista
  else flipped.delete(id);
});

$('search').addEventListener('input', render);

/* ---------- menu y secciones ---------- */
const ROUTES = ['sorteo', 'itinerario'];
function setMenu(open) { $('ddMenu').classList.toggle('hidden', !open); $('ddBtn').setAttribute('aria-expanded', String(open)); }
function route() {
  const r = location.hash.replace('#/', '');
  const name = ROUTES.includes(r) ? r : 'sorteo';
  ROUTES.forEach((n) => $('view-' + n).classList.toggle('hidden', n !== name));
  document.querySelectorAll('#ddMenu a').forEach((a) => a.classList.toggle('on', a.dataset.route === name));
  setMenu(false);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
$('ddBtn').addEventListener('click', (e) => { e.stopPropagation(); setMenu($('ddMenu').classList.contains('hidden')); });
document.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));

async function loadItinerary() {
  try {
    const it = await (await fetch('itinerario.json', { cache: 'no-store' })).json();
    if (it.aviso) { $('itiAviso').textContent = '🧪 ' + it.aviso; $('itiAviso').classList.remove('hidden'); }
    $('timeline').innerHTML = it.days.map((d) => `
      <section class="day"><h2>${esc(d.label)}</h2><div class="tl">${d.items.map((e) => `
        <div class="ev"><span class="time">${esc(e.time)}</span><div class="t">${esc(e.title)}</div>
        ${e.place ? `<div class="p">📍 ${esc(e.place)}</div>` : ''}${e.note ? `<div class="n">${esc(e.note)}</div>` : ''}</div>`).join('')}
      </div></section>`).join('');
  } catch (e) { console.error(e); $('timeline').innerHTML = '<p class="none">No se pudo cargar el itinerario.</p>'; }
}

(async () => {
  const { current } = await (await fetch('sorteos/index.json', { cache: 'no-store' })).json();
  data = await (await fetch(`sorteos/${current}.json`, { cache: 'no-store' })).json();
  data.families.forEach((f) => f.people.forEach((p) => (byId[p.id] = p)));
  $('year').textContent = data.year;
  render();
  route();
  loadItinerary();
})();
