// send-push: delivers queued notifications through the Expo push service (Phase 5, decision D11).
//
// Called by the database when notifications are queued (private.dispatch_push) and every minute by
// pg_cron. Runs with the service role: it reads the queue and device tokens, sends in batches of
// 100, marks rows sent, and removes tokens Expo reports as no longer registered.
// POST { "dryRun": true } returns the messages it would send without sending or marking anything.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface QueueRow { id: number; profile_id: string; title: string; body: string; data: Record<string, unknown> }
interface Ticket { status: 'ok' | 'error'; message?: string; details?: { error?: string } }

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const { dryRun = false } = await request.json().catch(() => ({}));
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const { data: queue, error } = await db.from('notification_queue').select('id, profile_id, title, body, data').is('sent_at', null).order('created_at').limit(500);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const rows = (queue ?? []) as QueueRow[];
  if (!rows.length) return Response.json({ queued: 0, sent: 0 });

  const { data: tokenRows } = await db.from('device_tokens').select('profile_id, expo_push_token').in('profile_id', [...new Set(rows.map((row) => row.profile_id))]);
  const tokensOf = new Map<string, string[]>();
  (tokenRows ?? []).forEach((row) => tokensOf.set(row.profile_id, [...(tokensOf.get(row.profile_id) ?? []), row.expo_push_token]));

  const messages = rows.flatMap((row) => (tokensOf.get(row.profile_id) ?? []).map((token) => ({
    rowId: row.id, to: token, title: row.title, body: row.body, data: row.data, sound: 'default', channelId: 'academy',
  })));
  if (dryRun) return Response.json({ queued: rows.length, messages: messages.map(({ rowId: _rowId, ...message }) => message) });

  const failedRows = new Map<number, string>();
  const staleTokens = new Set<string>();
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  for (let start = 0; start < messages.length; start += 100) {
    const batch = messages.slice(start, start + 100);
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        body: JSON.stringify(batch.map(({ rowId: _rowId, ...message }) => message)),
      });
      const tickets = ((await response.json()).data ?? []) as Ticket[];
      tickets.forEach((ticket, index) => {
        if (ticket.status === 'ok') return;
        const message = batch[index];
        if (ticket.details?.error === 'DeviceNotRegistered') staleTokens.add(message.to);
        else failedRows.set(message.rowId, ticket.message ?? 'Push failed');
      });
    } catch (sendError) {
      batch.forEach((message) => failedRows.set(message.rowId, String(sendError)));
    }
  }

  if (staleTokens.size) await db.from('device_tokens').delete().in('expo_push_token', [...staleTokens]);
  const now = new Date().toISOString();
  // Rows without a registered phone are closed too: the message stays visible in the app's Updates.
  await Promise.all(rows.map((row) => db.from('notification_queue').update({
    sent_at: now, error: failedRows.get(row.id) ?? (tokensOf.has(row.profile_id) ? null : 'No registered device'),
  }).eq('id', row.id)));
  return Response.json({ queued: rows.length, sent: messages.length - failedRows.size, failed: failedRows.size, staleTokens: staleTokens.size });
});
