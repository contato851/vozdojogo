import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { applyPayment } from "../_shared/payments.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });

    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return json({ error: "Faça login para continuar." }, 401);

    const currentAccess = async () => {
      const { data, error } = await db.from("access_passes")
        .select("expires_at").eq("user_id", user.id).is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: false }).limit(1);
      if (error) throw error;
      return data[0]?.expires_at ?? null;
    };

    let accessUntil = await currentAccess();

    // Sem acesso, ou na janela de renovação, confere direto no Mercado Pago: a
    // liberação não depende só do aviso automático (webhook) chegar.
    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    const renewal = Date.now() + 30 * 24 * 60 * 60 * 1000;
    let search = !!mpToken && (!accessUntil || new Date(accessUntil).getTime() < renewal);
    if (search) {
      const { data: allowed, error } = await db.rpc("hit_rate_limit", {
        p_user: user.id, p_bucket: "mp-search", p_max: 30, p_window: "1 hour",
      });
      if (error) throw error;
      search = !!allowed;
    }
    if (search) {
      const mpRes = await fetch(
        `https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(user.id)}&sort=date_created&criteria=desc&limit=20`,
        { headers: { Authorization: `Bearer ${mpToken}` } },
      );
      if (mpRes.ok) {
        const { results = [] } = await mpRes.json();
        // Do mais antigo para o mais novo, para estornos prevalecerem.
        for (const payment of [...results].reverse()) {
          if (payment.external_reference === user.id) await applyPayment(db, payment);
        }
        accessUntil = await currentAccess();
      }
    }

    return json({ subscribed: !!accessUntil, access_until: accessUntil });
  } catch (error) {
    console.error("[CHECK-ACCESS]", error);
    return json({ error: "Não foi possível verificar o acesso." }, 500);
  }
});
