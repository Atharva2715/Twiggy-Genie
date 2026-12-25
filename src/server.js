import express from 'express';
import { resolve } from 'node:path';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { openStore, cities, validateProfile, search, menu, add, updateQuantity, cartView, preview, place, track, cancel, orderView, effectiveProfile } from './commerce.js';
import { createMcpServer } from './tools.js';
import { respond } from './genie.js';
import { withPhoto } from './food-photos.js';
import { streamFoodAnswer } from './local-model.js';

const app = express();
const store = openStore(process.env.TWIGGY_DB || undefined);
app.use(express.json({ limit: '32kb' }));
app.use('/fonts/dm', express.static(resolve(import.meta.dirname, '../node_modules/@fontsource/dm-sans/files')));
app.use('/fonts/playfair', express.static(resolve(import.meta.dirname, '../node_modules/@fontsource/playfair-display/files')));
app.use(express.static(resolve(import.meta.dirname, '../public')));
// Serve the main Twiggy Genie homepage
app.get('/', (_req, res) => {
  res.sendFile(
    resolve(import.meta.dirname, '../public/index.html')
  );
});
const mutate = fn => {
  const s = store.get();
  const result = fn(s);
  store.put(s);
  return result;
};
const clearConversation = s => { s.conversation = {}; s.previews = {}; };
app.get('/api/state', (_req, res) => {
  const s = store.get();
  res.json({ profile: s.profile, cart: cartView(s), orders: s.orders.map(o => orderView(o)), cities: Object.keys(cities) });
});
app.post('/api/profile', (req, res) => {
  res.json(mutate(s => {
    const p = validateProfile({ name: String(req.body.name || 'Guest').slice(0,60), city: req.body.city,
      address: String(req.body.address || '').trim().slice(0,200), diet: req.body.diet,
      allergens: req.body.allergens, budget: Number(req.body.budget), coordinates: req.body.coordinates });
    if (!p.address) throw new Error('Enter a delivery address.');
    s.profile = p;
    s.cart = []; s.orderExclusions = []; clearConversation(s);
    return p;
  }));
});
app.get('/api/restaurants', (req, res) => {
  const s = store.get();
  res.json(search(effectiveProfile(s), { query: req.query.q || undefined, cuisine: req.query.cuisine || undefined }));
});
app.get('/api/discover', (req, res) => {
  const s = store.get();
  const rs = search(effectiveProfile(s), { cuisine: req.query.cuisine || undefined, query: req.query.q || undefined });
  const featured = [];
  for (const r of rs) {
    const d = menu(effectiveProfile(s), r.id).dishes.map(withPhoto)
      .sort((a,b) => Number(Boolean(b.photo))-Number(Boolean(a.photo)) || b.rating-a.rating || a.eta-b.eta)[0];
    if (d) featured.push({ ...d, restaurant: r.name, cuisine: r.cuisine, restaurant_rating: r.rating });
  }
  if (req.query.cuisine || req.query.q) return res.json(featured);
  const seen = new Set();
  const diverse = featured.filter(d => { if (seen.has(d.cuisine)) return false; seen.add(d.cuisine); return true; });
  res.json(diverse);
});
app.get('/api/menu/:id', (req, res) => {
  const m = menu(effectiveProfile(store.get()), req.params.id);
  res.json({ ...m, dishes: m.dishes.map(withPhoto) });
});
app.post('/api/cart', (req, res) => res.json(mutate(s => {
  const result = add(s, req.body.dish_id, req.body.quantity ?? 1); clearConversation(s); return result;
})));
app.post('/api/cart/quantity', (req, res) => res.json(mutate(s => {
  const result = updateQuantity(s, req.body.dish_id, req.body.quantity); clearConversation(s); return result;
})));
app.post('/api/cart/clear', (_req, res) => res.json(mutate(s => { s.cart = []; s.orderExclusions = []; clearConversation(s); return cartView(s); })));
app.post('/api/preview', (req, res) => res.json(mutate(s => preview(s, req.body.acknowledge_high_total === true))));
app.post('/api/orders', (req, res) => res.json(mutate(s => place(s, req.body.confirmation_id))));
app.get('/api/orders/:id', (req, res) => res.json(track(store.get(), req.params.id)));
app.post('/api/orders/:id/cancel', (req, res) => res.json(mutate(s => cancel(s, req.params.id))));
app.post('/api/chat', async (req, res) => {
  const text = String(req.body.message || '').trim();
  if (!text || text.length > 1000) return res.status(400).json({ error: 'Enter a message of up to 1,000 characters.' });
  const result = mutate(s => ({ ...respond(s, text), address: s.profile.address }));
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' });
  const send = (event, data) => res.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
  send('trace', result.trace);
  let modelText = '';
  if (result.foodQuestion && process.env.GENIE_OLLAMA_MODEL) {
    try {
      const history = store.get().foodHistory || [];
      for await (const chunk of streamFoodAnswer(process.env.GENIE_OLLAMA_MODEL, history, text)) {
        if (res.destroyed) return;
        modelText += chunk; send('chunk', chunk);
      }
      if (modelText) mutate(s => { s.foodHistory = [...(s.foodHistory || []),
        { role:'user', content:text }, { role:'assistant', content:modelText }].slice(-6); });
    } catch (e) {
      console.warn('Local food guide unavailable:', e.message);
    }
  }
  if (!modelText) for (const chunk of result.message.match(/.{1,24}(?:\s|$)|.{1,24}/gu) || []) {
      if (res.destroyed) return;
      send('chunk', chunk);
      await new Promise(resolve => setTimeout(resolve, 18));
  }
  send('done', { cart: result.cart, awaiting: result.awaiting, address: result.address, suggestions: result.suggestions }); res.end();
});
// Local development endpoint. It shares the local workspace with Genie.
app.post('/mcp', async (req, res) => {
  const server = createMcpServer(store);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on('close', () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});
app.all('/mcp', (_req, res) => res.status(405).json({ error: 'Use POST for this stateless endpoint.' }));
app.use((err, _req, res, _next) => {
  if (res.headersSent) return res.end();
  res.status(err.status || 400).json({ error: err.message || 'Request failed.' });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => console.log('Twiggy Genie is available at http://127.0.0.1:' + port));
