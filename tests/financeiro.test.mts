import { test } from "node:test";
import assert from "node:assert/strict";
import { limitesDoMes, mesDaData, nomeDoMes, progressoMeta, somarMeses } from "../src/features/financeiro/domain/financeiro.ts";

test("meses: navegação, nome e limites", () => {
  assert.deepEqual(mesDaData("2026-11-11"), { ano: 2026, mes: 11 });
  assert.deepEqual(somarMeses({ ano: 2026, mes: 12 }, 1), { ano: 2027, mes: 1 });
  assert.deepEqual(somarMeses({ ano: 2026, mes: 1 }, -1), { ano: 2025, mes: 12 });
  assert.equal(nomeDoMes({ ano: 2026, mes: 3 }), "março de 2026");
  assert.deepEqual(limitesDoMes({ ano: 2028, mes: 2 }), { inicio: "2028-02-01", fim: "2028-02-29" });
});

test("metas: sem meta não mostra barra; progresso limitado a 100%", () => {
  assert.equal(progressoMeta(500, null), null);
  assert.equal(progressoMeta(500, 0), null);
  assert.equal(progressoMeta(500, 1000), 0.5);
  assert.equal(progressoMeta(2000, 1000), 1);
});
