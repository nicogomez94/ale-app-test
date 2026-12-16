export type Offer = {
  insurer: string;
  coverage: string;
  price: number;
  insuredSum?: number | null;
  planName?: string;
  deductible?: string;
  source?: "manual" | "experta";
  environment?: "sandbox" | "production";
  quoteRef?: string;
};
export type Verification = {
  fullName: string;
  cuitCuil: string;
  celular: string;
  email: string;
  cp: string;
  localidad: string;
  provincia: string;
  marca: string;
  modelo: string;
  anio: string;
  patente: string;
  version?: string;
  codInfoAuto?: string;
  insurerPostalCode?: string;
};
export const COMPANIES = [
  ["GALICIA", "#ff7c00"],
  ["FED PATRONAL", "#0064a4"],
  ["ALLIANZ", "#004987"],
  ["ZURICH", "#003baa"],
  ["SANCOR", "#00a53e"],
  ["S. CRISTÓBAL", "#00a75d"],
  ["MERCANTIL", "#006d9c"],
  ["ATM", "#ed0025"],
  ["EXPERTA", "#6b3388"],
  ["TRIUNFO", "#df001b"],
] as const;
export const COVERAGES = [
  "Responsabilidad Civil",
  "RC + Robo e Incendio",
  "RC + Robo e Incendio y Dest. Total",
  "Terceros Completo Simple",
  "Terceros Completo Full",
  "Todo Riesgo c/ Fcia Alta",
  "Todo Riesgo c/ Fcia Baja",
];
export const money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n);
export function insurerKey(s: string) {
  const name = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  if (/FED|PATRONAL/.test(name)) return "FED PATRONAL";
  if (/CRISTOBAL/.test(name)) return "S. CRISTÓBAL";
  if (/MERCANTIL/.test(name)) return "MERCANTIL";
  return COMPANIES.find(([key]) => name.includes(key))?.[0] || s;
}
export function cellOffer(offers: Offer[], coverage: string, company: string) {
  return offers
    .filter(
      (o) =>
        o.coverage === coverage &&
        insurerKey(o.insurer) === company &&
        o.price > 0,
    )
    .sort((a, b) => a.price - b.price)[0];
}
export function rowMinimum(
  offers: Offer[],
  coverage: string,
  companies: string[],
) {
  const prices = offers
    .filter(
      (o) =>
        o.coverage === coverage &&
        companies.includes(insurerKey(o.insurer)) &&
        o.price > 0,
    )
    .map((o) => o.price);
  return prices.length ? Math.min(...prices) : null;
}
