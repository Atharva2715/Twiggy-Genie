import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, dishes, restaurants, allowed, add, preview, place, updateQuantity, orderView, cancel, track, search, eta } from '../src/commerce.js';
import { respond } from '../src/genie.js';

const fixture = () => newState({ city:'Bengaluru', diet:'veg', allergens:['peanut'], budget:500 });
const eligible = () => dishes.find(d => restaurants.find(r => r.id === d.restaurant_id)?.city === 'Bengaluru' &&
  restaurants.find(r => r.id === d.restaurant_id)?.is_open && allowed(d, fixture().profile));
test('diet and allergen rules apply at cart entry', () => {
  const s = fixture();
  const bad = dishes.find(d => d.veg_type === 'nonveg');
  assert.throws(() => add(s, bad.id));
  const d = eligible(); add(s, d.id);
  assert.equal(s.cart[0].quantity, 1);
  assert.equal(allowed({ veg_type:'veg', jain_friendly:true, allergens:['peanut'] }, s.profile), false);
  assert.equal(allowed({ veg_type:'veg', jain_friendly:false, allergens:[] }, { ...s.profile, diet:'jain' }), false);
});
test('closed restaurants cannot accept items', () => {
  const r = restaurants.find(r => !r.is_open);
  const d = dishes.find(d => d.restaurant_id === r.id);
  const s = newState({ city:r.city, diet:'nonveg' });
  assert.throws(() => add(s, d.id), /closed/);
});
test('preview is required and cart changes invalidate it', () => {
  const s = fixture(), d = eligible(); add(s, d.id);
  assert.throws(() => place(s, 'missing'));
  const p = preview(s);
  updateQuantity(s, d.id, 2);
  assert.throws(() => place(s, p.confirmation_id));
  const fresh = preview(s); s.previews[fresh.confirmation_id].expires_at = Date.now()-1;
  assert.throws(() => place(s, fresh.confirmation_id));
});
test('high total needs a second acknowledgement and order progresses', () => {
  const s = fixture(), d = eligible(); add(s, d.id, 20);
  assert.throws(() => preview(s), /2,000/);
  const p = preview(s, true), o = place(s, p.confirmation_id);
  assert.equal(o.status, 'PLACED'); assert.equal(s.cart.length, 0);
  assert.equal(orderView(s.orders[0], o.created_at+30000).status, 'PREPARING');
  assert.equal(orderView(s.orders[0], o.created_at+90000).status, 'DELIVERED');
  assert.equal(cancel(s, o.id).status, 'CANCELLED');
  assert.equal(track(s, o.id).status, 'CANCELLED');
});
test('search uses dietary constraints and distance in ETA', () => {
  const s = fixture(), rs = search(s.profile, { max_price:300, spice_min:4 });
  for (const r of rs) { assert.equal(r.city, s.profile.city); assert.ok(r.is_open); assert.ok(r.min_price <= 300); }
  const d = eligible(), r = restaurants.find(r => r.id === d.restaurant_id);
  assert.ok(eta(d,r,s.profile) > d.prep_minutes);
});
test('Genie previews, edits quantity and waits for yes', () => {
  const s = fixture();
  let r = respond(s, 'Something spicy under 300');
  assert.ok(r.trace.some(t => t.name === 'preview_order')); assert.equal(s.orders.length, 0);
  r = respond(s, 'make it two'); assert.equal(r.cart.items[0].quantity, 2);
  assert.equal(s.orders.length, 0);
  r = respond(s, 'yes'); assert.equal(s.orders.length, 1); assert.equal(r.cart.items.length, 0);
});
test('Genie asks for ambiguity and refuses known allergen requests', () => {
  const s = newState({ diet:'nonveg', allergens:['shellfish'] });
  assert.match(respond(s, 'something nice').message, /\?/);
  assert.match(respond(s, 'I want prawn curry').message, /conflicts/);
  assert.equal(s.cart.length, 0);
});
test('food questions and suggestions do not change the cart', () => {
  const s = fixture();
  const answer = respond(s, 'What is biryani?');
  assert.match(answer.message, /rice dish/);
  assert.match(respond(s, 'What goes with dosa?').message, /Sambar/i);
  const picks = respond(s, 'Suggest a light vegetarian lunch under 300');
  assert.ok(picks.suggestions.length > 0);
  assert.ok(picks.suggestions.every(d => d.price <= 300));
  assert.ok(picks.suggestions.every(d => !/rasmalai|gulab jamun|brownie|custard|chikki/i.test(d.name)));
  assert.equal(s.cart.length, 0);
  assert.equal(s.orders.length, 0);
});
