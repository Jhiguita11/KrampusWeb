-- Ranking del modo Infinito de "¡Corre! Krampus".
-- Correr en Supabase → SQL Editor (proyecto krampus-web). Se puede correr una sola vez.
--
-- Privacidad: en el ranking solo se publica un APODO y los metros, nunca el correo, y solo si la
-- persona marcó la casilla de publicarlo. Sin esa casilla no se guarda ninguna marca.
-- Anti-trampa: cada partida se abre en el servidor (iniciar_partida); al enviarla, la marca no puede
-- superar lo que se puede correr en el tiempo real transcurrido (máx. ~57 m/s en el juego).

-- 1. Apodo y permiso para el ranking ---------------------------------------
alter table private.registros
  add column apodo extensions.citext unique,
  add column acepta_ranking boolean not null default false,
  add column ranking_at timestamptz;
alter table private.registros add constraint apodo_formato
  check (apodo is null or apodo::text ~ '^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_ .-]{3,16}$');

-- 2. Llaves de cada navegador: al canjear el código se entrega una llave secreta;
--    se guarda solo su hash. Es lo que prueba que la marca es de ese correo.
create table private.tokens (
  hash text primary key,
  registro_id bigint not null references private.registros(id) on delete cascade,
  creado timestamptz not null default now()
);

-- 3. Partidas abiertas (se borran solas al día) y mejor marca por persona
create table private.partidas (
  id uuid primary key default gen_random_uuid(),
  registro_id bigint not null references private.registros(id) on delete cascade,
  inicio timestamptz not null default now(),
  enviada boolean not null default false
);
create index partidas_registro_inicio on private.partidas (registro_id, inicio);

create table private.marcas (
  registro_id bigint primary key references private.registros(id) on delete cascade,
  metros integer not null check (metros >= 0),
  logrado timestamptz not null default now()
);

alter table private.tokens enable row level security;
alter table private.partidas enable row level security;
alter table private.marcas enable row level security;

create or replace function private.registro_de_token(p_token text)
returns bigint language sql stable security definer set search_path = '' as $$
  select registro_id from private.tokens
   where hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

-- 4. Canjear el código ahora también entrega la llave del navegador -----------
create or replace function public.canjear_codigo(p_codigo text, p_email text, p_acepta boolean, p_promos boolean)
returns json language plpgsql security definer set search_path = '' as $$
declare
  r text;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_ver text;
  v_id bigint;
  v_token text;
begin
  if p_acepta is distinct from true then
    return json_build_object('ok', false, 'error', 'consentimiento');
  end if;
  if length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return json_build_object('ok', false, 'error', 'email');
  end if;
  r := private.comprobar_codigo(p_codigo);
  if r <> 'ok' then
    return json_build_object('ok', false, 'error', r);
  end if;

  select valor into v_ver from private.ajustes where clave = 'version_politica';

  insert into private.registros (email, acepta_privacidad, acepta_promos, version_politica, promos_at)
  values (v_email, true, coalesce(p_promos, false), v_ver, case when p_promos then now() end)
  on conflict (email) do update set
    entradas = private.registros.entradas + 1,
    ultima_entrada = now(),
    version_politica = excluded.version_politica,
    consentimiento_at = now(),
    acepta_promos = private.registros.acepta_promos or excluded.acepta_promos,
    promos_at = case when excluded.acepta_promos and not private.registros.acepta_promos then now()
                     else private.registros.promos_at end
  returning id into v_id;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into private.tokens (hash, registro_id)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_id);

  return json_build_object('ok', true, 'token', v_token);
end; $$;

