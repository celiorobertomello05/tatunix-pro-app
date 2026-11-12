/**
 * Regras de arquivos (iguais às da versão Java): anexos só imagem raster ou PDF até 10 MB;
 * foto de perfil só imagem raster (SVG bloqueado) até 5 MB. O bucket confere de novo no servidor.
 */
export const TIPOS_ANEXO = ["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"];
export const TIPOS_FOTO = ["image/jpeg", "image/png", "image/gif", "image/webp"];
export const LIMITE_ANEXO = 10 * 1024 * 1024;
export const LIMITE_FOTO = 5 * 1024 * 1024;

export const EXTENSAO: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export interface ArquivoEscolhido {
  uri: string;
  nome: string;
  tipo: string;
  tamanho: number | null;
}

export function tipoPorNome(nome: string): string | null {
  const ext = nome.toLowerCase().split(".").pop() ?? "";
  const achado = Object.entries(EXTENSAO).find(([, e]) => e === ext || (e === "jpg" && ext === "jpeg"));
  return achado ? achado[0] : null;
}

export function problemaNoArquivo(a: ArquivoEscolhido, tipos: string[], limite: number): string | null {
  if (!tipos.includes(a.tipo)) {
    return tipos.includes("application/pdf")
      ? "Envie uma imagem (JPG, PNG, GIF, WEBP) ou PDF."
      : "Envie uma imagem JPG, PNG, GIF ou WEBP.";
  }
  if (a.tamanho !== null && a.tamanho > limite) return `O arquivo passa de ${Math.round(limite / 1024 / 1024)} MB.`;
  return null;
}
