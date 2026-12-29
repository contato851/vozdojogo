import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { PRICE_BRL } from "../_shared/payments.ts";

// Data no formato que o Mercado Pago espera, no horário de Brasília.
const mpDate = (ms: number) => new Date(ms - 3 * 60 * 60 * 1000).toISOString().replace("Z", "-03:00");
const PIX_MINUTES = 60;

// Endereço fixo: nunca confiar no cabeçalho Origin para montar o retorno do pagamento.
const SITE_URL = "https://www.vozdojogo.app.br";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  try {
    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const db = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });

    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: { user } } = await db.auth.getUser(token);
    if (!user?.email) return json({ error: "Faça login para continuar." }, 401);

    const { data: allowed, error: limitError } = await db.rpc("hit_rate_limit", {
      p_user: user.id, p_bucket: "create-payment", p_max: 10, p_window: "1 hour",
    });
    if (limitError) throw limitError;
    if (!allowed) return json({ error: "Muitas tentativas. Aguarde alguns minutos." }, 429);

    // Evita pagamento em dobro: renovação só nos últimos 30 dias.
    const limit = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: active, error: activeError } = await db.from("access_passes")
      .select("expires_at").eq("user_id", user.id).is("revoked_at", null)
      .gt("expires_at", limit).limit(1);
    if (activeError) throw activeError;
    if (active.length > 0) return json({ error: "Seu acesso já está ativo." }, 409);

    const { method } = await req.json().catch(() => ({}));

    // Pix: o QR Code aparece no próprio site, que confirma o pagamento sozinho.
    if (method === "pix") {
      const expires = Date.now() + PIX_MINUTES * 60 * 1000;
      const pixRes = await fetch("https://api.mercadopago.com/v1/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          transaction_amount: PRICE_BRL,
          description: "Voz do Jogo - acesso por 1 ano",
          payment_method_id: "pix",
          payer: { email: user.email },
          external_reference: user.id,
          date_of_expiration: mpDate(expires),
        }),
      });
      if (!pixRes.ok) {
        console.error("[CREATE-PAYMENT] Pix", pixRes.status, await pixRes.text());
        throw new Error("Mercado Pago error");
      }
      const data = (await pixRes.json()).point_of_interaction?.transaction_data;
      if (!data?.qr_code) throw new Error("Pix sem QR Code");
      return json({
        pix: { code: data.qr_code, image: data.qr_code_base64, expires_at: new Date(expires).toISOString() },
      });
    }

    const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{
          id: "acesso-anual",
          title: "Voz do Jogo - acesso por 1 ano",
          quantity: 1,
          unit_price: PRICE_BRL,
          currency_id: "BRL",
        }],
        payer: { email: user.email },
        external_reference: user.id,
        back_urls: {
          success: `${SITE_URL}/escalacao?pagamento=ok`,
          pending: `${SITE_URL}/escalacao?pagamento=pendente`,
          failure: `${SITE_URL}/escalacao?pagamento=falhou`,
        },
        auto_return: "approved",
        statement_descriptor: "VOZDOJOGO",
      }),
    });

    if (!mpRes.ok) {
      console.error("[CREATE-PAYMENT] Mercado Pago", mpRes.status, await mpRes.text());
      throw new Error("Mercado Pago error");
    }
    const preference = await mpRes.json();
    return json({ url: preference.init_point });
  } catch (error) {
    console.error("[CREATE-PAYMENT]", error);
    // Detalhes ficam no log; o navegador recebe uma mensagem genérica.
    return json({ error: "Não foi possível iniciar o pagamento. Tente novamente." }, 500);
  }
});
