import { test } from "node:test";
import assert from "node:assert/strict";
import {
  expertaCoverage,
  normalizeExperta,
  expertaSession,
} from "./experta.js";
test("Experta prices use premium payable, not producer commission or net premium", () => {
  const response = {
    valor: 19000000,
    nroPresupuesto: "QA-1",
    planes: [
      {
        descripcion: "Terceros Completo L",
        debito: "42000",
        efectivo: "46000",
        prima: "30000",
        franquicia: "0",
      },
    ],
  };
  const [debit] = normalizeExperta(response, "sandbox", false),
    [cash] = normalizeExperta(response, "sandbox", true);
  assert.equal(debit.price, 42000);
  assert.equal(cash.price, 46000);
  assert.equal(debit.insuredSum, 19000000);
  assert.equal(debit.environment, "sandbox");
  assert.equal(debit.planName, "Terceros Completo L");
  assert.equal(
    normalizeExperta({ planes: [{ debito: "NaN" }] }, "production", false)
      .length,
    0,
  );
});
test("coverage buckets keep actual plan and deductible available", () => {
  assert.equal(
    expertaCoverage({ descripcion: "Todo Riesgo 10% L" }),
    "Todo Riesgo c/ Fcia Alta",
  );
  assert.equal(
    expertaCoverage({ descripcion: "Terceros Completo XL + Granizo" }),
    "Terceros Completo Full",
  );
  assert.equal(
    expertaCoverage({ descripcion: "Responsabilidad Civil Unicamente Motos" }),
    "Responsabilidad Civil",
  );
});
test("fixed deductibles are not silently equated to percentage buckets", () => {
  assert.equal(expertaCoverage({descripcion:'TRFF $ 590000',franquicia:'590000'}),'Todo Riesgo · Franquicia fija $590.000');
});
test("Experta rejects failed login and never returns made-up rates", async () => {
  const keys = [
    "EXPERTA_TEST_USER",
    "EXPERTA_TEST_PASSWORD",
    "EXPERTA_TEST_API_KEY",
    "EXPERTA_TEST_PRODUCER",
  ];
  const old = keys.map((k) => process.env[k]);
  const original = globalThis.fetch;
  try {
    keys.forEach((k) => (process.env[k] = "test"));
    globalThis.fetch = async () => new Response("", { status: 401 });
    await assert.rejects(expertaSession("sandbox"), /HTTP 401/);
  } finally {
    globalThis.fetch = original;
    keys.forEach((k, i) =>
      old[i] === undefined ? delete process.env[k] : (process.env[k] = old[i]),
    );
  }
});
