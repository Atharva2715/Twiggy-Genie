import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

test('Streamable HTTP client lists and calls commerce tools', async () => {
  const child = spawn(process.execPath, ['src/server.js'], { env:{ ...process.env, PORT:'31763', TWIGGY_DB:':memory:' }, stdio:['ignore','pipe','pipe'] });
  let client;
  try {
    await new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(new Error('Server startup timed out')), 12000);
      child.stdout.on('data', b => { if (String(b).includes('Twiggy Genie is available')) { clearTimeout(timer); resolve(); } });
      child.on('exit', code => { clearTimeout(timer); reject(new Error('Server exited ' + code)); });
    });
    client = new Client({ name:'twiggy-test-client', version:'1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL('http://127.0.0.1:31763/mcp')));
    const list = await client.listTools();
    for (const name of ['search_restaurants','get_menu','add_to_cart','view_cart','preview_order','place_order','track_order','cancel_order'])
      assert.ok(list.tools.some(t => t.name === name));
    const result = await client.callTool({ name:'get_menu', arguments:{ restaurant_id:'R001' } });
    assert.equal(result.structuredContent.restaurant.id, 'R001');
    const dish = result.structuredContent.dishes[0];
    const added = await client.callTool({ name:'add_to_cart', arguments:{ dish_id:dish.id } });
    assert.equal(added.structuredContent.items[0].id, dish.id);
    const p = await client.callTool({ name:'preview_order', arguments:{} });
    const o = await client.callTool({ name:'place_order', arguments:{ confirmation_id:p.structuredContent.confirmation_id } });
    assert.equal(o.structuredContent.status, 'PLACED');
  } finally { if (client) await client.close(); child.kill(); }
});
