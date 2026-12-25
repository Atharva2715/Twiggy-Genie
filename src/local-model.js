// Optional local Ollama integration for open-ended food questions.
export async function* streamFoodAnswer(model, history, question) {
  const response = await fetch('http://127.0.0.1:11434/api/chat', {
    method:'POST', headers:{ 'Content-Type':'application/json' },
    body:JSON.stringify({
      model, stream:true,
      messages:[
        { role:'system', content:'You are Twiggy Genie, a concise, friendly food guide. Answer food, cooking, ingredient and pairing questions. Explain uncertainty about recipes and allergens. Never claim to have placed or changed an order. For non-food questions, explain that you help with food.' },
        ...history.slice(-6), { role:'user', content:question }
      ]
    }),
    signal:AbortSignal.timeout(60000)
  });
  if (!response.ok || !response.body) throw new Error('Local model is unavailable.');
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream:true });
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0,end); buffer = buffer.slice(end+1);
      if (!line.trim()) continue;
      const part = JSON.parse(line);
      if (part.error) throw new Error(part.error);
      if (part.message?.content) yield part.message.content;
    }
  }
}
