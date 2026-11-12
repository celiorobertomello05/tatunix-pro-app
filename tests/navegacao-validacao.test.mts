import { test } from "node:test";
import assert from "node:assert/strict";
import { menuDoPerfil, rotaPermitida } from "../src/domain/navegacao.ts";
import { numeroOuNulo, problemaNaSenha } from "../src/utils/validation.ts";

test("menu por perfil", () => {
  assert.deepEqual(menuDoPerfil("SUPER_ADMIN"), ["painel", "estudios", "auditoria", "configuracoes"]);
  assert.deepEqual(menuDoPerfil("ADMIN"), [
    "painel", "agenda", "clientes", "orcamentos", "financeiro", "caixa", "relatorios",
    "estoque", "marketing", "avaliacoes", "tatuadores", "notificacoes", "auditoria", "configuracoes",
  ]);
  assert.deepEqual(menuDoPerfil("TATUADOR"), [
    "painel", "agenda", "clientes", "orcamentos", "avaliacoes", "notificacoes", "configuracoes",
  ]);
  assert.equal(rotaPermitida("TATUADOR", "estoque"), "painel");
});

test("rota de outro perfil cai no painel", () => {
  assert.equal(rotaPermitida("TATUADOR", "tatuadores"), "painel");
  assert.equal(rotaPermitida("ADMIN", "estudios"), "painel");
  assert.equal(rotaPermitida("ADMIN", "tatuadores"), "tatuadores");
  assert.equal(rotaPermitida("TATUADOR", "caixa"), "painel");
});

test("senha: mínimo de 10, máximo de 72 e confirmação", () => {
  assert.match(problemaNaSenha("curta") ?? "", /10/);
  assert.equal(problemaNaSenha("a".repeat(10)), null);
  assert.match(problemaNaSenha("a".repeat(73)) ?? "", /72/);
  assert.equal(problemaNaSenha("a".repeat(12), "b".repeat(12)), "As senhas não conferem.");
});

test("número digitado com vírgula ou ponto", () => {
  assert.equal(numeroOuNulo(""), null);
  assert.equal(numeroOuNulo("12,5"), 12.5);
  assert.equal(numeroOuNulo("40"), 40);
  assert.ok(Number.isNaN(numeroOuNulo("abc")));
});
