import { invoke, cartView, normalizeAllergen } from './commerce.js';
import { foodAdvice } from './food-guide.js';

const cuisines = ['South Indian','North Indian','Chinese','Biryani','Healthy','Seafood','Street Food','Desserts'];
const allergenWords = { peanut: /\bpeanuts?\b/i, dairy: /\b(dairy|milk)\b/i, egg: /\beggs?\b/i,
  soy: /\b(soy|soya)\b/i, gluten: /\bgluten\b/i, shellfish: /\b(shellfish|prawns?|shrimp)\b/i,
  tree_nut: /\b(tree nuts?|almonds?|cashews?)\b/i };
const named = ['chicken biryani','paneer biryani','egg fried rice','prawn curry','paneer','dosa','biryani','pizza','rice','chicken','samosa','thali','dessert','curry','noodles','pasta','burger'];
const escape = s => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
function quantity(text) {
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 };
  const m = text.match(/\b(?:for|make it|order|quantity|qty)\s+(\d+|one|two|three|four|five|six|ten)\b/i);
  return m ? Number(m[1]) || words[m[1].toLowerCase()] : 1;
}
export function respond(state, text) {
  const trace = [];
  const call = (name, args = {}) => {
    try { const result = invoke(state, name, args); trace.push({ name, args, ok: true }); return result; }
    catch (e) { trace.push({ name, args, ok: false }); throw e; }
  };
  const reply = (message, suggestions = []) => ({ message, suggestions, trace, cart: cartView(state), awaiting: Boolean(
    state.conversation?.confirmation || state.conversation?.highTotal || state.conversation?.alternative || state.conversation?.clearRequest
  ) });
  const t = text.trim().toLowerCase();
  const conv = state.conversation;
  if (/^(yes|yes please|confirm|place (the )?order|go ahead)[.! ]*$/.test(t)) {
    if (conv.alternative) {
      const a = conv.alternative; state.conversation = {};
      state.orderExclusions = a.exclusions || [];
      try { call('add_to_cart', { dish_id: a.id, quantity: a.quantity }); }
      catch (e) { state.orderExclusions = []; return reply(e.message); }
      return prepare(state, call, reply, 'Added ' + a.quantity + ' × ' + a.name + '.');
    }
    if (conv.clearRequest) {
      call('clear_cart'); state.conversation = {};
      return respond(state, conv.clearRequest);
    }
    if (conv.highTotal) {
      const p = call('preview_order', { acknowledge_high_total: true });
      state.conversation = { confirmation: p.confirmation_id };
      return reply('The total is ₹' + p.subtotal + '. Please confirm this final preview with another yes.');
    }
    if (!conv.confirmation) return reply('There is no pending preview. What would you like to order?');
    try {
      const o = call('place_order', { confirmation_id: conv.confirmation });
      state.conversation = {};
      return reply('Order ' + o.id + ' is placed. You can follow its progress in My orders.');
    } catch (e) { state.conversation = {}; return reply(e.message); }
  }
  if (/^(no|cancel|never mind|nevermind)[.! ]*$/.test(t)) {
    state.previews = {}; state.conversation = {};
    return reply('Okay, I won’t place the order. Your cart is still available.');
  }
  state.conversation = {};
  state.previews = {};
  const advice = foodAdvice(state, text, call);
  if (advice) return { ...reply(advice.message, advice.suggestions || []), foodQuestion: !advice.suggestions };
  if (/^(clear|empty)( my| the)? cart[.! ]*$/.test(t)) {
    call('clear_cart'); return reply('Your cart is cleared. What would you like to eat?');
  }
  if (/\b(make it|quantity|qty)\b/.test(t) && !/\b(swap|replace)\b/.test(t)) {
    const items = call('view_cart').items;
    if (items.length !== 1) return reply('Which cart item should I change?');
    const q = quantity(t);
    if (q < 1 || q > 20) return reply('Please choose a quantity between 1 and 20.');
    call('update_cart', { dish_id: items[0].id, quantity: q });
    return prepare(state, call, reply, 'Updated the quantity to ' + q + '.');
  }
  if (/\b(swap|replace)\b/.test(t)) {
    const items = call('view_cart').items;
    const item = items.find(i => t.includes(i.name.toLowerCase()) || i.name.toLowerCase().split(' ').some(w => w.length > 3 && t.includes(w)));
    if (!item) return reply('Which item in your cart should I swap?');
    const m = call('get_menu', { restaurant_id: item.restaurant_id });
    const replacement = m.dishes.filter(d => d.id !== item.id && d.spice_level < item.spice_level).sort((a,b) => b.rating-a.rating)[0];
    if (!replacement) return reply('I couldn’t find a less spicy compatible dish at this restaurant.');
    const old = state.cart.map(i => ({ ...i }));
    const exclusions = [...(state.orderExclusions || [])];
    try {
      call('update_cart', { dish_id: item.id, quantity: 0 });
      state.orderExclusions = exclusions;
      call('add_to_cart', { dish_id: replacement.id, quantity: item.quantity });
    } catch (e) { state.cart = old; state.orderExclusions = exclusions; return reply(e.message); }
    return prepare(state, call, reply, 'Swapped ' + item.name + ' for ' + replacement.name + '.');
  }
  if (/^(order|something nice|something|food|hi|hello|help)[.! ]*$/.test(t))
    return reply('What are you in the mood for, and what is your budget?');
  const q = quantity(t);
  if (q > 20 || q < 1) return reply('Please choose a quantity between 1 and 20.');
  const explicitLimit = t.match(/\b(?:under|below|up to|within|budget(?: of)?)\s*₹?\s*(\d+)/)?.[1];
  const limit = Number(explicitLimit || (q > 1 ? 100000 : state.profile.budget));
  const maxEta = Number(t.match(/\b(\d+)\s*(?:minutes?|mins?)\b/)?.[1] || 0);
  const avoidance = /\b(no|without|avoid|allergic|free|allergy)\b/.test(t);
  const extra = avoidance ? Object.entries(allergenWords).filter(([, re]) => re.test(t)).map(([a]) => a) : [];
  const blocked = new Set([...state.profile.allergens, ...extra].map(normalizeAllergen));
  if ((blocked.has('shellfish') && /\b(prawn|shrimp|shellfish)/.test(t)) ||
      (blocked.has('egg') && /\beggs?\b/.test(t)) ||
      (blocked.has('dairy') && /\b(paneer|cheese|milk)\b/.test(t)))
    return reply('That request conflicts with your allergen preferences. Would you like a compatible alternative?');
  const requested = named.find(w => w !== 'dessert' && new RegExp('\\b' + escape(w) + '(?:s|ies)?\\b').test(t));
  const cuisine = /\b(desserts?|desert|sweets?|mithai)\b/.test(t) ? 'Desserts' : cuisines.find(c => t.includes(c.toLowerCase()) && c !== 'Biryani');
  const requestedDiet = /\bjain\b/.test(t) ? 'jain' : /\b(vegetarian|veg)\b/.test(t) ? 'veg' : null;
  const spicy = /\b(spicy|hot)\b/.test(t) && !/\b(less spicy|mild)\b/.test(t);
  const mild = /\b(mild|light|less spicy)\b/.test(t);
  const filters = { max_price: limit / q, ...(maxEta ? { max_eta: maxEta } : {}), ...(spicy ? { spice_min: 4 } : {}), ...(cuisine ? { cuisine } : {}) };
  const restaurantQuery = t.match(/\b(?:from|at)\s+([^,]+?)(?:,|$)/)?.[1];
  const found = call('search_restaurants', { ...filters, ...(restaurantQuery ? { query: restaurantQuery } : {}) }).restaurants;
  const candidates = [], alternatives = [];
  for (const r of found) {
    const m = call('get_menu', { restaurant_id: r.id });
    for (const d of m.dishes) {
      if (d.price*q > limit || (maxEta && d.eta > maxEta) || (spicy && d.spice_level < 4) ||
          (requestedDiet === 'veg' && d.veg_type !== 'veg') ||
          (requestedDiet === 'jain' && (d.veg_type !== 'veg' || !d.jain_friendly)) ||
          d.allergens.some(a => blocked.has(normalizeAllergen(a)))) continue;
      const match = requested ? d.name.toLowerCase().includes(requested) : true;
      const candidate = { d, r, score: d.rating + r.rating * 0.3 + (mild ? (6-d.spice_level)*0.2 : 0) - d.eta*0.008 };
      if (match) candidates.push(candidate);
      else if (requested && requested.split(' ').some(w => w.length > 3 && d.name.toLowerCase().includes(w))) alternatives.push(candidate);
    }
  }
  candidates.sort((a,b) => b.score-a.score);
  if (!candidates.length) {
    alternatives.sort((a,b) => b.score-a.score);
    if (alternatives.length && !state.cart.length) {
      const d = alternatives[0].d;
      state.conversation = { alternative: { id: d.id, name: d.name, quantity: q, exclusions: extra } };
      return reply('I couldn’t find ' + requested + ' here. Would you like ' + q + ' × ' + d.name + ' instead for ₹' + d.price*q +
        (d.price*q > 2000 ? ' (above ₹2,000)' : '') + '?');
    }
    return reply('I couldn’t find a dish that meets those constraints. Would you like to change the dish, budget, or delivery time?');
  }
  if (state.cart.length) {
    state.conversation = { clearRequest: text };
    return reply('Your cart already has items. Shall I clear it and start this request?');
  }
  const { d, r } = candidates[0];
  state.orderExclusions = extra;
  try { call('add_to_cart', { dish_id: d.id, quantity: q }); }
  catch (e) { state.orderExclusions = []; return reply(e.message); }
  return prepare(state, call, reply, 'I added ' + q + ' × ' + d.name + ' from ' + r.name + ' (about ' + d.eta + ' min).');
}
function prepare(state, call, reply, intro) {
  const cart = call('view_cart');
  if (cart.subtotal > 2000) {
    state.conversation = { highTotal: true };
    return reply(intro + ' Your cart totals ₹' + cart.subtotal + '. Is this high total okay?');
  }
  const p = call('preview_order');
  state.conversation = { confirmation: p.confirmation_id };
  return reply(intro + ' Your cart total is ₹' + p.subtotal + '. Shall I place the order?');
}
