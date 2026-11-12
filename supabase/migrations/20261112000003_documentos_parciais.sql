-- =============================================================================
-- Tatunix Pro — documentos do cliente: nulo mantém o valor atual, texto vazio apaga.
-- Assim a ficha pode trocar só o CPF sem perder o RG (e vice-versa).
-- =============================================================================
create or replace function public.cliente_definir_documentos(p_cliente_id uuid, p_cpf text, p_rg text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estudio uuid;
begin
  select c.estudio_id into v_estudio from public.cliente c where c.id = p_cliente_id and c.ativo;
  if v_estudio is null or not private.eh_do_estudio(v_estudio) then
    raise exception 'REGRA: cliente não encontrado.' using errcode = 'P0002';
  end if;
  if p_cpf is not null and length(regexp_replace(p_cpf, '\D', '', 'g')) not in (0, 11) then
    raise exception 'REGRA: CPF deve ter 11 dígitos.' using errcode = '22023';
  end if;
  if p_rg is not null and length(p_rg) > 20 then
    raise exception 'REGRA: RG muito longo.' using errcode = '22023';
  end if;
  update public.cliente
     set cpf_cifrado = case when p_cpf is null then cpf_cifrado else private.cifrar(p_cpf) end,
         cpf_hash    = case when p_cpf is null then cpf_hash else private.hash_documento(p_cpf) end,
         rg_cifrado  = case when p_rg is null then rg_cifrado else private.cifrar(p_rg) end
   where id = p_cliente_id;
end;
$$;
