import { createClient } from "@supabase/supabase-js";
import { isUuid } from "../../../lib/uuid";

// Called by the story page once it is open, so crawlers and link previews that
// only fetch the page are not counted.
export async function POST(request: Request) {
  const mediaId = await request.text();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!isUuid(mediaId)) return new Response(null, { status: 400 });
  if (!supabaseUrl || !secretKey) return new Response(null, { status: 503 });

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await admin.rpc("add_media_view", { p_media_id: mediaId });

  if (error) {
    console.error("Counting a view failed:", error.message);
    return new Response(null, { status: 502 });
  }

  return new Response(null, { status: 204 });
}
