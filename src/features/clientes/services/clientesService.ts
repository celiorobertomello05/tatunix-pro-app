import { somenteDigitos } from "../domain/documentos";
import { requireSupabase } from "../../../shared/lib/supabase";

/** Clientes do estúdio (ADMIN e TATUADOR). CPF/RG só pelas RPCs que cifram e registram a leitura. */

export interface Cliente {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  dataNascimento: string | null;
  observacoes: string | null;
  instagram: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
}

export type DadosCliente = Omit<Cliente, "id">;

const COLUNAS =
  "id, nome, telefone, email, data_nascimento, observacoes, instagram, cep, logradouro, numero, complemento, bairro, cidade, estado";

type Bruto = Record<string, string | null> & { id: string; nome: string };

function deBanco(c: Bruto): Cliente {
  return {
    id: c.id,
    nome: c.nome,
    telefone: c.telefone,
    email: c.email,
    dataNascimento: c.data_nascimento,
    observacoes: c.observacoes,
    instagram: c.instagram,
    cep: c.cep,
    logradouro: c.logradouro,
    numero: c.numero,
    complemento: c.complemento,
    bairro: c.bairro,
    cidade: c.cidade,
    estado: c.estado,
  };
}

function paraBanco(d: DadosCliente) {
  const v = (s: string | null) => (s && s.trim() ? s.trim() : null);
  return {
    nome: d.nome.trim(),
    telefone: v(d.telefone),
    email: v(d.email),
    data_nascimento: d.dataNascimento,
    observacoes: v(d.observacoes),
    instagram: v(d.instagram),
    cep: v(d.cep),
    logradouro: v(d.logradouro),
    numero: v(d.numero),
    complemento: v(d.complemento),
    bairro: v(d.bairro),
    cidade: v(d.cidade),
    estado: v(d.estado)?.toUpperCase() ?? null,
  };
}

/** Busca por nome ou telefone; 11 dígitos também procuram pelo CPF (hash, sem decifrar). */
export async function buscarClientes(termo: string): Promise<Cliente[]> {
  const db = requireSupabase();
  const t = termo.trim();
  let consulta = db.from("cliente").select(COLUNAS).eq("ativo", true).order("nome").limit(100);
  if (t) {
    const digitos = somenteDigitos(t);
    const seguro = t.replace(/[%,()*]/g, " ");
    const filtros = [`nome.ilike.%${seguro}%`];
    if (digitos.length >= 4) filtros.push(`telefone.ilike.%${digitos.slice(-4)}%`);
    if (digitos.length === 11) {
      const { data: ids, error } = await db.rpc("cliente_buscar_por_cpf", { p_cpf: digitos });
      if (error) throw error;
      const lista = (ids as string[] | null) ?? [];
      if (lista.length) filtros.push(`id.in.(${lista.join(",")})`);
    }
    consulta = consulta.or(filtros.join(","));
  }
  const { data, error } = await consulta;
  if (error) throw error;
  return ((data ?? []) as Bruto[]).map(deBanco);
}

export async function salvarCliente(id: string | null, dados: DadosCliente): Promise<string> {
  const db = requireSupabase();
  if (id) {
    const { error } = await db.from("cliente").update(paraBanco(dados)).eq("id", id);
    if (error) throw error;
    return id;
  }
  const { data, error } = await db.from("cliente").insert(paraBanco(dados)).select("id").single();
  if (error) throw error;
  return data.id as string;
}

/** Grava CPF e RG cifrados (vazio apaga). */
export async function definirDocumentos(id: string, cpf: string, rg: string) {
  const { error } = await requireSupabase().rpc("cliente_definir_documentos", {
    p_cliente_id: id,
    p_cpf: cpf.trim() || null,
    p_rg: rg.trim() || null,
  });
  if (error) throw error;
}

/** Lê CPF e RG decifrados (a leitura fica registrada no log de auditoria). */
export async function verDocumentos(id: string): Promise<{ cpf: string | null; rg: string | null }> {
  const { data, error } = await requireSupabase().rpc("cliente_documentos", { p_cliente_id: id });
  if (error) throw error;
  const linha = ((data as { cpf: string | null; rg: string | null }[] | null) ?? [])[0];
  return { cpf: linha?.cpf ?? null, rg: linha?.rg ?? null };
}

/** Exclusão a pedido do titular (LGPD): anonimiza; o histórico fica como "Cliente removido". */
export async function excluirCliente(id: string) {
  const { error } = await requireSupabase().rpc("cliente_excluir", { p_cliente_id: id });
  if (error) throw error;
}
