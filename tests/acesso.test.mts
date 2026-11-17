// Testes das regras puras de acesso (node --test, com remoção de tipos do Node 22.18+).
import { test } from "node:test";
import assert from "node:assert/strict";
import { diasParaVencer, etapaDoAcesso, PLANOS } from "../src/features/acesso/domain/acesso.ts";

const base = {
  usuarioId: "u1",
  nome: "Fulano",
  fotoPath: null,
  perfil: "TATUADOR" as const,
  estudioId: "e1",
  estudioNome: "Estúdio",
  tier: "PRO" as const,
  dataVencimento: null,
  motivoBloqueio: null,
  mfaExigido: false,
  mfaOk: true,
};

test("sem sessão vai para o login", () => {
  assert.equal(etapaDoAcesso(null), "login");
});

test("tatuador liberado vai para o painel", () => {
  assert.equal(etapaDoAcesso(base), "painel");
});

test("admin sem segundo fator vai para a tela de MFA", () => {
  assert.equal(etapaDoAcesso({ ...base, perfil: "ADMIN", mfaExigido: true, mfaOk: false }), "mfa");
});

test("bloqueio tem prioridade sobre o MFA", () => {
  assert.equal(
    etapaDoAcesso({ ...base, perfil: "ADMIN", mfaExigido: true, mfaOk: false, motivoBloqueio: "Licença vencida" }),
    "bloqueado",
  );
});

test("planos seguem os limites da versão Java", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(PLANOS).map(([k, v]) => [k, [v.limitePadrao, v.precoMensal]])),
    { STARTER: [1, 79], PRO: [3, 149], PREMIUM: [10, 249] },
  );
});

test("dias para vencer", () => {
  assert.equal(diasParaVencer("2026-11-18", "2026-11-11"), 7);
  assert.equal(diasParaVencer("2026-11-10", "2026-11-11"), -1);
  assert.equal(diasParaVencer(null, "2026-11-11"), null);
});
