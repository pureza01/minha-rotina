# Ligar Supabase + Kiwify no Minha Rotina

## 1. Criar as tabelas (Supabase)
1. Supabase > projeto **minha-rotina** > **SQL Editor** > **New query**.
2. Cole tudo de `supabase/tabelas.sql` e clique **Run**.
3. Confira em **Table Editor**: devem aparecer `assinaturas` e `dados`, com o cadeado (RLS) ligado.

## 2. Login por código no e-mail (Supabase)
1. **Authentication > Sign In / Providers > Email**: deixe ligado.
2. **Authentication > Emails > Magic Link**: troque o texto para mostrar o código `{{ .Token }}` (6 números).
3. **Authentication > URL Configuration**: em *Site URL* coloque o endereço do app (ex.: `https://app.seudominio.com.br`).

## 3. Publicar a função da Kiwify (Supabase)
1. **Edge Functions > Deploy a new function > Via Editor**, nome: `kiwify-webhook`.
2. Cole o código de `supabase/functions/kiwify-webhook/index.ts` e faça o deploy.
3. Nas configurações da função, **desligue "Enforce JWT verification"** (a Kiwify não manda login do Supabase; a segurança é a assinatura da Kiwify).
4. Copie o endereço da função: `https://ikchdltrocuqfqbvgjob.supabase.co/functions/v1/kiwify-webhook`

## 4. Kiwify
1. Criar o produto **Minha Rotina** como **assinatura**, com dois planos: **Mensal R$ 24,90** e **Anual R$ 199**.
2. **Apps > Webhooks > Criar webhook**: cole o endereço da função, escolha o produto e marque os eventos:
   compra aprovada, assinatura renovada, assinatura cancelada, assinatura atrasada, reembolso, chargeback.
3. Copie o **token** que a Kiwify mostra.
4. De volta ao Supabase: **Edge Functions > Secrets** > adicionar `KIWIFY_TOKEN` = esse token.
5. Pegar os links de checkout do mensal e do anual.

## 5. Colocar os links e ligar o login (código)
- `index.html`: preencher `LINKS_PAGAR` (mensal, anual, planos, gerenciar) e trocar `LOGIN_ATIVO` para `true`.
- `landing/index.html`: preencher `LINKS` (mensal e anual).
- `sw.js`: subir a `VERSAO` (ex.: `rotina-v13`) para os celulares baixarem a versão nova.

## 6. Teste
Comprar com o próprio e-mail > entrar no app com o mesmo e-mail > ver liberar.
Reembolsar > clicar em "conferir de novo" > ver bloquear.
