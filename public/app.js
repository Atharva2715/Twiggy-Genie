const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const money = n => '₹' + Number(n).toLocaleString('en-IN');
const label = s => String(s).replaceAll('_',' ').replace(/\b\w/g, c => c.toUpperCase());
const dietLabel = { veg:'Vegetarian', jain:'Jain', eggetarian:'Eggetarian', nonveg:'Non-vegetarian' };
const styleMap = { 'South Indian':'south', 'North Indian':'north', 'Biryani':'biryani', 'Chinese':'chinese', 'Healthy':'healthy', 'Desserts':'dessert', 'Street Food':'street', 'Seafood':'seafood' };
const cuisines = ['All','South Indian','North Indian','Biryani','Chinese','Healthy','Desserts','Street Food','Seafood'];
let state, selected = 'All', query = '', modalMode = '', orderTimer, toastTimer, busy = false;
async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
function toast(message) {
  $('toast').textContent = message; $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3000);
}
function safe(fn) { return async (...args) => { try { await fn(...args); } catch(e) { toast(e.message); } }; }
async function refresh() {
  state = await api('/api/state'); renderSidebar();
}
function renderSidebar() {
  const { profile:p, cart:c } = state;
  $('cityLabel').textContent = p.city;
  $('profileTags').innerHTML = [dietLabel[p.diet], ...p.allergens.map(a => 'No ' + label(a))].map(t => '<span class="tag">' + esc(t) + '</span>').join('');
  $('cartCount').textContent = c.items.reduce((n,i) => n+i.quantity, 0);
  const bag = '<svg class="bag-illustration" viewBox="0 0 130 110" aria-hidden="true"><circle cx="65" cy="52" r="46" fill="#eff3df"/><ellipse cx="65" cy="98" rx="36" ry="5" fill="#d9e3c5"/><path d="m36 39 7 52q22 9 44 0l7-52Z" fill="#d9e7b3" stroke="#759552" stroke-width="2"/><path d="M50 42V30a15 15 0 0 1 30 0v12" fill="none" stroke="#527941" stroke-width="3" stroke-linecap="round"/><path d="M65 75c-12 0-17-7-17-17 12 0 18 6 17 17Zm0 0c0-11 6-17 17-17 0 10-6 17-17 17Z" fill="#73954c"/><path d="M65 78V65" stroke="#527941" stroke-width="2"/><path d="m24 33 3 5 5 2-5 2-3 5-2-5-5-2 5-2Zm79 13 2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" fill="#a4b866"/></svg>';
  const content = c.items.length ? c.items.map(i =>
    '<div class="cart-item"><div><strong>' + esc(i.name) + '</strong><small>' + esc(i.restaurant) + '</small><div class="quantity"><button data-qty="' + esc(i.id) + '" data-value="' + (i.quantity-1) + '" aria-label="Decrease quantity">−</button><span>' + i.quantity + '</span><button data-qty="' + esc(i.id) + '" data-value="' + (i.quantity+1) + '" aria-label="Increase quantity">+</button></div></div><strong>' + money(i.line_total) + '</strong></div>').join('') :
    '<div class="empty-cart">' + bag + '<h3>Your cart is empty</h3><p>Explore the menu or ask Genie to find your next meal.</p></div>';
  $('cartBody').innerHTML = content + '<div class="cart-divider"></div><div class="cart-summary"><span>Subtotal</span><strong>' + money(c.subtotal) + '</strong></div><button class="primary-button checkout" id="checkoutBtn" ' + (c.items.length ? '' : 'disabled') + '>Review order ' + icon('arrow') + '</button>';
  $('checkoutBtn').onclick = safe(review);
  document.querySelectorAll('[data-qty]').forEach(b => b.onclick = safe(async () => {
    await api('/api/cart/quantity', { dish_id:b.dataset.qty, quantity:Number(b.dataset.value) }); await refresh();
  }));
}
function renderFilters() {
  $('filters').innerHTML = cuisines.map(c => '<button class="filter ' + (c === selected ? 'active' : '') + '" data-cuisine="' + esc(c) + '" aria-pressed="' + (c === selected) + '">' + esc(c) + '</button>').join('');
  document.querySelectorAll('[data-cuisine]').forEach(b => b.onclick = safe(async () => { selected = b.dataset.cuisine; query = ''; renderFilters(); await discover(); }));
}
async function discover() {
  const params = new URLSearchParams();
  if (selected !== 'All') params.set('cuisine', selected);
  if (query) params.set('q', query);
  const items = await api('/api/discover?' + params);
  $('foodGrid').innerHTML = items.map(d => {
    const style = styleMap[d.cuisine] || 'biryani';
    const photo = d.photo || '/art/' + style + '.svg';
    return '<article class="food-card"><div class="food-art" data-style="' + style + '"><img src="' + esc(photo) + '" alt="' + esc(d.name) + '" loading="lazy"><span class="rating">' + icon('star') + esc(d.rating) + '</span>' +
      (d.veg_type === 'veg' ? '<span class="veg-badge"><i></i> Veg</span>' : '') +
      '</div><div class="food-info"><div class="card-cuisine">' + esc(d.cuisine) + '</div><h3>' + esc(d.name) + '</h3><p>' + esc(d.restaurant) + '</p><div class="food-meta">' + icon('clock') + esc(d.eta) + ' min delivery</div><div class="food-bottom"><span class="price">' + money(d.price) + '</span><button class="add-button" data-menu="' + esc(d.restaurant_id) + '">View menu ' + icon('arrow') + '</button></div></div></article>';
  }).join('');
  $('emptyResults').hidden = !!items.length;
  document.querySelectorAll('[data-menu]').forEach(b => b.onclick = safe(() => showMenu(b.dataset.menu)));
}
function modal(title, html, mode) {
  modalMode = mode; $('modalTitle').textContent = title; $('modalBody').innerHTML = html;
  if (!$('modal').open) $('modal').showModal();
}
async function showMenu(id) {
  const m = await api('/api/menu/' + encodeURIComponent(id));
  modal(m.restaurant.name, '<p class="modal-note">' + esc(m.restaurant.cuisine) + ' · ' + esc(m.restaurant.city) + ' · ' + esc(m.restaurant.rating) + ' ★</p><div class="menu-list">' +
    m.dishes.map(d => '<div class="menu-row">' + (d.photo ? '<img class="menu-thumb" src="' + esc(d.photo) + '" alt="" loading="lazy">' : '') +
      '<div class="menu-description"><strong>' + esc(d.name) + '</strong><small>' + money(d.price) + ' · ' + d.eta + ' min · Spice ' + d.spice_level + '/5</small></div><button class="add-button" data-add="' + esc(d.id) + '">Add +</button></div>').join('') + '</div>', 'menu');
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = safe(async () => {
    await api('/api/cart', { dish_id:b.dataset.add }); await refresh(); toast('Added to your cart');
  }));
}
function profileModal() {
  const p = state.profile;
  modal('Your food profile', '<form id="profileForm">' +
    '<label class="field">Name<input name="name" value="' + esc(p.name) + '" required maxlength="60"></label>' +
    '<label class="field">City<select name="city">' + state.cities.map(c => '<option ' + (c === p.city ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></label>' +
    '<label class="field">Delivery address<input name="address" value="' + esc(p.address) + '" required maxlength="200"></label>' +
    '<details><summary>Delivery coordinates (optional)</summary><p class="modal-note">Without coordinates, ETA uses the city centre.</p><label class="field">Latitude<input name="lat" type="number" step="any" min="-90" max="90" value="' + esc(p.coordinates?.[0] ?? '') + '"></label><label class="field">Longitude<input name="lng" type="number" step="any" min="-180" max="180" value="' + esc(p.coordinates?.[1] ?? '') + '"></label></details>' +
    '<label class="field">Diet<select name="diet">' + Object.entries(dietLabel).map(([k,v]) => '<option value="' + k + '" ' + (p.diet === k ? 'selected' : '') + '>' + v + '</option>').join('') + '</select></label>' +
    '<label class="field">Allergens to avoid, separated by commas<input name="allergens" placeholder="e.g. peanut, dairy" value="' + esc(p.allergens.join(', ')) + '"></label>' +
    '<label class="field">Default budget (₹)<input name="budget" type="number" min="1" max="100000" value="' + p.budget + '" required></label>' +
    '<p class="modal-note">Saving your profile clears the current cart.</p><button class="primary-button" type="submit">Save profile</button></form>', 'profile');
  $('profileForm').onsubmit = safe(async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget));
    f.allergens = f.allergens.split(',').map(s => s.trim()).filter(Boolean); f.budget = Number(f.budget);
    if ((f.lat === '') !== (f.lng === '')) throw new Error('Enter both coordinates or leave both blank.');
    if (f.lat !== '') f.coordinates = [Number(f.lat), Number(f.lng)];
    delete f.lat; delete f.lng;
    await api('/api/profile', f); $('modal').close(); await refresh(); await discover(); toast('Food profile saved');
  });
}
function previewHtml(p) {
  return '<p class="modal-note">Deliver to ' + esc(p.address) + '</p>' + p.items.map(i =>
    '<div class="menu-row"><span>' + i.quantity + ' × ' + esc(i.name) + '</span><strong>' + money(i.line_total) + '</strong></div>').join('') +
    '<div class="cart-summary" style="margin:16px 0"><span>Total</span><strong>' + money(p.subtotal) + '</strong></div>';
}
async function review() {
  if (state.cart.subtotal > 2000) {
    modal('Confirm high total', '<p class="modal-note">Your cart is ' + money(state.cart.subtotal) + '. Do you want to continue to the final preview?</p><button class="primary-button" id="highYes">Continue to preview</button>', 'high');
    $('highYes').onclick = safe(() => finalPreview(true)); return;
  }
  await finalPreview(false);
}
async function finalPreview(high) {
  const p = await api('/api/preview', { acknowledge_high_total:high });
  modal('Review your order', previewHtml(p) + '<button class="primary-button" id="placeBtn">Yes, place order</button>', 'preview');
  $('placeBtn').onclick = safe(async () => {
    const o = await api('/api/orders', { confirmation_id:p.confirmation_id });
    await refresh(); showOrder(o); toast('Order placed');
  });
}
function orderHtml(o) {
  return '<div class="order-row"><div><strong>' + esc(o.id) + '</strong><small>' + esc(label(o.status)) + ' · ' + money(o.total) + '</small></div></div>' +
    '<p class="modal-note">' + o.items.map(i => i.quantity + ' × ' + esc(i.name)).join(', ') + '</p>' +
    (['PLACED','ACCEPTED'].includes(o.status) ? '<button class="secondary-button" id="cancelOrder">Cancel order</button>' : '');
}
function showOrder(o) {
  modal('Track your order', orderHtml(o), 'tracking');
  const bind = () => { if ($('cancelOrder')) $('cancelOrder').onclick = safe(async () => {
    const updated = await api('/api/orders/' + encodeURIComponent(o.id) + '/cancel', {});
    showOrder(updated); await refresh();
  }); };
  bind(); clearInterval(orderTimer);
  orderTimer = setInterval(safe(async () => {
    if (!$('modal').open || modalMode !== 'tracking') return clearInterval(orderTimer);
    const updated = await api('/api/orders/' + encodeURIComponent(o.id));
    $('modalBody').innerHTML = orderHtml(updated); bind();
  }), 3000);
}
async function ordersModal() {
  await refresh();
  modal('My orders', state.orders.length ? state.orders.map(o =>
    '<div class="order-row"><div><strong>' + esc(o.id) + '</strong><small>' + esc(label(o.status)) + ' · ' + money(o.total) + '</small></div><button class="secondary-button" data-track="' + esc(o.id) + '">Track</button></div>').join('') :
    '<p class="modal-note">You have no orders yet.</p>', 'orders');
  document.querySelectorAll('[data-track]').forEach(b => b.onclick = safe(async () => showOrder(await api('/api/orders/' + encodeURIComponent(b.dataset.track)))));
}
async function chat(text) {
  if (!text.trim() || busy) return;
  busy = true; $('chatPanel').hidden = false; $('chatActions').hidden = true;
  const user = document.createElement('div'); user.className = 'message user'; user.textContent = text; $('messages').append(user);
  const reply = document.createElement('div'); reply.className = 'message genie'; reply.textContent = 'Thinking…'; $('messages').append(reply);
  $('chatPanel').scrollIntoView({ behavior:'smooth', block:'nearest' });
  let trace = [], content = '', awaiting = false, finalData;
  try {
    const r = await fetch('/api/chat', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ message:text }) });
    if (!r.ok) throw new Error((await r.json()).error);
    const reader = r.body.getReader(), decoder = new TextDecoder(); let buffer = '';
    while (true) {
      const {value, done} = await reader.read(); if (done) break;
      buffer += decoder.decode(value, {stream:true});
      let split;
      while ((split = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0,split); buffer = buffer.slice(split+2);
        const event = block.match(/^event: (.+)$/m)?.[1], data = block.match(/^data: (.+)$/m)?.[1];
        if (!data) continue;
        const parsed = JSON.parse(data);
        if (event === 'trace') trace = parsed;
        if (event === 'chunk') { content += parsed; reply.textContent = content; }
        if (event === 'done') { awaiting = parsed.awaiting; finalData = parsed; }
      }
    }
    if (trace.length) {
      const detail = document.createElement('details'); detail.className = 'trace';
      const summary = document.createElement('summary'); summary.textContent = 'Tool calls · ' + trace.length;
      const pre = document.createElement('pre'); pre.textContent = trace.map(t => t.name + ' ' + JSON.stringify(t.args)).join('\n');
      detail.append(summary, pre); reply.after(detail);
    }
    if (awaiting && trace.some(t => t.name === 'preview_order') && finalData?.cart.items.length) {
      const card = document.createElement('div'); card.className = 'chat-preview';
      card.innerHTML = '<strong>Order preview</strong>' + finalData.cart.items.map(i =>
        '<div><span>' + i.quantity + ' × ' + esc(i.name) + '</span><span>' + money(i.line_total) + '</span></div>').join('') +
        '<div class="preview-total"><strong>Total</strong><strong>' + money(finalData.cart.subtotal) + '</strong></div>' +
        '<small>Deliver to ' + esc(finalData.address) + '</small>';
      reply.after(card);
    }
    if (finalData?.suggestions?.length) {
      const picks = document.createElement('div'); picks.className = 'chat-picks';
      picks.innerHTML = finalData.suggestions.map(d => '<button class="pick" data-pick="' + esc(d.restaurant_id) + '"><strong>' +
        esc(d.name) + '</strong><small>' + esc(d.restaurant) + ' · ' + money(d.price) + ' · ' + d.eta + ' min</small></button>').join('');
      reply.after(picks);
      picks.querySelectorAll('[data-pick]').forEach(b => b.onclick = safe(() => showMenu(b.dataset.pick)));
    }
    $('chatActions').hidden = !awaiting;
    await refresh();
  } catch(e) { reply.textContent = e.message; }
  finally { busy = false; }
}
$('askForm').onsubmit = safe(async e => { e.preventDefault(); const t = $('askInput').value; $('askInput').value = ''; await chat(t); });
$('chatForm').onsubmit = safe(async e => { e.preventDefault(); const t = $('chatInput').value; $('chatInput').value = ''; await chat(t); });
document.querySelectorAll('[data-prompt]').forEach(b => b.onclick = safe(() => chat(b.dataset.prompt)));
$('yesBtn').onclick = safe(() => chat('yes')); $('noBtn').onclick = safe(() => chat('no'));
$('hideChat').onclick = () => { $('chatPanel').hidden = true; };
$('genieNav').onclick = () => { $('askInput').focus(); $('askInput').scrollIntoView({behavior:'smooth',block:'center'}); };
$('mobileCartBtn').onclick = () => document.querySelector('.cart-card').scrollIntoView({behavior:'smooth',block:'start'});
$('discoverNav').onclick = $('home').onclick = () => { window.scrollTo({top:0,behavior:'smooth'}); };
$('ordersNav').onclick = safe(ordersModal);
$('profileBtn').onclick = $('editProfile').onclick = $('locationBtn').onclick = profileModal;
$('closeModal').onclick = () => $('modal').close();
$('modal').addEventListener('close', () => { clearInterval(orderTimer); modalMode = ''; });
$('searchToggle').onclick = () => { $('searchForm').hidden = !$('searchForm').hidden; if (!$('searchForm').hidden) $('searchInput').focus(); };
$('searchForm').onsubmit = safe(async e => { e.preventDefault(); query = $('searchInput').value.trim(); selected = 'All'; renderFilters(); await discover(); });
$('creditsBtn').onclick = safe(async () => {
  const credits = await api('/photos/credits.json');
  modal('Photography credits', '<p class="modal-note">Food photography sourced from Pexels. Images illustrate the dish and may differ from a restaurant’s serving.</p><div class="menu-list">' +
    credits.map(c => '<div class="menu-row"><a href="' + esc(c.source) + '" target="_blank" rel="noreferrer">' + esc(label(c.slug.replaceAll('-',' '))) + ' ↗</a></div>').join('') +
    '</div><p class="modal-note"><a href="https://www.pexels.com/license/" target="_blank" rel="noreferrer">Pexels License ↗</a></p>', 'credits');
});
await safe(async () => { await refresh(); renderFilters(); await discover(); })();