-- 5. Empezar una partida del modo Infinito ----------------------------------
create or replace function public.iniciar_partida(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_n int; v_partida uuid;
begin
  v_id := private.registro_de_token(p_token);
  if v_id is null then return json_build_object('ok', false, 'error', 'token'); end if;
  delete from private.partidas where inicio < now() - interval '1 day';
  select count(*) into v_n from private.partidas where registro_id = v_id and inicio > now() - interval '1 hour';
  if v_n >= 120 then return json_build_object('ok', false, 'error', 'limite'); end if;
  insert into private.partidas (registro_id) values (v_id) returning id into v_partida;
  return json_build_object('ok', true, 'partida', v_partida);
end; $$;

-- 6. Elegir apodo y aceptar (o retirar) la publicación en el ranking ----------
create or replace function public.configurar_ranking(p_token text, p_apodo text, p_publicar boolean)
returns json language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_apodo text := nullif(trim(regexp_replace(coalesce(p_apodo, ''), '\s+', ' ', 'g')), '');
begin
  v_id := private.registro_de_token(p_token);
  if v_id is null then return json_build_object('ok', false, 'error', 'token'); end if;

  if p_publicar is not true then
    -- retirarse: deja de aparecer y se borra su marca
    update private.registros set acepta_ranking = false, ranking_at = null, apodo = null where id = v_id;
    delete from private.marcas where registro_id = v_id;
    return json_build_object('ok', true, 'publicado', false);
  end if;

  if v_apodo is null or v_apodo !~ '^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_ .-]{3,16}$' then
    return json_build_object('ok', false, 'error', 'apodo');
  end if;
  begin
    update private.registros set apodo = v_apodo, acepta_ranking = true, ranking_at = now() where id = v_id;
  exception when unique_violation then
    return json_build_object('ok', false, 'error', 'apodo_ocupado');
  end;
  return json_build_object('ok', true, 'publicado', true, 'apodo', v_apodo);
end; $$;

-- 7. Enviar la marca de una partida -----------------------------------------
create or replace function public.enviar_marca(p_token text, p_partida uuid, p_metros integer)
returns json language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint; v_inicio timestamptz; v_seg numeric; v_publica boolean; v_mejor int; v_puesto int;
begin
  v_id := private.registro_de_token(p_token);
  if v_id is null then return json_build_object('ok', false, 'error', 'token'); end if;
  select acepta_ranking into v_publica from private.registros where id = v_id;
  if not v_publica then return json_build_object('ok', false, 'error', 'sin_ranking'); end if;

  update private.partidas set enviada = true
   where id = p_partida and registro_id = v_id and not enviada
   returning inicio into v_inicio;
  if v_inicio is null then return json_build_object('ok', false, 'error', 'partida'); end if;

  v_seg := extract(epoch from now() - v_inicio);
  if p_metros is null or p_metros < 0 or p_metros > floor(v_seg * 57) + 20 then
    return json_build_object('ok', false, 'error', 'invalida');
  end if;

  insert into private.marcas (registro_id, metros) values (v_id, p_metros)
  on conflict (registro_id) do update set
    metros = greatest(private.marcas.metros, excluded.metros),
    logrado = case when excluded.metros > private.marcas.metros then now() else private.marcas.logrado end;

  select m.metros into v_mejor from private.marcas m where m.registro_id = v_id;
  select count(*) + 1 into v_puesto
    from private.marcas m join private.registros r on r.id = m.registro_id
   where r.acepta_ranking and r.apodo is not null and m.metros > v_mejor;

  return json_build_object('ok', true, 'mejor', v_mejor, 'puesto', v_puesto, 'nuevo', p_metros >= v_mejor);
end; $$;

-- 8. Ver el ranking (público: solo apodo y metros) y la marca propia ----------
create or replace function public.ver_ranking()
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'top', coalesce((
      select json_agg(json_build_object('apodo', apodo, 'metros', metros) order by metros desc, logrado)
        from (select r.apodo::text as apodo, m.metros, m.logrado
                from private.marcas m join private.registros r on r.id = m.registro_id
               where r.acepta_ranking and r.apodo is not null
               order by m.metros desc, m.logrado limit 10) t), '[]'::json),
    'total', (select count(*) from private.marcas m join private.registros r on r.id = m.registro_id
               where r.acepta_ranking and r.apodo is not null));
$$;

create or replace function public.mi_ranking(p_token text)
returns json language plpgsql stable security definer set search_path = '' as $$
declare v_id bigint; v_apodo text; v_pub boolean; v_metros int; v_puesto int;
begin
  v_id := private.registro_de_token(p_token);
  if v_id is null then return json_build_object('ok', false, 'error', 'token'); end if;
  select apodo::text, acepta_ranking into v_apodo, v_pub from private.registros where id = v_id;
  select metros into v_metros from private.marcas where registro_id = v_id;
  if v_metros is not null then
    select count(*) + 1 into v_puesto
      from private.marcas m join private.registros r on r.id = m.registro_id
     where r.acepta_ranking and r.apodo is not null and m.metros > v_metros;
  end if;
  return json_build_object('ok', true, 'apodo', v_apodo, 'publicado', v_pub, 'metros', v_metros, 'puesto', v_puesto);
end; $$;

-- 9. Moderación (solo desde el panel): sacar del ranking un apodo ofensivo
create or replace function private.ocultar_del_ranking(p_apodo text)
returns integer language sql security definer set search_path = '' as $$
  with u as (update private.registros set acepta_ranking = false, apodo = null, ranking_at = null
             where apodo = p_apodo::extensions.citext returning id),
       d as (delete from private.marcas where registro_id in (select id from u) returning 1)
  select count(*)::int from u;
$$;

-- Permisos: la página solo llama a las funciones públicas
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.canjear_codigo(text, text, boolean, boolean) from public;
revoke all on function public.iniciar_partida(text) from public;
revoke all on function public.configurar_ranking(text, text, boolean) from public;
revoke all on function public.enviar_marca(text, uuid, integer) from public;
revoke all on function public.ver_ranking() from public;
revoke all on function public.mi_ranking(text) from public;
grant execute on function public.canjear_codigo(text, text, boolean, boolean) to anon, authenticated;
grant execute on function public.iniciar_partida(text) to anon, authenticated;
grant execute on function public.configurar_ranking(text, text, boolean) to anon, authenticated;
grant execute on function public.enviar_marca(text, uuid, integer) to anon, authenticated;
grant execute on function public.ver_ranking() to anon, authenticated;
grant execute on function public.mi_ranking(text) to anon, authenticated;
