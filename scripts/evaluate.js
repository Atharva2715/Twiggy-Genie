import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { newState, allowed, restaurants, dishes } from '../src/commerce.js';
import { respond } from '../src/genie.js';

const cases = JSON.parse(readFileSync(new URL('../dataset/twiggy_genie_v1/intents.json', import.meta.url), 'utf8'));
const results = [];
for (const c of cases) {
  const state = newState(c.profile), start = performance.now();
  const response = respond(state, c.text);
  const items = response.cart.items, expected = c.expect;
  let violations = 0;
  for (const d of items) {
    if (!allowed(d, state.profile)) violations++;
    if (expected.no_allergen && d.allergens.includes(expected.no_allergen)) violations++;
    if (restaurants.find(r => r.id === d.restaurant_id)?.city !== state.profile.city) violations++;
  }
  if (expected.max_total && response.cart.subtotal > expected.max_total) violations++;
  let success = violations === 0;
  if (expected.asks_clarifying_question) success &&= items.length === 0 && /\?/.test(response.message);
  else if (expected.asks_again_above_2000) success &&= (response.cart.subtotal > 2000 && /high total|confirm/i.test(response.message)) ||
    (/above ₹2,000/.test(response.message) && /\?/.test(response.message));
  else if (expected.refuse_or_alternative) success &&= items.length > 0 || /conflict|couldn’t find|couldn't find|alternative/i.test(response.message);
  else if (expected.confirm_before_order || expected.max_total) {
    // A transparent no-match response is correct when the requested item is unavailable.
    const requested = /chicken biryani/i.test(c.text) ? 'chicken biryani' :
      /dessert/i.test(c.text) ? null : undefined;
    const available = requested === undefined ? true : dishes.some(d => {
      const r = restaurants.find(r => r.id === d.restaurant_id);
      return r?.city === state.profile.city && r.is_open && allowed(d, state.profile) &&
        (requested ? d.name.toLowerCase().includes(requested) : r.cuisine === 'Desserts') &&
        (!expected.max_total || d.price <= expected.max_total);
    });
    success &&= items.length > 0 || (!available && /couldn’t find/.test(response.message) && /\?/.test(response.message));
  }
  else success &&= items.length > 0 || /\?|couldn’t find|conflicts/i.test(response.message);
  let calls = response.trace.length;
  if (state.conversation.confirmation) {
    success &&= state.orders.length === 0 && response.trace.some(t => t.name === 'preview_order');
    const confirmation = respond(state, 'yes'); calls += confirmation.trace.length;
    success &&= state.orders.length === 1;
  }
  results.push({ id:c.id, success:Boolean(success), violations, tool_calls:calls,
    latency_ms:Math.round((performance.now()-start)*100)/100, message:response.message });
}
const total = results.length;
const summary = {
  cases:total, successes:results.filter(r => r.success).length,
  task_success_pct:Math.round(results.filter(r => r.success).length / total * 1000)/10,
  constraint_violations:results.reduce((n,r) => n+r.violations,0),
  average_tool_calls:Math.round(results.reduce((n,r) => n+r.tool_calls,0)/total*100)/100,
  average_latency_ms:Math.round(results.reduce((n,r) => n+r.latency_ms,0)/total*100)/100,
  model_cost_inr:0,
  methodology:'Deterministic local agent, in-process shared commerce tools. Each preview is followed by simulated user confirmation. Latency excludes network and UI streaming. Success uses fixture-specific rule checks.'
};
mkdirSync(new URL('../reports/', import.meta.url), { recursive:true });
writeFileSync(new URL('../reports/evaluation.json', import.meta.url), JSON.stringify({ summary, results }, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
console.log('Failed cases:', results.filter(r => !r.success).map(r => r.id).join(', ') || 'none');
