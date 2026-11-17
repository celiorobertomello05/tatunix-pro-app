import { test } from "node:test";
import assert from "node:assert/strict";
import { problemaNoArquivo, TIPOS_ANEXO, TIPOS_FOTO, LIMITE_ANEXO, LIMITE_FOTO } from "../src/features/arquivos/domain/arquivos.ts";
import { abaixoDoMinimo } from "../src/features/apoio/domain/estoque.ts";

test("estoque: alerta quando a quantidade chega ao mínimo", () => {
  assert.ok(abaixoDoMinimo({ quantidade: 5, estoqueMinimo: 5 }));
  assert.ok(abaixoDoMinimo({ quantidade: 0, estoqueMinimo: 2 }));
  assert.ok(!abaixoDoMinimo({ quantidade: 6, estoqueMinimo: 5 }));
});

test("arquivos: só imagem/PDF nos anexos e só imagem na foto, com limite de tamanho", () => {
  const img = { uri: "x", nome: "a.png", tipo: "image/png", tamanho: 1000 };
  const pdf = { uri: "x", nome: "a.pdf", tipo: "application/pdf", tamanho: 1000 };
  const svg = { uri: "x", nome: "a.svg", tipo: "image/svg+xml", tamanho: 1000 };
  assert.equal(problemaNoArquivo(img, TIPOS_ANEXO, LIMITE_ANEXO), null);
  assert.equal(problemaNoArquivo(pdf, TIPOS_ANEXO, LIMITE_ANEXO), null);
  assert.ok(problemaNoArquivo(pdf, TIPOS_FOTO, LIMITE_FOTO));
  assert.ok(problemaNoArquivo(svg, TIPOS_FOTO, LIMITE_FOTO));
  assert.match(problemaNoArquivo({ ...img, tamanho: LIMITE_FOTO + 1 }, TIPOS_FOTO, LIMITE_FOTO) ?? "", /5 MB/);
});
