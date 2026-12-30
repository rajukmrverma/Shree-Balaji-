// OPTIONAL: new donation/message par Telegram alert. Edge Function name: telegram-notify
// Secrets: BOT_TOKEN, CHAT_ID, HOOK_SECRET
Deno.serve(async (req) => {
  if (req.headers.get('x-hook-secret') !== Deno.env.get('HOOK_SECRET')) return new Response('no', { status: 401 });
  const { record } = await req.json();
  const res = await fetch(`https://api.telegram.org/bot${Deno.env.get('BOT_TOKEN')}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: Deno.env.get('CHAT_ID'), text: `SHREE BALA JI CHARITY: ${record.title}` }),
  });
  return new Response(res.ok ? 'ok' : 'telegram error', { status: res.ok ? 200 : 502 });
});
