import { test } from "node:test";
import assert from "node:assert/strict";
import { caminhoQr } from "../src/features/acesso/domain/qr.ts";

test("QR: matriz quadrada com margem e módulos 1×1", () => {
  const { tamanho, d } = caminhoQr("otpauth://totp/Tatunix%20Pro:teste?secret=JBSWY3DPEHPK3PXP&issuer=Tatunix");
  // Versão 1 tem 21 módulos; com margem de 4 em cada lado, no mínimo 29.
  assert.ok(tamanho >= 29);
  assert.equal((tamanho - 8) % 4, 1); // tamanhos de QR: 21, 25, 29… (4n + 17)
  assert.match(d, /^M\d+ \d+h1v1h-1z/);
  // Os três quadrados de posição começam na margem (canto superior esquerdo em 4,4).
  assert.ok(d.startsWith("M4 4h1v1h-1z"));
});
