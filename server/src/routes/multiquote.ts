import { Router, Response } from "express";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { AuthRequest, authMiddleware } from "../middleware/auth.js";
import { subscriptionGuard } from "../middleware/subscriptionGuard.js";
import {
  expertaConfigured,
  expertaSession,
  quoteExperta,
} from "../lib/experta.js";

export const multiQuoteRouter = Router();
multiQuoteRouter.use(authMiddleware, subscriptionGuard);
function endpoint(
  method: "get" | "put" | "post",
  path: string,
  handler: (req: AuthRequest, res: Response) => Promise<void>,
) {
  multiQuoteRouter[method](path, (req: AuthRequest, res: Response) => {
    handler(req, res).catch((error) => {
      console.error(
        "Multiquote request failed:",
        error instanceof Error ? error.message : "Unknown error",
      );
      if (!res.headersSent)
        res
          .status(500)
          .json({
            error: "No se pudo completar la operación del multicotizador.",
          });
    });
  });
}

const text = z.string().trim().max(200);
const verificationSchema = z.object({
  fullName: text.min(2),
  cuitCuil: text,
  celular: text,
  email: z.union([z.literal(""), z.email()]),
  cp: text.min(1),
  localidad: text.min(1),
  provincia: text.min(1),
  marca: text.min(1),
  modelo: text.min(1),
  anio: z
    .string()
    .regex(/^\d{4}$/)
    .refine((y) => +y >= 1900 && +y <= new Date().getFullYear() + 1),
  patente: text,
  version: text.optional(),
  codInfoAuto: text.optional(),
  insurerPostalCode: text.optional(),
});
const configSchema = z.object({
  verification: verificationSchema,
  selectedInsurers: z.array(text).max(30),
  mode: z.enum(["sandbox", "production"]),
});
async function canSandbox(req: AuthRequest) {
  const actor = await prisma.user.findUnique({
    where: { id: req.actorId },
    select: { isAdmin: true, isTestUser: true },
  });
  return Boolean(
    actor?.isAdmin && actor.isTestUser && expertaConfigured("sandbox"),
  );
}
endpoint("get", "/providers", async (req: AuthRequest, res: Response) => {
  res.json({
    sandboxAvailable: await canSandbox(req),
    providers: [
      {
        id: "EXPERTA",
        connected:
          expertaConfigured("production") &&
          process.env.EXPERTA_OWNER_ID === req.userId,
        portal: "https://autos-developers.apiexperta.com.ar/",
      },
      {
        id: "MERCANTIL",
        connected: false,
        portal: "https://apiportal.mercantilandina.com.ar/",
      },
      {
        id: "GALICIA",
        connected: false,
        portal: "https://api-sandbox.galiciaseguros.com.ar/",
      },
      { id: "CNP", connected: false, portal: "https://developers.cnp.com.ar/" },
    ],
  });
});
endpoint("get", "/catalog", async (req: AuthRequest, res: Response) => {
  try {
    const sandbox = req.query.mode === "sandbox";
    if (sandbox && !(await canSandbox(req))) {
      res
        .status(403)
        .json({ error: "Ambiente de pruebas no habilitado para esta cuenta" });
      return;
    }
    if (!sandbox && process.env.EXPERTA_OWNER_ID !== req.userId) {
      res
        .status(403)
        .json({
          error:
            "Esta cartera todavía no tiene credenciales de Experta habilitadas.",
        });
      return;
    }
    const call = await expertaSession(sandbox ? "sandbox" : "production");
    const q = (key: string) => String(req.query[key] || "").slice(0, 100);
    if (req.query.kind === "versions") {
      const r = await call(
        "/commons/versiones?" +
          new URLSearchParams({
            marca: q("marca"),
            modelo: q("modelo"),
            anio: q("anio"),
            ceroKm: "N",
          }),
      );
      res.json(r.modelos || []);
    } else if (req.query.kind === "localities") {
      const r = await call(
        "/commons/localidades?codPostal=" + encodeURIComponent(q("cp")),
      );
      res.json(r.localidades || []);
    } else res.status(400).json({ error: "Catálogo inválido" });
  } catch (e: any) {
    res.status(502).json({ error: e.message });
  }
});
endpoint("put", "/:id", async (req: AuthRequest, res: Response) => {
  const parsed = configSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({
        error:
          "Revisá los datos del asegurado, vehículo y año antes de continuar.",
      });
    return;
  }
  if (parsed.data.mode === "sandbox" && !(await canSandbox(req))) {
    res.status(403).json({ error: "Pruebas no habilitadas para esta cuenta" });
    return;
  }
  const quote = await prisma.cotizacion.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!quote) {
    res.status(404).json({ error: "Cotización no encontrada" });
    return;
  }
  const v = parsed.data.verification;
  const previous = quote.multiQuoteConfig as any;
  // Any change of risk invalidates previous prices; selection alone does not.
  const unchanged = previous?.verification
    ? previous.mode === parsed.data.mode &&
      Object.keys({ ...previous.verification, ...v }).every(
        (key) =>
          String(previous.verification[key] ?? "") ===
          String((v as any)[key] ?? ""),
      )
    : [quote.marca, quote.modelo, String(quote.anio || ""), quote.cp].join(
        "|",
      ) === [v.marca, v.modelo, v.anio, v.cp].join("|");
  const updated = await prisma.cotizacion.update({
    where: { id: quote.id },
    data: {
      multiQuoteConfig: {
        ...parsed.data,
        ...(unchanged
          ? {
              providerStatus: previous?.providerStatus || {},
              queriedAt: previous?.queriedAt || null,
            }
          : {}),
      },
      ...(!unchanged ? { multiQuoteOffers: [] } : {}),
      nombre: v.fullName,
      apellido: null,
      cuitCuil: v.cuitCuil,
      celular: v.celular,
      email: v.email,
      cp: v.cp,
      localidad: v.localidad,
      provincia: v.provincia,
      marca: v.marca,
      modelo: v.modelo,
      anio: Number(v.anio),
      patente: v.patente,
    },
  });
  res.json(updated);
});
endpoint("post", "/:id/run", async (req: AuthRequest, res: Response) => {
  const quote = await prisma.cotizacion.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!quote) {
    res.status(404).json({ error: "Cotización no encontrada" });
    return;
  }
  const config = configSchema.safeParse(quote.multiQuoteConfig);
  if (!config.success) {
    res
      .status(400)
      .json({ error: "Primero verificá y guardá los datos de la cotización." });
    return;
  }
  const mode = config.data.mode;
  if (mode === "sandbox" && !(await canSandbox(req))) {
    res.status(403).json({ error: "Pruebas no habilitadas" });
    return;
  }
  const offers = Array.isArray(quote.multiQuoteOffers)
    ? (quote.multiQuoteOffers as any[])
    : [];
  const status: Record<string, string> = {};
  let fresh: any[] = [];
  if (config.data.selectedInsurers.includes("EXPERTA")) {
    if (
      expertaConfigured(mode) &&
      (mode === "sandbox" || process.env.EXPERTA_OWNER_ID === req.userId)
    ) {
      try {
        fresh = await quoteExperta(quote, mode);
        status.EXPERTA = "responded";
      } catch (e: any) {
        status.EXPERTA = e.message;
      }
    } else status.EXPERTA = "Pendiente de credenciales";
  }
  const merged = fresh.length
    ? [
        ...offers.filter(
          (o) => o.source !== "experta" && o.insurer !== "EXPERTA",
        ),
        ...fresh,
      ]
    : offers;
  const saved = await prisma.cotizacion.updateMany({
    where: { id: quote.id, userId: req.userId, updatedAt: quote.updatedAt },
    data: {
      multiQuoteOffers: merged,
      multiQuoteConfig: {
        ...config.data,
        providerStatus: status,
        queriedAt: new Date().toISOString(),
      },
    },
  });
  if (!saved.count) {
    res
      .status(409)
      .json({
        error:
          "La cotización cambió mientras se consultaban las tarifas. Volvé a verificar los datos.",
      });
    return;
  }
  res.json(await prisma.cotizacion.findUnique({ where: { id: quote.id } }));
});
