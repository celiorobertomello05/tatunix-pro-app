import { test } from "node:test";
import assert from "node:assert/strict";
import { problemaNoHorario } from "../src/features/agenda/domain/agenda.ts";
import { instante, limitesDoDia, partesSP, somarDias } from "../src/shared/domain/datas.ts";
import { cpfValido, dataBrParaIso, linkWhatsapp, mascararCpf } from "../src/features/clientes/domain/documentos.ts";
import { estudioPodeDecidir, problemaNoOrcamento, tatuadorPodeAlterar } from "../src/features/orcamentos/domain/orcamento.ts";

test("agenda: instante em São Paulo e limites do dia", () => {
  assert.equal(instante("2026-11-11", "15:00"), "2026-11-11T15:00:00-03:00");
  assert.deepEqual(limitesDoDia("2026-12-31"), {
    inicio: "2026-12-31T00:00:00-03:00",
    fim: "2027-01-01T00:00:00-03:00",
  });
  assert.equal(somarDias("2026-03-01", -1), "2026-02-28");
  assert.deepEqual(partesSP("2026-11-11T18:30:00Z"), { data: "2026-11-11", hora: "15:30" });
});

test("agenda: horário inválido", () => {
  assert.equal(problemaNoHorario("2026-11-11", "10:00", "12:00"), null);
  assert.match(problemaNoHorario("2026-11-11", "12:00", "10:00") ?? "", /depois/);
  assert.match(problemaNoHorario("2026-02-30", "10:00", "12:00") ?? "", /Data/);
  assert.match(problemaNoHorario("2026-11-11", "25:00", "26:00") ?? "", /Hora/);
});

test("orçamento: quem pode agir em cada status", () => {
  assert.ok(tatuadorPodeAlterar("PENDENTE"));
  assert.ok(tatuadorPodeAlterar("CONTRAPROPOSTA"));
  assert.ok(!tatuadorPodeAlterar("APROVADO"));
  assert.ok(estudioPodeDecidir("PENDENTE"));
  assert.ok(!estudioPodeDecidir("CONTRAPROPOSTA"));
});

test("orçamento: validação do formulário", () => {
  const ok = {
    clienteNome: "A",
    descricao: "B",
    localCorpo: "",
    larguraCm: null,
    alturaCm: 10,
    valorProposto: 500,
    prazoEstimado: "1 sessão",
    observacaoTatuador: "",
  };
  assert.equal(problemaNoOrcamento(ok), null);
  assert.match(problemaNoOrcamento({ ...ok, prazoEstimado: " " }) ?? "", /prazo/);
  assert.match(problemaNoOrcamento({ ...ok, alturaCm: 0 }) ?? "", /altura/);
});

test("documentos: CPF, WhatsApp e datas", () => {
  assert.ok(cpfValido("123.456.789-09")); // CPF de exemplo, não pertence a ninguém real conhecido
  assert.ok(!cpfValido("111.111.111-11"));
  assert.ok(!cpfValido("123.456.789-00"));
  assert.equal(mascararCpf("12345678909"), "***.***.789-09");
  assert.equal(linkWhatsapp("(11) 90000-0001"), "https://wa.me/5511900000001");
  assert.equal(linkWhatsapp("5511900000001"), "https://wa.me/5511900000001");
  assert.equal(linkWhatsapp("123"), null);
  assert.equal(dataBrParaIso("31/12/1990"), "1990-12-31");
  assert.equal(dataBrParaIso("31/02/1990"), "invalida");
  assert.equal(dataBrParaIso(""), null);
});
