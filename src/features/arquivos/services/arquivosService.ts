import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { requireSupabase } from "../../../shared/lib/supabase";

/**
 * Anexos e foto de perfil no Supabase Storage (buckets privados), nome UUID.
 * Regras de tipo e tamanho em src/domain/arquivos.ts. Abrir/baixar só por URL assinada temporária.
 */

import {
  EXTENSAO,
  LIMITE_ANEXO,
  LIMITE_FOTO,
  TIPOS_ANEXO,
  TIPOS_FOTO,
  problemaNoArquivo,
  tipoPorNome,
} from "../domain/arquivos";
import type { ArquivoEscolhido } from "../domain/arquivos";

/** Abre a galeria (só imagens). Nulo se o usuário desistir. */
export async function escolherImagem(): Promise<ArquivoEscolhido | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.85 });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  const nome = a.fileName ?? `imagem.${(a.mimeType ?? "image/jpeg").split("/")[1]}`;
  return { uri: a.uri, nome, tipo: a.mimeType ?? tipoPorNome(nome) ?? "", tamanho: a.fileSize ?? null };
}

/** Abre o seletor de arquivos (imagem ou PDF). */
export async function escolherArquivo(): Promise<ArquivoEscolhido | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: TIPOS_ANEXO, copyToCacheDirectory: true });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  return { uri: a.uri, nome: a.name, tipo: a.mimeType ?? tipoPorNome(a.name) ?? "", tamanho: a.size ?? null };
}

async function conteudo(a: ArquivoEscolhido, limite: number): Promise<ArrayBuffer> {
  const bytes = await (await fetch(a.uri)).arrayBuffer();
  if (bytes.byteLength > limite) throw new Error(`REGRA: O arquivo passa de ${Math.round(limite / 1024 / 1024)} MB.`);
  return bytes;
}

function uuid(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// ---------------------------------------------------------------------------
// Anexos
// ---------------------------------------------------------------------------
export type DonoAnexo = { tipo: "cliente" | "agendamento" | "orcamento"; id: string };
export type TipoAnexo = "REFERENCIA" | "RESULTADO" | "TERMO" | "OUTRO";

export interface Anexo {
  id: string;
  tipo: TipoAnexo;
  nomeOriginal: string;
  caminho: string;
  contentType: string | null;
  tamanho: number | null;
  criadoEm: string;
}

const COLUNA_DONO = { cliente: "cliente_id", agendamento: "agendamento_id", orcamento: "orcamento_id" } as const;

export async function listarAnexos(dono: DonoAnexo): Promise<Anexo[]> {
  const { data, error } = await requireSupabase()
    .from("anexo")
    .select("id, tipo, nome_original, caminho, content_type, tamanho, criado_em")
    .eq(COLUNA_DONO[dono.tipo], dono.id)
    .eq("ativo", true)
    .order("criado_em", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((a) => ({
    id: a.id,
    tipo: a.tipo,
    nomeOriginal: a.nome_original,
    caminho: a.caminho,
    contentType: a.content_type,
    tamanho: a.tamanho,
    criadoEm: a.criado_em,
  }));
}

/** Envia o arquivo para a pasta do estúdio e registra o anexo; se o registro falhar, apaga o arquivo. */
export async function enviarAnexo(estudioId: string, dono: DonoAnexo, tipo: TipoAnexo, a: ArquivoEscolhido) {
  const problema = problemaNoArquivo(a, TIPOS_ANEXO, LIMITE_ANEXO);
  if (problema) throw new Error(`REGRA: ${problema}`);
  const db = requireSupabase();
  const caminho = `${estudioId}/${uuid()}.${EXTENSAO[a.tipo]}`;
  const bytes = await conteudo(a, LIMITE_ANEXO);
  const { error: erroUpload } = await db.storage.from("anexos").upload(caminho, bytes, { contentType: a.tipo, upsert: false });
  if (erroUpload) throw erroUpload;
  const { error } = await db.from("anexo").insert({
    [COLUNA_DONO[dono.tipo]]: dono.id,
    tipo,
    nome_original: a.nome.slice(0, 255),
    caminho,
    content_type: a.tipo,
    tamanho: bytes.byteLength,
  });
  if (error) {
    await db.storage.from("anexos").remove([caminho]);
    throw error;
  }
}

/** URL temporária (5 minutos) para abrir ou baixar. */
export async function urlTemporaria(bucket: "anexos" | "fotos", caminho: string, segundos = 300): Promise<string> {
  const { data, error } = await requireSupabase().storage.from(bucket).createSignedUrl(caminho, segundos);
  if (error) throw error;
  return data.signedUrl;
}

/** Remoção lógica do registro (o arquivo fica inacessível: o Storage exige anexo ativo). */
export async function removerAnexo(id: string) {
  const { error } = await requireSupabase().from("anexo").update({ ativo: false }).eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Foto de perfil
// ---------------------------------------------------------------------------
export async function trocarFoto(usuarioId: string, estudioId: string | null, fotoAtual: string | null, a: ArquivoEscolhido) {
  const problema = problemaNoArquivo(a, TIPOS_FOTO, LIMITE_FOTO);
  if (problema) throw new Error(`REGRA: ${problema}`);
  const db = requireSupabase();
  const caminho = `${estudioId ?? "plataforma"}/${usuarioId}.${EXTENSAO[a.tipo]}`;
  const bytes = await conteudo(a, LIMITE_FOTO);
  if (fotoAtual && fotoAtual !== caminho) await db.storage.from("fotos").remove([fotoAtual]);
  const { error: erroUpload } = await db.storage.from("fotos").upload(caminho, bytes, { contentType: a.tipo, upsert: true });
  if (erroUpload) throw erroUpload;
  const { error } = await db.from("perfil_usuario").update({ foto_path: caminho }).eq("id", usuarioId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Logo do estúdio (só o ADMIN do estúdio grava; o banco confere em pode_gravar_logo)
// ---------------------------------------------------------------------------
export async function logoDoEstudio(estudioId: string): Promise<string | null> {
  const { data, error } = await requireSupabase().from("estudio").select("logo_path").eq("id", estudioId).single();
  if (error) throw error;
  return (data.logo_path as string | null) ?? null;
}

export async function trocarLogo(estudioId: string, logoAtual: string | null, a: ArquivoEscolhido) {
  const problema = problemaNoArquivo(a, TIPOS_FOTO, LIMITE_FOTO);
  if (problema) throw new Error(`REGRA: ${problema}`);
  const db = requireSupabase();
  const caminho = `${estudioId}/logo.${EXTENSAO[a.tipo]}`;
  const bytes = await conteudo(a, LIMITE_FOTO);
  if (logoAtual && logoAtual !== caminho) await db.storage.from("fotos").remove([logoAtual]);
  const { error: erroUpload } = await db.storage.from("fotos").upload(caminho, bytes, { contentType: a.tipo, upsert: true });
  if (erroUpload) throw erroUpload;
  const { error } = await db.from("estudio").update({ logo_path: caminho }).eq("id", estudioId);
  if (error) throw error;
  return caminho;
}
