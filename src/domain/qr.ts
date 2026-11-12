import QRCode from "qrcode";

/**
 * Matriz do QR code em um único caminho SVG: cada módulo escuro vira um quadrado 1×1.
 * Desenhar a partir da matriz (em vez de redimensionar a imagem pronta do Supabase)
 * deixa os módulos alinhados e nítidos em qualquer tamanho.
 */
export function caminhoQr(texto: string, margem = 4): { tamanho: number; d: string } {
  const { modules } = QRCode.create(texto, { errorCorrectionLevel: "M" });
  const n = modules.size;
  let d = "";
  for (let linha = 0; linha < n; linha++) {
    for (let coluna = 0; coluna < n; coluna++) {
      if (modules.get(linha, coluna)) d += `M${coluna + margem} ${linha + margem}h1v1h-1z`;
    }
  }
  return { tamanho: n + margem * 2, d };
}
