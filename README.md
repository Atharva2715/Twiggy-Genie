# Twiggy Genie

A local food-discovery and ordering workspace built from the supplied Twiggy dataset. It includes a responsive dashboard, a conversational ordering interface, a commerce API, and a Streamable HTTP MCP endpoint.

## Run locally

Use Node.js 24 or newer.

~~~sh
npm ci
npm start
~~~

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The first launch creates a SQLite workspace in `data/twiggy.sqlite`. Set `PORT` to change the port and `TWIGGY_DB` to choose a different database path. The special value `:memory:` creates a temporary workspace.

The bundled dataset contains 120 restaurants, 3,000 dishes, and 40 intents across six cities. Source files are in `dataset/twiggy_genie_v1`. Original IDs are preserved. Fonts and food photos are served locally. Photo sources and license links are listed in `public/photos/credits.json` and in the dashboard’s Photography credits dialog. Photos illustrate the dish and may differ from an individual restaurant’s serving. Dishes without a matching photo use the original cuisine illustration.

## Using the dashboard

Choose a city and edit the food profile using the location or avatar controls. Set a diet, allergens, delivery address, and default budget. Saving a profile clears the cart. Optional coordinates improve distance estimates. Without them, the city centre is used.

Browse cuisines and open a menu to add a dish. The cart updates immediately. Review the total and delivery address before placing an order. Totals over ₹2,000 require an additional acknowledgement. Track or cancel eligible orders in My orders.

Genie answers food questions such as “What is biryani?” and “What goes with dosa?” It can suggest compatible meals without changing the cart. Try “Suggest something sweet” or “Suggest a light vegetarian lunch under 300”. Ordering requests such as “something spicy under 300” and “make it two” still use the cart preview and confirmation flow.

The built-in guide covers common dishes and pairings. For broader open-ended food questions, optionally run a local Ollama model and set `GENIE_OLLAMA_MODEL` to its installed model name before starting the app. Genie streams answers from the local Ollama chat endpoint and falls back to the built-in guide when it is unavailable. Catalogue recommendations and ordering continue to use the app’s own rules. See [Ollama’s quickstart](https://docs.ollama.com/quickstart) for local model setup.

## Commerce and MCP

The API lives in `src/server.js`. Catalogue, cart, preview, and lifecycle rules live in `src/commerce.js`. Genie and MCP invoke the same commerce operations. Tool schemas are defined in `src/tools.js`.

The local MCP endpoint is `http://127.0.0.1:3000/mcp` and uses Streamable HTTP. Connect an MCP client that supports this transport to that URL. The integration test in `test/mcp.test.js` demonstrates a client connection, tool discovery, and a preview-to-order flow.

Available tools

- `search_restaurants` filters by city, cuisine, query, price, rating, spice, and ETA.
- `get_menu` returns profile-compatible dishes.
- `add_to_cart`, `update_cart`, `clear_cart`, and `view_cart` manage the cart.
- `preview_order` returns a confirmation ID that expires after five minutes. A changed cart invalidates the preview.
- `place_order` requires the current confirmation ID. The client should show the preview and obtain an explicit yes first.
- `track_order` and `cancel_order` operate on simulated orders.

ETA combines preparation time with a distance-based travel estimate. Order status advances through PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, and DELIVERED over approximately 80 seconds. Cancellation is available while placed or accepted.

## Verification

~~~sh
npm test
npm run eval
~~~

The test suite covers commerce rules, multi-turn behavior, and a real local Streamable HTTP MCP client. The evaluation runs all 40 supplied intents and writes `reports/evaluation.json`.

The recorded run achieved **40/40 task successes**, **0 observed constraint violations**, **9.03 average tool calls**, and **₹0 model cost**. Measured average in-process latency was about **1–2 ms**. Results vary by machine. The evaluator uses fixture-specific checks, accepts an appropriate no-match response when the catalogue lacks the requested item, and simulates confirmation after a preview. It excludes network and streaming time.

## Scope and deployment status

This is a **single local workspace**. Per-user accounts, bearer authentication, the `POST /api/eval/token` contract, and a publicly hosted deployment are unavailable. The local MCP endpoint shares the workspace with the dashboard. Do not expose this application as a multi-user service.

Food checks rely on the supplied catalogue metadata. They cannot establish real-world ingredient handling or cross-contact. Delivery times and order progression are simulated. A production service also needs operational hosting and a validated account and ordering integration.
