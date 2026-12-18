import { useEffect, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  FormControlLabel,
  IconButton,
  Switch,
  TextField,
  Tooltip,
} from "@mui/material";
import { api } from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  COMPANIES,
  COVERAGES,
  Offer,
  Verification,
  cellOffer,
  insurerKey,
  money,
  rowMinimum,
} from "./model";
import { makeComparisonPdf } from "./pdf";
import styles from "./MultiQuote.module.css";

type Quote = {
  id: string;
  tipo: string;
  nombre: string;
  apellido?: string | null;
  multiQuoteOffers?: Offer[] | null;
  multiQuoteConfig?: any;
  [key: string]: any;
};
type Props = { quote: Quote; onClose: () => void; onSaved: () => void };
const defaults = (q: Quote): Verification =>
  q.multiQuoteConfig?.verification || {
    fullName: [q.nombre, q.apellido].filter(Boolean).join(" "),
    cuitCuil: q.cuitCuil || "",
    celular: q.celular || "",
    email: q.email || "",
    cp: q.cp || "",
    localidad: q.localidad || "",
    provincia: q.provincia || "",
    marca: q.marca || "",
    modelo: q.modelo || "",
    anio: String(q.anio || ""),
    patente: q.patente || "",
  };
export function MultiQuoteDialog({ quote, onClose, onSaved }: Props) {
  const { user } = useAuth();
  const [v, setV] = useState<Verification>(() => defaults(quote));
  const [offers, setOffers] = useState<Offer[]>(quote.multiQuoteOffers || []);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sandboxAvailable, setSandboxAvailable] = useState(false);
  const [mode, setMode] = useState<"sandbox" | "production">(
    quote.multiQuoteConfig?.mode || "production",
  );
  const [connected, setConnected] = useState<string[]>([]);
  const [providerStatus, setProviderStatus] = useState<Record<string, string>>(
    quote.multiQuoteConfig?.providerStatus || {},
  );
  const [selected, setSelected] = useState<string[]>(
    quote.multiQuoteConfig?.selectedInsurers || COMPANIES.map(([name]) => name),
  );
  const [versions, setVersions] = useState<any[]>([]);
  const [localities, setLocalities] = useState<any[]>([]);
  const [manual, setManual] = useState(false);
  const [draft, setDraft] = useState({
    insurer: "GALICIA",
    coverage: COVERAGES[0],
    price: "",
    insuredSum: "",
    planName: "",
    deductible: "",
  });
  const companies = Array.from(
    new Set([
      ...COMPANIES.map(([name]) => name),
      ...offers.map((o) => insurerKey(o.insurer)),
    ]),
  );
  const orderedSelected = companies.filter((company) =>
    selected.includes(company),
  );
  const coverages = Array.from(
    new Set([...COVERAGES, ...offers.map((o) => o.coverage)]),
  );
  const sandboxPrices = offers.some((o) => o.environment === "sandbox");
  useEffect(() => {
    api.multiQuote
      .providers()
      .then((r) => {
        setSandboxAvailable(r.sandboxAvailable);
        setConnected(
          r.providers.filter((p: any) => p.connected).map((p: any) => p.id),
        );
      })
      .catch((e) => setError(e.message));
  }, []);
  const field = (key: keyof Verification, label: string, wide = false) => (
    <TextField
      className={wide ? styles.wide : undefined}
      fullWidth
      label={label}
      value={v[key] || ""}
      onChange={(e) =>
        setV((old) => ({
          ...old,
          [key]: e.target.value,
          ...(["marca", "modelo", "anio"].includes(key)
            ? { version: "", codInfoAuto: "" }
            : {}),
          ...(key === "cp" ? { insurerPostalCode: "" } : {}),
        }))
      }
      InputLabelProps={{ shrink: true }}
    />
  );
  const configuration = () => ({
    verification: v,
    selectedInsurers: selected,
    mode,
  });
  async function generate() {
    setError("");
    setBusy(true);
    try {
      const saved = await api.multiQuote.save(quote.id, configuration());
      setOffers(saved.multiQuoteOffers || []);
      const result = await api.multiQuote.run(quote.id);
      setOffers(result.multiQuoteOffers || []);
      setProviderStatus(result.multiQuoteConfig?.providerStatus || {});
      setStep(1);
      onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function catalog() {
    setBusy(true);
    setError("");
    try {
      const [ver, loc] = await Promise.all([
        api.multiQuote.catalog({
          kind: "versions",
          mode,
          marca: v.marca,
          modelo: v.modelo,
          anio: v.anio,
        }),
        api.multiQuote.catalog({ kind: "localities", mode, cp: v.cp }),
      ]);
      setVersions(ver);
      setLocalities(loc);
      if (ver.length === 1)
        setV((old) => ({
          ...old,
          version: ver[0].descripcion,
          codInfoAuto: String(ver[0].codigoInfoauto),
        }));
      if (loc.length === 1)
        setV((old) => ({
          ...old,
          insurerPostalCode: String(loc[0].codPostal),
          localidad: loc[0].localidad,
        }));
      if (!ver.length || !loc.length)
        setError(
          "El catálogo no encontró versiones o localidades. Revisá marca, modelo, año y código postal.",
        );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function preview() {
    if (!selected.length) {
      setError("Seleccioná al menos una compañía.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.multiQuote.save(quote.id, configuration());
      setStep(2);
      onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function pdf() {
    return makeComparisonPdf(
      v,
      offers,
      orderedSelected,
      coverages,
      user || {},
      quote.id,
    );
  }
  async function sharePdf() {
    try {
      const file = new File(
        [pdf().output("blob")],
        `Comparativa-${quote.id.slice(0, 8)}.pdf`,
        { type: "application/pdf" },
      );
      if (navigator.canShare?.({ files: [file] }))
        await navigator.share({
          files: [file],
          title: "Comparativa de coberturas",
        });
      else {
        pdf().save(file.name);
        setError(
          "PDF descargado. Adjuntalo en la conversación de WhatsApp del asegurado.",
        );
      }
    } catch (e: any) {
      if (e.name !== "AbortError")
        setError(
          "No se pudo compartir el PDF. Podés descargarlo y adjuntarlo.",
        );
    }
  }
  async function saveManual() {
    const price = Number(draft.price.replace(",", ".")),
      insuredSum = draft.insuredSum
        ? Number(draft.insuredSum.replace(",", "."))
        : null;
    if (
      !draft.insurer.trim() ||
      !draft.coverage.trim() ||
      !Number.isFinite(price) ||
      price <= 0 ||
      (insuredSum !== null && (!Number.isFinite(insuredSum) || insuredSum < 0))
    ) {
      setError("Completá compañía, cobertura y montos válidos.");
      return;
    }
    const next = [
      ...offers.filter(
        (o) =>
          !(
            insurerKey(o.insurer) === insurerKey(draft.insurer) &&
            o.coverage === draft.coverage
          ),
      ),
      {
        insurer: draft.insurer,
        coverage: draft.coverage,
        price,
        insuredSum,
        planName: draft.planName,
        deductible: draft.deductible,
        source: "manual" as const,
        environment: mode,
      },
    ];
    setBusy(true);
    setError("");
    try {
      const updated = await api.cotizaciones.saveOffers(quote.id, next);
      setOffers(updated.multiQuoteOffers);
      setSelected((old) =>
        Array.from(new Set([...old, insurerKey(draft.insurer)])),
      );
      setManual(false);
      onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function matrix(previewMode = false) {
    const shown = previewMode ? orderedSelected : companies;
    return (
      <div className={styles.scroll}>
        <table
          className={styles.matrix}
          aria-label="Comparativa de coberturas por compañía"
        >
          <thead>
            <tr>
              <th scope="col">Cobertura</th>
              {shown.map((company) => (
                <th
                  scope="col"
                  key={company}
                  className={
                    !previewMode && !selected.includes(company)
                      ? styles.muted
                      : undefined
                  }
                >
                  {!previewMode && (
                    <button
                      className={styles.selection}
                      aria-label={`Incluir ${company} en PDF`}
                      aria-pressed={selected.includes(company)}
                      onClick={() =>
                        setSelected((old) =>
                          old.includes(company)
                            ? old.filter((c) => c !== company)
                            : [...old, company],
                        )
                      }
                    >
                      <i
                        className={
                          selected.includes(company)
                            ? "fa-regular fa-circle-check"
                            : "fa-regular fa-circle"
                        }
                      />
                    </button>
                  )}
                  <span
                    className={styles.company}
                    style={{
                      background:
                        COMPANIES.find(([key]) => key === company)?.[1] ||
                        "#20288b",
                    }}
                  >
                    {company}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {coverages.map((coverage) => (
              <tr key={coverage}>
                <th scope="row">{coverage}</th>
                {shown.map((company) => {
                  const offer = cellOffer(offers, coverage, company),
                    best =
                      offer &&
                      offer.price === rowMinimum(offers, coverage, shown);
                  const answered =
                    providerStatus[company] === "responded" ||
                    offers.some((o) => insurerKey(o.insurer) === company);
                  return (
                    <td
                      key={company}
                      className={best ? styles.best : undefined}
                    >
                      {offer ? (
                        <Tooltip
                          title={[
                            offer.planName,
                            offer.deductible
                              ? `Franquicia: ${offer.deductible}`
                              : "",
                            offer.source === "manual"
                              ? "Propuesta cargada manualmente"
                              : "Cotización API",
                            offer.environment === "sandbox"
                              ? "Tarifa de prueba"
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        >
                          <div>
                            {best && (
                              <span className={styles.bestLabel}>
                                <i
                                  className="fa-solid fa-star"
                                  style={{ color: "#e9ba38" }}
                                />{" "}
                                {previewMode ? "MEJOR PRECIO" : "MÁS ECONÓMICA"}
                              </span>
                            )}
                            <strong className={styles.price}>
                              {money(offer.price)}
                              {previewMode && <small> / mes</small>}
                            </strong>
                            <span className={styles.sum}>
                              SA:
                               {offer.insuredSum
                                ? money(offer.insuredSum)
                                : "No informada"}
                            </span>
                          </div>
                        </Tooltip>
                      ) : (
                        <span
                          className={
                            answered ? styles.unavailable : styles.pending
                          }
                        >
                          {answered ? "No cotiza" : "Sin conexión"}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <>
      <Dialog
        open
        onClose={busy ? undefined : onClose}
        maxWidth={false}
        fullWidth
        PaperProps={{
          className: styles.dialog,
          sx: {
            width: "calc(100vw - 24px)",
            maxWidth: "none",
            m: 1.5,
            borderRadius: 5,
            maxHeight: "calc(100dvh - 24px)",
            overflow: "hidden",
          },
        }}
      >
        <header className={styles.header}>
          <i className="fa-solid fa-shield-halved" />
          <h2>
            Multicotizador {quote.tipo === "MOTO" ? "de Motos" : "Automotor"}
          </h2>
          <IconButton
            aria-label="Cerrar multicotizador"
            onClick={onClose}
            disabled={busy}
            sx={{ color: "white" }}
          >
            <i className="fa-solid fa-xmark" />
          </IconButton>
        </header>
        <div className={`${styles.body} ${step === 2 ? styles.preview : ""}`}>
          {error && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {step === 0 && (
            <>
              <h3>1. Verificación de Datos</h3>
              <div className={styles.columns}>
                <section className={styles.panel}>
                  <h4>
                    <i
                      className="fa-regular fa-user"
                      style={{ color: "#6da3d9" }}
                    />
                    Datos del Asegurado
                  </h4>
                  <div className={styles.fields}>
                    {field("fullName", "Nombre y Apellido", true)}
                    {field("cuitCuil", "DNI/CUIT")}
                    {field("celular", "Teléfono")}
                    {field("email", "Email", true)}
                    {field("cp", "C.P.")}
                    {field("localidad", "Localidad")}
                    {field("provincia", "Provincia", true)}
                  </div>
                </section>
                <section className={styles.panel}>
                  <h4>
                    <i
                      className="fa-solid fa-car-side"
                      style={{ color: "#50bba8" }}
                    />
                    Datos del Vehículo
                  </h4>
                  <div className={styles.fields}>
                    {field("marca", "Marca")}
                    {field("modelo", "Modelo")}
                    {field("anio", "Año")}
                    {field("patente", "Patente")}
                  </div>
                  {(sandboxAvailable || connected.includes("EXPERTA")) && (
                    <Box sx={{ mt: 3 }}>
                      <details style={{ marginBottom: 16 }}>
                        <summary>
                          Identificación exacta del vehículo para cotizar
                        </summary>
                        <Box sx={{ display: "grid", gap: 2, mt: 2 }}>
                          {field("version", "Versión del vehículo")}
                          {field("codInfoAuto", "Código InfoAuto")}
                          {field(
                            "insurerPostalCode",
                            "Código de localidad de la aseguradora",
                          )}
                        </Box>
                      </details>
                      <Button
                        variant="outlined"
                        onClick={catalog}
                        disabled={busy}
                      >
                        Consultar versiones y localidades
                      </Button>
                      {!!versions.length && (
                        <Autocomplete
                          sx={{ mt: 2 }}
                          options={versions}
                          value={
                            versions.find(
                              (item) =>
                                String(item.codigoInfoauto) === v.codInfoAuto,
                            ) || null
                          }
                          getOptionLabel={(item) => item.descripcion}
                          onChange={(_, item) =>
                            setV((old) => ({
                              ...old,
                              version: item?.descripcion || "",
                              codInfoAuto: item
                                ? String(item.codigoInfoauto)
                                : "",
                            }))
                          }
                          renderInput={(params) => (
                            <TextField
                              {...params}
                              label="Versión exacta del vehículo"
                            />
                          )}
                        />
                      )}
                      {!!localities.length && (
                        <Autocomplete
                          sx={{ mt: 2 }}
                          options={localities}
                          value={
                            localities.find(
                              (item) =>
                                String(item.codPostal) === v.insurerPostalCode,
                            ) || null
                          }
                          getOptionLabel={(item) =>
                            `${item.localidad} · ${item.codPostal}`
                          }
                          onChange={(_, item) =>
                            setV((old) => ({
                              ...old,
                              localidad: item?.localidad || old.localidad,
                              insurerPostalCode: item
                                ? String(item.codPostal)
                                : "",
                            }))
                          }
                          renderInput={(params) => (
                            <TextField
                              {...params}
                              label="Localidad para cotizar"
                            />
                          )}
                        />
                      )}
                    </Box>
                  )}
                </section>
              </div>
              {sandboxAvailable && (
                <FormControlLabel
                  sx={{ mt: 2 }}
                  control={
                    <Switch
                      checked={mode === "sandbox"}
                      onChange={(_, checked) =>
                        setMode(checked ? "sandbox" : "production")
                      }
                    />
                  }
                  label="Usar tarifas de prueba de Experta (sin validez comercial)"
                />
              )}
            </>
          )}
          {step === 1 && (
            <>
              <div className={styles.sectionTitle}>
                <h3>2. Opciones de Cobertura Disponibles</h3>
                <strong>
                  {selected.length} de {companies.length} Seleccionadas
                </strong>
              </div>
              <p className={styles.subtitle}>
                Seleccione qué compañías (círculos) desea incluir en el PDF
                Comparativo.
              </p>
              {sandboxPrices && (
                <Alert severity="warning" sx={{ mb: 1, py: 0, "& .MuiAlert-message": { py: 0.5 } }}>
                  Comparativa de prueba: datos MOCK y/o tarifas de sandbox. Sin
                  validez comercial.
                </Alert>
              )}
              {Object.entries(providerStatus)
                .filter(([, s]) => s !== "responded")
                .map(([name, status]) => (
                  <Alert severity="info" sx={{ mb: 0.5, py: 0, "& .MuiAlert-message": { py: 0.5 } }} key={name}>
                    {name}: {status}
                  </Alert>
                ))}
              {matrix()}
              <Button sx={{ mt: 2 }} onClick={() => setManual(true)}>
                Cargar propuesta recibida
              </Button>
            </>
          )}
          {step === 2 && (
            <article className={styles.paper}>
              <header className={styles.brand}>
                <div className={styles.brandName}>
                  {user?.avatar ? (
                    <img src={user.avatar} alt="Productor" />
                  ) : (
                    <i
                      className="fa-solid fa-shield-halved"
                      style={{ fontSize: 42, color: "#20288b" }}
                    />
                  )}
                  <div>
                    <h3>PAS ALERT</h3>
                    <div>Asesores de Seguros</div>
                    <b>
                      Productor: {user?.nombre}
                      {user?.matriculaPas ? ` (Mat. ${user.matriculaPas})` : ""}
                    </b>
                  </div>
                </div>
                <div className={styles.contact}>
                  <div>{user?.telefono}</div>
                  <b>{user?.email}</b>
                  <div>
                    Fecha: {new Date().toLocaleDateString("es-AR")} | Cotización
                    N° {quote.id.replace(/-/g, "").slice(0, 8).toUpperCase()}
                  </div>
                </div>
              </header>
              <section className={styles.summary}>
                <div>
                  <small>
                    <i className="fa-regular fa-user" /> ASEGURADO
                  </small>
                  <b>{v.fullName.toUpperCase()}</b>
                  <div>DNI/CUIT: {v.cuitCuil}</div>
                  <div>
                    {v.localidad}, {v.provincia} (C.P.: {v.cp})
                  </div>
                </div>
                <div>
                  <small>
                    <i className="fa-solid fa-car-side" /> VEHÍCULO
                  </small>
                  <b>
                    {v.marca.toUpperCase()} {v.modelo.toUpperCase()}
                  </b>
                  <div>
                    Año: {v.anio} | Patente: {v.patente}
                  </div>
                  {v.version && <div>{v.version}</div>}
                </div>
              </section>
              <h4>Análisis Comparativo de Coberturas</h4>
              {sandboxPrices && (
                <Alert severity="warning" sx={{ mb: 1, py: 0, "& .MuiAlert-message": { py: 0.5 } }}>
                  TARIFAS DE PRUEBA — SIN VALIDEZ COMERCIAL
                </Alert>
              )}
              {matrix(true)}
              <p className={styles.disclaimer}>
                Este documento es un resumen comparativo y no implica aceptación
                del riesgo por parte de las aseguradoras. Las condiciones
                finales están sujetas a la inspección del vehículo y a la
                emisión definitiva de la póliza.
              </p>
            </article>
          )}
        </div>
        <footer className={styles.footer}>
          <Button color="inherit" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          {step > 0 && (
            <Button
              onClick={() => {
                setError("");
                setStep(step - 1);
              }}
              disabled={busy}
            >
              <i
                className="fa-solid fa-arrow-left"
                style={{ marginRight: 10 }}
              />
              Atrás
            </Button>
          )}
          <div className={styles.spacer} />
          {busy && <CircularProgress size={22} />}
          {step === 0 && (
            <Button
              variant="contained"
              onClick={generate}
              disabled={busy}
              sx={{ borderRadius: 99, px: 4 }}
            >
              Generar Cotizaciones
            </Button>
          )}
          {step === 1 && (
            <Button
              variant="contained"
              onClick={preview}
              disabled={busy || !selected.length}
              sx={{ borderRadius: 99, px: 4 }}
            >
              Generar PDF ({selected.length})
            </Button>
          )}
          {step === 2 && (
            <>
              <Button
                variant="contained"
                color="success"
                onClick={sharePdf}
                sx={{ borderRadius: 99 }}
              >
                <i
                  className="fa-brands fa-whatsapp"
                  style={{ marginRight: 8 }}
                />
                Enviar WhatsApp
              </Button>
              <Button
                variant="contained"
                onClick={() =>
                  pdf().save(`Comparativa-${quote.id.slice(0, 8)}.pdf`)
                }
                sx={{ borderRadius: 99 }}
              >
                <i
                  className="fa-solid fa-download"
                  style={{ marginRight: 8 }}
                />
                Descargar PDF
              </Button>
            </>
          )}
        </footer>
      </Dialog>
      <Dialog
        open={manual}
        onClose={() => setManual(false)}
        maxWidth="sm"
        fullWidth
      >
        <Box sx={{ p: 3 }}>
          <h3>Cargar propuesta recibida</h3>
          <Alert severity="info" sx={{ mb: 2 }}>
            Ingresá los importes de una propuesta de la aseguradora. No se
            generan precios estimados.
          </Alert>
          <Box sx={{ display: "grid", gap: 2 }}>
            <Autocomplete
              freeSolo
              options={companies}
              value={draft.insurer}
              onInputChange={(_, value) =>
                setDraft((old) => ({ ...old, insurer: value }))
              }
              renderInput={(params) => (
                <TextField {...params} label="Compañía" />
              )}
            />
            <Autocomplete
              freeSolo
              options={coverages}
              value={draft.coverage}
              onInputChange={(_, value) =>
                setDraft((old) => ({ ...old, coverage: value }))
              }
              renderInput={(params) => (
                <TextField {...params} label="Cobertura" />
              )}
            />
            {(["price", "insuredSum", "planName", "deductible"] as const).map(
              (key, i) => (
                <TextField
                  key={key}
                  label={
                    [
                      "Precio mensual",
                      "Suma asegurada",
                      "Nombre del plan",
                      "Franquicia",
                    ][i]
                  }
                  value={draft[key]}
                  onChange={(e) =>
                    setDraft((old) => ({ ...old, [key]: e.target.value }))
                  }
                />
              ),
            )}
            <Button variant="contained" onClick={saveManual} disabled={busy}>
              Guardar propuesta
            </Button>
            <Button onClick={() => setManual(false)}>Cancelar</Button>
          </Box>
        </Box>
      </Dialog>
    </>
  );
}
