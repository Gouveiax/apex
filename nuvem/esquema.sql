-- Nuvem do APEX: uma linha por registro do aparelho, só visível para o dono.
create table public.registros (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tabela text not null check (tabela in ('perfil','exercicios','fichas','fichaExercicios','treinos','series','versiculos')),
  id text not null check (length(id) between 1 and 80),
  dados jsonb not null check (jsonb_typeof(dados) = 'object' and pg_column_size(dados) < 200000),
  atualizado_em timestamptz not null,
  versao bigint not null default 0,
  primary key (user_id, tabela, id)
);
create index registros_versao on public.registros (user_id, versao);
create sequence public.registros_versao_seq;

-- Vale a alteração mais recente; a versão ordena o que cada aparelho ainda não baixou.
create function public.carimbar_registro() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  -- Um envio por vez por pessoa: as versões ficam visíveis na mesma ordem em que são numeradas.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if tg_op = 'UPDATE' then

    if new.atualizado_em <= old.atualizado_em then return null; end if;
  end if;
  new.versao := nextval('public.registros_versao_seq');
  return new;
end $$;
create trigger carimbar before insert or update on public.registros for each row execute function public.carimbar_registro();

alter table public.registros enable row level security;
create policy "ler os próprios" on public.registros for select to authenticated using ((select auth.uid()) = user_id);
create policy "criar os próprios" on public.registros for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "mudar os próprios" on public.registros for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "apagar os próprios" on public.registros for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.registros from anon, authenticated;
grant select, insert, update, delete on public.registros to authenticated;
revoke all on sequence public.registros_versao_seq from anon, authenticated;
grant usage on sequence public.registros_versao_seq to authenticated;

-- App pessoal: só cria conta quem está na lista. A lista é preenchida direto no banco, nunca neste arquivo.
create schema privado;
revoke all on schema privado from public, anon, authenticated;
create table privado.emails_permitidos (email text primary key check (email = lower(email)));
create function privado.conferir_cadastro() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from privado.emails_permitidos p where p.email = lower(new.email)) then
    raise exception 'cadastro fechado';
  end if;
  return new;
end $$;
revoke all on function privado.conferir_cadastro() from public, anon, authenticated;
create trigger conferir_cadastro before insert or update of email on auth.users for each row execute function privado.conferir_cadastro();
