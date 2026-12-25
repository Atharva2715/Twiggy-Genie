import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';

const root = resolve(import.meta.dirname, '..');
const load = name => JSON.parse(readFileSync(resolve(root, 'dataset/twiggy_genie_v1', name + '.json'), 'utf8'));
export const restaurants = load('restaurants');
export const dishes = load('dishes');
export const cities = {
  Bengaluru: [12.9716, 77.5946], Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209], Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707], Pune: [18.5204, 73.8567]
};
const restaurantMap = new Map(restaurants.map(r => [r.id, r]));
const dishMap = new Map(dishes.map(d => [d.id, d]));
export class AppError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const fail = (message, status) => { throw new AppError(message, status); };
export function normalizeAllergen(value) {
  const s = String(value).toLowerCase().trim().replace(/[ -]+/g, '_');
  return ({ peanuts: 'peanut', nuts: 'tree_nut', tree_nuts: 'tree_nut', eggs: 'egg', milk: 'dairy', soya: 'soy', shellfishes: 'shellfish' })[s] || s;
}
export function newState(profile = {}) {
  return { profile: { name: 'Guest', city: 'Bengaluru', address: 'Bengaluru city centre', diet: 'veg', allergens: [], budget: 500, ...profile }, cart: [], orders: [], previews: {}, conversation: {}, orderExclusions: [] };
}
export function validateProfile(p) {
  if (!Object.hasOwn(cities, p.city)) fail('Choose one of the six supported cities.');
  if (!['veg', 'jain', 'eggetarian', 'nonveg'].includes(p.diet)) fail('Choose a supported diet.');
  if (!Array.isArray(p.allergens) || p.allergens.some(a => typeof a !== 'string' || !a.trim())) fail('Enter valid allergens.');
  if (!Number.isFinite(p.budget) || p.budget < 1 || p.budget > 100000) fail('Enter a valid budget.');
  if (p.coordinates && (!Array.isArray(p.coordinates) || p.coordinates.length !== 2 ||
      !p.coordinates.every(Number.isFinite) || Math.abs(p.coordinates[0]) > 90 || Math.abs(p.coordinates[1]) > 180))
    fail('Enter valid latitude and longitude.');
  return { ...p, allergens: [...new Set(p.allergens.map(normalizeAllergen))] };
}
export function openStore(
  path = process.env.TWIGGY_DB ||
    (process.env.NODE_ENV === 'production'
      ? '/tmp/twiggy.sqlite'
      : resolve(root, 'data/twiggy.sqlite'))
) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE IF NOT EXISTS local_state (id INTEGER PRIMARY KEY, value TEXT NOT NULL)');
  const read = db.prepare('SELECT value FROM local_state WHERE id=1');
  const write = db.prepare('INSERT INTO local_state (id,value) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value');
  if (!read.get()) write.run(JSON.stringify(newState()));
  return {
    get: () => JSON.parse(read.get().value),
    put: state => write.run(JSON.stringify(state)),
    close: () => db.close()
  };
}
export function distanceKm(a, b) {
  const rad = n => n * Math.PI / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat/2)**2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1-h));
}
export function eta(d, r, p) {
  const origin = Array.isArray(p.coordinates) && p.coordinates.length === 2 ? p.coordinates : cities[p.city];
  return d.prep_minutes + Math.ceil(distanceKm(origin, [r.lat, r.lng]) * 4 + 4);
}
export function allowed(d, p) {
  const dietOk = p.diet === 'nonveg' || (p.diet === 'eggetarian' && d.veg_type !== 'nonveg') ||
    (p.diet === 'veg' && d.veg_type === 'veg') || (p.diet === 'jain' && d.veg_type === 'veg' && d.jain_friendly);
  const excluded = new Set(p.allergens.map(normalizeAllergen));
  return dietOk && !d.allergens.some(a => excluded.has(normalizeAllergen(a)));
}
export function effectiveProfile(s) {
  return { ...s.profile, allergens: [...s.profile.allergens, ...(s.orderExclusions || [])] };
}
export function search(p, f = {}) {
  return restaurants.filter(r => r.city === (f.city || p.city) &&
    (!f.cuisine || r.cuisine.toLowerCase() === f.cuisine.toLowerCase()) &&
    (!f.query || (r.name + ' ' + r.cuisine).toLowerCase().includes(f.query.toLowerCase())) &&
    (!f.min_rating || r.rating >= f.min_rating) && (f.include_closed || r.is_open))
    .map(r => {
      const menu = dishes.filter(d => d.restaurant_id === r.id && allowed(d, p) &&
        (!f.max_price || d.price <= f.max_price) && (!f.spice_min || d.spice_level >= f.spice_min) &&
        (!f.max_eta || eta(d, r, p) <= f.max_eta));
      return { ...r, dish_count: menu.length, min_price: menu.length ? Math.min(...menu.map(d => d.price)) : null,
        eta: menu.length ? Math.min(...menu.map(d => eta(d, r, p))) : null };
    }).filter(r => r.dish_count > 0).sort((a,b) => b.rating - a.rating);
}
export function menu(p, restaurant_id) {
  const r = restaurantMap.get(restaurant_id);
  if (!r) fail('Restaurant not found.', 404);
  return { restaurant: r, dishes: dishes.filter(d => d.restaurant_id === r.id && allowed(d, p)).map(d => ({ ...d, eta: eta(d,r,p) })) };
}
export function cartView(s) {
  const items = s.cart.map(i => {
    const d = dishMap.get(i.dish_id), r = restaurantMap.get(d.restaurant_id);
    return { ...d, quantity: i.quantity, restaurant: r.name, restaurant_id: r.id, eta: eta(d,r,s.profile), line_total: d.price * i.quantity };
  });
  return { items, subtotal: items.reduce((n,i) => n + i.line_total, 0) };
}
export function add(s, dish_id, quantity = 1) {
  const d = dishMap.get(dish_id);
  if (!d) fail('Dish not found.', 404);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) fail('Quantity must be between 1 and 20.');
  const r = restaurantMap.get(d.restaurant_id);
  if (!r.is_open) fail('This restaurant is closed.');
  if (r.city !== s.profile.city) fail('This restaurant does not deliver to your city.');
  if (!allowed(d, effectiveProfile(s))) fail('This dish conflicts with your diet or allergens.');
  if (s.cart.length && dishMap.get(s.cart[0].dish_id).restaurant_id !== r.id) fail('Your cart contains items from another restaurant. Clear it first.');
  const item = s.cart.find(i => i.dish_id === dish_id);
  if ((item?.quantity || 0) + quantity > 20) fail('Maximum quantity is 20.');
  if (item) item.quantity += quantity; else s.cart.push({ dish_id, quantity });
  s.previews = {};
  return cartView(s);
}
export function updateQuantity(s, dish_id, quantity) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20) fail('Invalid quantity.');
  const item = s.cart.find(i => i.dish_id === dish_id);
  if (!item) fail('Cart item not found.', 404);
  if (quantity === 0) s.cart = s.cart.filter(i => i !== item); else item.quantity = quantity;
  if (!s.cart.length) s.orderExclusions = [];
  s.previews = {};
  return cartView(s);
}
export function preview(s, acknowledge_high_total = false) {
  const cart = cartView(s);
  if (!cart.items.length) fail('Your cart is empty.');
  for (const i of cart.items) if (!allowed(i, effectiveProfile(s)) || !restaurantMap.get(i.restaurant_id).is_open) fail('A cart item is no longer available for your profile.');
  if (cart.subtotal > 2000 && !acknowledge_high_total) fail('Total exceeds ₹2,000. Ask the user to confirm the high total first.');
  const confirmation_id = randomUUID(), expires_at = Date.now() + 5 * 60 * 1000;
  s.previews = { [confirmation_id]: { expires_at, cart: JSON.stringify(s.cart), profile: JSON.stringify(s.profile) } };
  return { ...cart, confirmation_id, expires_at, address: s.profile.address };
}
export function place(s, confirmation_id) {
  const v = s.previews[confirmation_id];
  if (!v || v.expires_at < Date.now() || v.cart !== JSON.stringify(s.cart) || v.profile !== JSON.stringify(s.profile)) fail('A fresh cart preview and confirmation are required.');
  const cart = cartView(s);
  if (!cart.items.length || cart.items.some(i => !allowed(i,effectiveProfile(s)) || !restaurantMap.get(i.restaurant_id).is_open)) fail('Cart is no longer available.');
  const order = { id: 'TG-' + randomUUID().slice(0,8).toUpperCase(), created_at: Date.now(), items: cart.items, total: cart.subtotal, address: s.profile.address, cancelled: false };
  s.orders.unshift(order); s.cart = []; s.previews = {}; s.orderExclusions = [];
  return orderView(order);
}
export function orderView(o, now = Date.now()) {
  const elapsed = now - o.created_at;
  const status = o.cancelled ? 'CANCELLED' : elapsed < 10000 ? 'PLACED' : elapsed < 25000 ? 'ACCEPTED' :
    elapsed < 50000 ? 'PREPARING' : elapsed < 80000 ? 'OUT_FOR_DELIVERY' : 'DELIVERED';
  return { ...o, status };
}
export function track(s, order_id) {
  const o = s.orders.find(o => o.id === order_id);
  if (!o) fail('Order not found.', 404);
  return orderView(o);
}
export function cancel(s, order_id) {
  const o = s.orders.find(o => o.id === order_id);
  if (!o) fail('Order not found.', 404);
  if (!['PLACED','ACCEPTED'].includes(orderView(o).status)) fail('This order can no longer be cancelled.');
  o.cancelled = true;
  return orderView(o);
}
export function invoke(s, name, a = {}) {
  switch (name) {
    case 'search_restaurants': return { restaurants: search(effectiveProfile(s), a) };
    case 'get_menu': return menu(effectiveProfile(s), a.restaurant_id);
    case 'add_to_cart': return add(s, a.dish_id, a.quantity ?? 1);
    case 'update_cart': return updateQuantity(s, a.dish_id, a.quantity);
    case 'clear_cart': s.cart = []; s.previews = {}; s.orderExclusions = []; return cartView(s);
    case 'view_cart': return cartView(s);
    case 'preview_order': return preview(s, a.acknowledge_high_total === true);
    case 'place_order': return place(s, a.confirmation_id);
    case 'track_order': return track(s, a.order_id);
    case 'cancel_order': return cancel(s, a.order_id);
    default: return fail('Unknown tool.', 404);
  }
}
