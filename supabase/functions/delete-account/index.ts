// Delete my account (App Store Guideline 5.1.1(v)): a signed-in user deletes their own account from the app. Every
// table that holds their data references auth.users with on delete cascade (watchlist, saved views, devices, chats,
// remembered facts, free-message count, plan), so deleting the auth user removes it all. Public "What if" questions
// keep no link to them. The user is taken from their own token only, never from the request body.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { cors, json } from '../_shared/util.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } });
  const { data: who } = await asUser.auth.getUser(token);
  if (!who.user) return json({ error: 'Sign in again, then delete your account.' }, 401);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { error } = await admin.auth.admin.deleteUser(who.user.id);
  if (error) {
    console.error(error);
    return json({ error: 'Could not delete the account. Try again, or email privacy@arctim.no.' }, 500);
  }
  return json({ deleted: true });
});
