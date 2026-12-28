import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { applyPayment, hasValidSignature } from "../_shared/payments.ts";

// Aviso de pagamento do Mercado Pago. Duas proteções: a assinatura precisa
// conferir, e o pagamento é consultado na API com a nossa chave (o corpo
// recebido não é usado como prova de nada).
Deno.serve(async (req) => {
  try {
    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    const secret = Deno.env.get("MERCADOPAGO_WEBHOOK_SECRET");
    if (!mpToken || !secret) throw new Error("Mercado Pago secrets are not set");

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const type = body.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
    const paymentId = String(body.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");

    if (!(await hasValidSignature(req.headers, url.searchParams.get("data.id") ?? "", secret))) {
      return new Response("invalid signature", { status: 401 });
    }

    // Só dígitos: o valor entra no endereço da consulta.
    if (type === "payment" && /^\d{1,20}$/.test(paymentId)) {
      const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
        headers: { Authorization: `Bearer ${mpToken}` },
      });
      if (mpRes.ok) {
        const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
          auth: { persistSession: false },
        });
        const result = await applyPayment(db, await mpRes.json());
        console.log("[WEBHOOK] payment", paymentId, result);
      } else if (mpRes.status !== 404) {
        throw new Error(`Mercado Pago ${mpRes.status}`);
      }
    }

    return new Response("ok");
  } catch (error) {
    console.error("[WEBHOOK]", error);
    return new Response("error", { status: 500 });
  }
});
