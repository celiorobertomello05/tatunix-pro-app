import { test } from "node:test";
import assert from "node:assert/strict";
import { NOME_ROTA, menuDoPerfil, rotaPermitida, secoesDoPerfil } from "../src/app/navegacao.ts";
import { numeroOuNulo, problemaNaSenha } from "../src/shared/utils/validation.ts";

test("menu por perfil (mesma ordem e nomes da versão web)", () => {
  assert.deepEqual(menuDoPerfil("SUPER_ADMIN"), ["painel", "estudios", "auditoria", "configuracoes"]);
  assert.deepEqual(menuDoPerfil("ADMIN"), [
    "painel", "agenda", "clientes", "tatuadores",
    "orcamentos", "financeiro", "caixa", "relatorios", "estoque", "marketing", "avaliacoes", "auditoria",
    "configuracoes", "notificacoes",
  ]);
  assert.deepEqual(menuDoPerfil("TATUADOR"), [
    "painel", "agenda", "clientes", "orcamentos", "avaliacoes", "configuracoes", "notificacoes",
  ]);
  assert.equal(secoesDoPerfil("ADMIN")[1].titulo, "Gestão");
  assert.equal(NOME_ROTA.painel, "Dashboard");
  assert.equal(NOME_ROTA.tatuadores, "Profissional");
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
