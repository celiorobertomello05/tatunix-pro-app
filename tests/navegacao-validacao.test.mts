import { test } from "node:test";
import assert from "node:assert/strict";
import { NOME_ROTA, abasDoPerfil, menuDoPerfil, rotaPermitida, secoesDoPerfil } from "../src/app/navegacao.ts";
import { numeroOuNulo, problemaNaSenha } from "../src/shared/utils/validation.ts";

test("menu por perfil (mesma ordem e nomes da versão web)", () => {
  assert.deepEqual(menuDoPerfil("SUPER_ADMIN"), ["painel", "estudios", "assinaturas", "auditoria", "configuracoes"]);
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

test("barra inferior: todos os botões quando cabem; senão 4 principais + Mais", () => {
  // Computador (cabem 15): o ADMIN vê os 13 botões na barra.
  const largo = abasDoPerfil("ADMIN", 15);
  assert.equal(largo.abas.length, 13);
  assert.deepEqual(largo.mais, []);
  // Celular (cabem 4): 4 principais e o resto no "Mais", mantendo o grupo Gestão.
  const celular = abasDoPerfil("ADMIN", 4);
  assert.deepEqual(celular.abas, ["painel", "agenda", "clientes", "orcamentos"]);
  assert.deepEqual(celular.mais.flatMap((s) => s.rotas), [
    "tatuadores", "financeiro", "caixa", "relatorios", "estoque", "marketing", "avaliacoes", "auditoria", "configuracoes",
  ]);
  assert.equal(celular.mais.find((s) => s.rotas.includes("caixa"))?.titulo, "Gestão");
  // Ninguém some: barra + Mais = menu inteiro, sem repetir.
  for (const perfil of ["SUPER_ADMIN", "ADMIN", "TATUADOR"] as const) {
    const { abas, mais } = abasDoPerfil(perfil, 4);
    const juntos = [...abas, ...mais.flatMap((s) => s.rotas)];
    assert.deepEqual([...juntos].sort(), secoesDoPerfil(perfil).flatMap((s) => s.rotas).sort());
  }
  // SUPER_ADMIN tem 5 telas: no celular a Auditoria vai para o "Mais".
  assert.deepEqual(abasDoPerfil("SUPER_ADMIN", 4).abas, ["painel", "estudios", "assinaturas", "configuracoes"]);
  assert.deepEqual(abasDoPerfil("SUPER_ADMIN", 4).mais.flatMap((s) => s.rotas), ["auditoria"]);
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
