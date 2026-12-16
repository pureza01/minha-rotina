-- =====================================================================
-- MINHA ROTINA — tabelas do Supabase
-- Cole tudo isto em: Supabase > SQL Editor > New query > Run
-- Pode rodar mais de uma vez sem problema.
-- =====================================================================

-- 1) ASSINATURAS: quem pagou na Kiwify.
--    Fica ligada pelo E-MAIL, porque a pessoa pode comprar antes de criar a conta no app.
create table if not exists public.assinaturas (
  email       text primary key,
  status      text not null default 'nenhuma',  -- ativa | cancelada | atrasada | reembolsada
  plano       text,                              -- mensal | anual
  renova_em   date,                              -- até quando o acesso vale
  kiwify_pedido text,
  kiwify_assinatura text,
  atualizado  timestamptz not null default now()
);

alter table public.assinaturas enable row level security;

-- Cada pessoa logada só consegue LER a própria assinatura (pelo e-mail do login).
-- Ninguém consegue escrever pelo app: só a função da Kiwify (que usa a chave secreta).
drop policy if exists "ver a propria assinatura" on public.assinaturas;
create policy "ver a propria assinatura" on public.assinaturas
  for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));


-- 2) DADOS: os hábitos, tarefas, metas etc. de cada pessoa (uma linha por pessoa).
create table if not exists public.dados (
  user_id     uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  conteudo    jsonb not null default '{}'::jsonb,
  atualizado  timestamptz not null default now()
);

alter table public.dados enable row level security;

-- Cada pessoa só vê, cria e muda a PRÓPRIA linha.
drop policy if exists "ver os proprios dados" on public.dados;
create policy "ver os proprios dados" on public.dados
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "criar os proprios dados" on public.dados;
create policy "criar os proprios dados" on public.dados
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "mudar os proprios dados" on public.dados;
create policy "mudar os proprios dados" on public.dados
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
