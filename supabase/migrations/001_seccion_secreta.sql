-- YA APLICADA en el proyecto krampus-web (2026-12-03). Se guarda como registro.
-- El código real NO va en este archivo (el repositorio es público): se cambia en el panel con
--   update private.ajustes set valor = 'CODIGO-REAL' where clave = 'codigo';

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create extension if not exists citext with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create table private.ajustes (
  clave text primary key,
  valor text not null
);
insert into private.ajustes (clave, valor) values
  ('codigo', 'CAMBIAR-EN-EL-PANEL'),
  ('version_politica', '2026-12-03-provisional');

create table private.registros (
  id bigint generated always as identity primary key,
  email extensions.citext not null unique,
  acepta_privacidad boolean not null check (acepta_privacidad),
  acepta_promos boolean not null default false,
  version_politica text not null,
  consentimiento_at timestamptz not null default now(),
  promos_at timestamptz,
  primera_entrada timestamptz not null default now(),
  ultima_entrada timestamptz not null default now(),
  entradas integer not null default 1
);

create table private.intentos (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  ok boolean not null,
  at timestamptz not null default now()
);
create index intentos_ip_at on private.intentos (ip_hash, at);

alter table private.ajustes enable row level security;
alter table private.registros enable row level security;
alter table private.intentos enable row level security;

create or replace function private.comprobar_codigo(p_codigo text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_ip text; v_hash text; v_fallos int; v_ok boolean;
begin
  delete from private.intentos where at < now() - interval '24 hours';
  v_ip := coalesce(split_part(current_setting('request.headers', true)::json->>'x-forwarded-for', ',', 1), 'desconocida');
  v_hash := encode(extensions.digest(v_ip || ':krampus', 'sha256'), 'hex');
  select count(*) into v_fallos from private.intentos
   where ip_hash = v_hash and not ok and at > now() - interval '15 minutes';
  if v_fallos >= 8 then return 'bloqueado'; end if;
  select upper(trim(coalesce(p_codigo, ''))) = upper(valor) into v_ok from private.ajustes where clave = 'codigo';
  insert into private.intentos (ip_hash, ok) values (v_hash, coalesce(v_ok, false));
  return case when v_ok then 'ok' else 'incorrecto' end;
end; $$;

create or replace function public.verificar_codigo(p_codigo text)
returns json language plpgsql security definer set search_path = '' as $$
declare r text;
begin
  r := private.comprobar_codigo(p_codigo);
  return json_build_object('ok', r = 'ok', 'error', case when r = 'ok' then null else r end);
end; $$;

-- (canjear_codigo se reemplaza en 002_ranking.sql)

create or replace function private.borrar_datos(p_email text)
returns integer language sql security definer set search_path = '' as $$
  with d as (delete from private.registros where email = lower(trim(p_email)) returning 1)
  select count(*)::int from d;
$$;

create or replace function private.baja_promos(p_email text)
returns integer language sql security definer set search_path = '' as $$
  with u as (update private.registros set acepta_promos = false, promos_at = null
             where email = lower(trim(p_email)) returning 1)
  select count(*)::int from u;
$$;

create or replace view private.resumen as
select count(*) as personas, coalesce(sum(entradas), 0) as entradas_totales,
       count(*) filter (where acepta_promos) as aceptan_promos, max(ultima_entrada) as ultima_entrada
  from private.registros;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.verificar_codigo(text) from public;
grant execute on function public.verificar_codigo(text) to anon, authenticated;
