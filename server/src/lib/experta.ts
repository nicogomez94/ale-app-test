// Contract verified against Experta Autos-API documentation and its sandbox Swagger.
export type ExpertaMode = "sandbox" | "production";
function config(mode: ExpertaMode) {
  const prefix = mode === "sandbox" ? "EXPERTA_TEST_" : "EXPERTA_";
  return {
    base:
      mode === "sandbox"
        ? "https://autos-test.apiexperta.com.ar"
        : "https://autos-api.apiexperta.com.ar",
    user: process.env[prefix + "USER"],
    password: process.env[prefix + "PASSWORD"],
    key: process.env[prefix + "API_KEY"],
    producer: process.env[prefix + "PRODUCER"],
  };
}
export function expertaConfigured(mode: ExpertaMode) {
  const c = config(mode);
  return Boolean(c.user && c.password && c.key && c.producer);
}
async function read(response: Response) {
  if (!response.ok)
    throw new Error(
      `Experta respondió HTTP ${response.status}. Revisá el acceso y los datos enviados.`,
    );
  return response.json() as Promise<any>;
}
export async function expertaSession(mode: ExpertaMode) {
  if (!expertaConfigured(mode))
    throw new Error(
      "Faltan credenciales habilitadas de Experta para este ambiente.",
    );
  const c = config(mode);
  const login = await read(
    await fetch(c.base + "/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user: c.user, password: c.password }),
      signal: AbortSignal.timeout(15000),
    }),
  );
  if (!login.jwt) throw new Error("Experta no devolvió un token válido.");
  return async (path: string, body?: unknown) =>
    read(
      await fetch(c.base + path, {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${login.jwt}`,
          "api-key": c.key!,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(25000),
      }),
    );
}
export function expertaCoverage(plan: any): string {
  const title = String(
    plan.descripcion || plan.planMostrar || "",
  ).toUpperCase();
  const risks = plan.coberturas || {};
  if (
    /TODO RIESGO|TRFF|TRF/.test(title) ||
    (risks.DanoParcialAccidente && risks.DanoParcialAccidente !== "NO")
  ) {
    const pct = title.match(/(\d+)%/);
    if (pct) return Number(pct[1]) >= 5 ? "Todo Riesgo c/ Fcia Alta" : "Todo Riesgo c/ Fcia Baja";
    // Fixed deductibles cannot be assumed equivalent across insurers.
    const fixed = Number(plan.franquicia);
    return fixed > 0
      ? `Todo Riesgo · Franquicia fija $${new Intl.NumberFormat('es-AR').format(fixed)}`
      : `Todo Riesgo · ${String(plan.descripcion || plan.planMostrar || 'Plan')}`;
  }
  if (/TERCEROS|T\. COMPLETO/.test(title))
    return /XL|FULL|GRANIZO/.test(title)
      ? "Terceros Completo Full"
      : "Terceros Completo Simple";
  if (/B1/.test(title)) return "RC + Robo e Incendio y Dest. Total";
  if (title === "B" || /ROBO|INCENDIO/.test(title))
    return "RC + Robo e Incendio";
  if (/RESPONSABILIDAD|^RC$|^A$/.test(title)) return "Responsabilidad Civil";
  return `Otras coberturas · ${String(plan.descripcion || plan.planMostrar || "Plan sin descripción")}`;
}
export function normalizeExperta(
  result: any,
  mode: ExpertaMode,
  cash: boolean,
) {
  if (!Array.isArray(result.planes))
    throw new Error("Experta no devolvió un listado válido de planes.");
  return result.planes.flatMap((plan: any) => {
    const price = Number(cash ? plan.efectivo : plan.debito);
    if (!Number.isFinite(price) || price <= 0) return [];
    return [
      {
        insurer: "EXPERTA",
        coverage: expertaCoverage(plan),
        price,
        insuredSum: Number(result.valor) || null,
        planName: String(plan.descripcion || plan.planMostrar || ""),
        deductible: String(plan.franquicia || "0"),
        source: "experta",
        environment: mode,
        quoteRef: String(result.nroPresupuesto || ""),
      },
    ];
  });
}
export async function quoteExperta(quote: any, mode: ExpertaMode) {
  const call = await expertaSession(mode);
  const v = quote.multiQuoteConfig?.verification || {};
  const versions =
    v.codInfoAuto && v.version
      ? [{ codigoInfoauto: Number(v.codInfoAuto), descripcion: v.version }]
      : (
          await call(
            "/commons/versiones?" +
              new URLSearchParams({
                marca: v.marca,
                modelo: v.modelo,
                anio: v.anio,
                ceroKm: "N",
              }),
          )
        ).modelos || [];
  if (versions.length !== 1)
    throw new Error(
      "Seleccioná la versión exacta del vehículo antes de cotizar con Experta.",
    );
  const localities = v.insurerPostalCode
    ? [{ codPostal: v.insurerPostalCode, localidad: v.localidad }]
    : (await call("/commons/localidades?codPostal=" + encodeURIComponent(v.cp)))
        .localidades || [];
  const match = localities.filter(
    (l: any) =>
      String(l.localidad).toLowerCase() === String(v.localidad).toLowerCase(),
  );
  const locality =
    match.length === 1
      ? match[0]
      : localities.length === 1
        ? localities[0]
        : null;
  if (!locality)
    throw new Error(
      "Seleccioná la localidad del catálogo de Experta antes de cotizar.",
    );
  const now = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
  const result = await call("/cotizaciones", {
    productor: config(mode).producer,
    modalidad: "EX0",
    codInfoAuto: Number(versions[0].codigoInfoauto),
    marca: v.marca,
    modelo: v.modelo,
    version: versions[0].descripcion,
    uso: quote.tipoUso === "Comercial" ? "10" : "1",
    codigoPostal: locality.codPostal,
    localidad: locality.localidad,
    anio: Number(v.anio),
    ceroKM: "N",
    gnc: quote.tieneGnc ? "501" : "N",
    valorGnc: quote.tieneGnc ? "1500000" : "",
    nombres: v.fullName,
    apellido: "",
    fechaVigencia: now,
    email: v.email || "",
    iva: "5",
    ...(quote.tipo === "MOTO"
      ? { fechaNac: quote.fechaNacimiento, porcentajeAjuste: "20" }
      : {}),
  });
  return normalizeExperta(result, mode, quote.formaPago === "Cupon");
}
