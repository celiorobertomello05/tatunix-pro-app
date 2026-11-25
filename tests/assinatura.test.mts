import { test } from "node:test";
import assert from "node:assert/strict";
import {
  finalDoCartao,
  luhnValido,
  mascaraValidade,
  problemaNaValidade,
  problemaNoCadastro,
} from "../src/features/assinaturas/domain/assinatura.ts";

test("Luhn aceita o cartão de teste e recusa número inválido", () => {
  assert.equal(luhnValido("4242 4242 4242 4242"), true);
  assert.equal(luhnValido("4242 4242 4242 4241"), false);
  assert.equal(luhnValido("123"), false);
});

test("validade MM/AA: formato e vencimento", () => {
  const agora = new Date(2026, 10, 25);
  assert.equal(problemaNaValidade("12/30", agora), null);
  assert.equal(problemaNaValidade("11/26", agora), null);
  assert.equal(problemaNaValidade("10/26", agora), "Cartão vencido");
  assert.equal(problemaNaValidade("13/30", agora), "Digite a validade como MM/AA");
  assert.equal(mascaraValidade("1230"), "12/30");
});

test("só os 4 últimos dígitos saem do aparelho", () => {
  assert.equal(finalDoCartao("4242 4242 4242 4242"), "4242");
});

test("cadastro confere senha e confirmação", () => {
  const c = {
    plano: "PRO" as const,
    estudio: { nome: "Estúdio X", telefone: "" },
    admin: { nome: "Ana", email: "ana@exemplo.com", senha: "senhaforte123" },
  };
  assert.equal(problemaNoCadastro(c, "senhaforte123"), null);
  assert.equal(problemaNoCadastro(c, "outra"), "A confirmação da senha não confere");
  assert.equal(problemaNoCadastro({ ...c, admin: { ...c.admin, senha: "curta" } }, "curta"), "A senha deve ter de 10 a 72 caracteres.");
});
