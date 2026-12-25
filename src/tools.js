import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { invoke } from './commerce.js';

const str = z.string();
const number = z.number();
const restaurant = z.object({
  id: str, name: str, city: str, cuisine: str, description: str, lat: number, lng: number,
  rating: number, open_hours: str, is_open: z.boolean(), price_band: number
});
const dish = z.object({
  id: str, restaurant_id: str, name: str, veg_type: str, jain_friendly: z.boolean(),
  spice_level: number, allergens: z.array(str), price: number, prep_minutes: number, rating: number,
  eta: number.optional(), quantity: number.optional(), restaurant: str.optional(), line_total: number.optional()
});
const cart = z.object({ items: z.array(dish), subtotal: number });
const order = z.object({
  id: str, created_at: number, items: z.array(dish), total: number, address: str, cancelled: z.boolean(), status: str
});
export const definitions = {
  search_restaurants: {
    description: 'Find open restaurants with dishes matching the current dietary profile and optional filters.',
    input: z.object({ city: str.optional(), cuisine: str.optional(), query: str.optional(), max_price: number.positive().optional(),
      min_rating: number.min(0).max(5).optional(), max_eta: number.positive().optional(), spice_min: number.min(1).max(5).optional(), include_closed: z.boolean().optional() }),
    output: z.object({ restaurants: z.array(restaurant.extend({ dish_count: number, min_price: number.nullable(), eta: number.nullable() })) })
  },
  get_menu: { description: 'Get profile-compatible dishes and delivery estimates for a restaurant.',
    input: z.object({ restaurant_id: str }), output: z.object({ restaurant, dishes: z.array(dish) }) },
  add_to_cart: { description: 'Add a dish after checking diet, allergens and restaurant availability.',
    input: z.object({ dish_id: str, quantity: z.number().int().min(1).max(20).optional() }), output: cart },
  update_cart: { description: 'Set an existing cart item quantity. Use zero to remove it.',
    input: z.object({ dish_id: str, quantity: z.number().int().min(0).max(20) }), output: cart },
  clear_cart: { description: 'Remove all items from the cart when the user requests it.', input: z.object({}), output: cart },
  view_cart: { description: 'View current items and subtotal.', input: z.object({}), output: cart },
  preview_order: { description: 'Show this preview to the user and wait for an explicit yes before placing. Ask again for totals above ₹2,000.',
    input: z.object({ acknowledge_high_total: z.boolean().optional() }),
    output: cart.extend({ confirmation_id: str, expires_at: number, address: str }) },
  place_order: { description: 'Place only after the user explicitly confirms the latest preview.',
    input: z.object({ confirmation_id: str }), output: order },
  track_order: { description: 'Get the current simulated order status.', input: z.object({ order_id: str }), output: order },
  cancel_order: { description: 'Cancel an order while it is placed or accepted.', input: z.object({ order_id: str }), output: order }
};
export function createMcpServer(store) {
  const server = new McpServer({ name: 'twiggy-commerce-local', version: '1.0.0' });
  for (const [name, def] of Object.entries(definitions)) {
    server.registerTool(name, { description: def.description, inputSchema: def.input.shape, outputSchema: def.output.shape }, async args => {
      try {
        const state = store.get();
        const result = invoke(state, name, args);
        store.put(state);
        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
      } catch (e) {
        return { isError: true, content: [{ type: 'text', text: e.message }] };
      }
    });
  }
  return server;
}
