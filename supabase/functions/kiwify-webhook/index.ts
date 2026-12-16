// =====================================================================
// MINHA ROTINA — recebe os avisos (webhooks) da Kiwify
// Compra aprovada / renovação  -> libera o acesso
// Assinatura cancelada         -> mantém até o fim do período já pago
// Atraso, reembolso, chargeback -> bloqueia
//
// Variáveis que precisam estar configuradas no Supabase (Edge Functions > Secrets):
//   KIWIFY_TOKEN  = o token que a Kiwify mostra ao criar o webhook
//   (SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já vêm prontas no Supabase)
// =====================================================================
import { createClient } from "jsr:@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const TOKEN = Deno.env.get("KIWIFY_TOKEN") ?? "";

// A Kiwify assina cada aviso: ?signature=HMAC-SHA1(corpo, token)
async function assinaturaValida(corpo: string, recebida: string | null) {
  if (!TOKEN || !recebida) return false;
  const chave = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(TOKEN), { name: "HMAC", hash: "SHA-1" }, false, ["sign"],
  );
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(corpo)));
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === recebida.toLowerCase();
}

const dia = (d: Date) => d.toISOString().slice(0, 10);
function somarDias(n: number) { const d = new Date(); d.setDate(d.getDate() + n); return dia(d); }

function descobrirPlano(p: any): "mensal" | "anual" {
  const texto = JSON.stringify([
    p?.Subscription?.plan?.frequency, p?.Subscription?.plan?.name, p?.Product?.product_name,
  ]).toLowerCase();
  return /year|annual|anual|ano/.test(texto) ? "anual" : "mensal";
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const corpo = await req.text();
  const url = new URL(req.url);
  if (!(await assinaturaValida(corpo, url.searchParams.get("signature")))) {
    return new Response("assinatura invalida", { status: 401 });
  }

  let p: any;
  try { p = JSON.parse(corpo); } catch { return new Response("json invalido", { status: 400 }); }

  const email = String(p?.Customer?.email ?? "").trim().toLowerCase();
  if (!email) return new Response("sem e-mail", { status: 200 });

  const evento = String(p?.webhook_event_type ?? "").toLowerCase();
  const statusPedido = String(p?.order_status ?? "").toLowerCase();
  const plano = descobrirPlano(p);
  const proximo = p?.Subscription?.next_payment ? dia(new Date(p.Subscription.next_payment)) : null;
  const validade = proximo ?? somarDias(plano === "anual" ? 366 : 31);

  let status: string | null = null;
  let renova_em: string | null = validade;

  if (["order_refunded", "chargeback"].includes(evento) || ["refunded", "chargedback"].includes(statusPedido)) {
    status = "reembolsada"; renova_em = null;
  } else if (evento === "subscription_late") {
    status = "atrasada";
  } else if (evento === "subscription_canceled") {
    status = "cancelada";
    // mantém a data que já estava salva (acesso até o fim do que foi pago)
    const { data } = await supabase.from("assinaturas").select("renova_em").eq("email", email).maybeSingle();
    renova_em = proximo ?? data?.renova_em ?? null;
  } else if (["order_approved", "subscription_renewed"].includes(evento) || statusPedido === "paid") {
    status = "ativa";
  }

  if (!status) return new Response("evento ignorado: " + evento, { status: 200 });

  const { error } = await supabase.from("assinaturas").upsert({
    email, status, plano, renova_em,
    kiwify_pedido: p?.order_id ?? null,
    kiwify_assinatura: p?.subscription_id ?? p?.Subscription?.id ?? null,
    atualizado: new Date().toISOString(),
  }, { onConflict: "email" });

  if (error) return new Response("erro ao salvar: " + error.message, { status: 500 });
  return new Response("ok: " + email + " -> " + status);
});
