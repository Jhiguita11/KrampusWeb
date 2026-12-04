-- El juego ahora llega hasta 1.150 px/s (≈96 m/s) en distancias altas.
-- Se sube el tope del anti-trampa de 57 a 100 m/s de promedio para no rechazar partidas reales muy largas.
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
  if p_metros is null or p_metros < 0 or p_metros > floor(v_seg * 100) + 20 then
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

revoke all on function public.enviar_marca(text, uuid, integer) from public;
grant execute on function public.enviar_marca(text, uuid, integer) to anon, authenticated;
