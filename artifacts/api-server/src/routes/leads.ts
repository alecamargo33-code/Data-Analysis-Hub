import { Router, type IRouter } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { readFileSync } from "fs";

const router: IRouter = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Use the xlsx package to parse the Excel file
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let XLSX: any;
try {
  // Dynamic import for ESM compatibility
  const xlsxModule = await import("xlsx");
  XLSX = xlsxModule.default || xlsxModule;
} catch {
  XLSX = null;
}

interface RawLead {
  empresa: string;
  cnpj: string | null;
  contato: string | null;
  email: string | null;
  telefone: string | null;
  unidades: number | null;
  quantVidas: number | null;
  contatoInicial: string | null;
  emailEnviado: string | null;
  retornou: string | null;
  proposta: string | null;
  dataProposta: string | null;
  apresentacao: string | null;
  temperatura: string | null;
  origem: string | null;
}

function excelDateToStr(val: unknown): string | null {
  if (val == null) return null;
  if (typeof val === "number") {
    // Convert Excel serial date to JS date
    const date = new Date((val - 25569) * 86400 * 1000);
    return date.toISOString().split("T")[0];
  }
  return String(val);
}

function loadLeads(): RawLead[] {
  if (!XLSX) return [];
  // Use absolute path to workspace data directory
  const dataPath = path.resolve(
    process.env.REPL_HOME || "/home/runner/workspace",
    "artifacts/api-server/data/leads.xlsx"
  );
  const buf = readFileSync(dataPath);
  const wb = XLSX.read(buf, { type: "buffer" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  // header: 1 gives array of arrays
  const rows: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

  const leads: RawLead[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] as unknown[];
    const empresa = r[0] ? String(r[0]) : "";
    if (!empresa) continue;
    leads.push({
      empresa,
      cnpj: r[2] ? String(r[2]) : null,
      contato: r[3] ? String(r[3]) : null,
      email: r[4] ? String(r[4]) : null,
      telefone: r[5] ? String(r[5]) : null,
      unidades: r[6] != null ? Number(r[6]) : null,
      quantVidas: r[7] != null ? Number(r[7]) : null,
      contatoInicial: excelDateToStr(r[8]),
      emailEnviado: r[9] ? String(r[9]) : null,
      retornou: r[10] ? String(r[10]) : null,
      proposta: r[11] ? String(r[11]) : null,
      dataProposta: excelDateToStr(r[12]),
      apresentacao: r[13] ? String(r[13]) : null,
      temperatura: r[14] ? String(r[14]) : null,
      origem: r[15] ? String(r[15]) : null,
    });
  }
  return leads;
}

let cachedLeads: (RawLead & { id: number })[] | null = null;

function getLeads() {
  if (!cachedLeads) {
    cachedLeads = loadLeads().map((l, i) => ({ ...l, id: i + 1 }));
  }
  return cachedLeads;
}

router.get("/leads", (_req, res): void => {
  const leads = getLeads();
  res.json(leads);
});

router.get("/leads/stats", (_req, res): void => {
  const leads = getLeads();
  const total = leads.length;
  const retornaram = leads.filter(
    (l) => l.retornou && l.retornou.toLowerCase() === "sim"
  ).length;
  const naoRetornaram = total - retornaram;
  const propostas = leads.filter(
    (l) => l.proposta && l.proposta.toLowerCase() === "sim"
  ).length;
  res.json({
    totalLeads: total,
    totalRetornaram: retornaram,
    totalNaoRetornaram: naoRetornaram,
    propostasEnviadas: propostas,
    taxaRetorno: total > 0 ? Math.round((retornaram / total) * 100 * 10) / 10 : 0,
    taxaConversao: total > 0 ? Math.round((propostas / total) * 100 * 10) / 10 : 0,
  });
});

router.get("/leads/by-date", (_req, res): void => {
  const leads = getLeads();
  const counts: Record<string, number> = {};
  for (const l of leads) {
    const date = l.contatoInicial || "Desconhecido";
    counts[date] = (counts[date] || 0) + 1;
  }
  const result = Object.entries(counts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));
  res.json(result);
});

router.get("/leads/by-temperature", (_req, res): void => {
  const leads = getLeads();
  const order = ["Muito Quente", "Quente", "Morna", "Fria", "Gelada"];
  const counts: Record<string, number> = {};
  for (const l of leads) {
    const temp = l.temperatura?.trim() || "Desconhecido";
    counts[temp] = (counts[temp] || 0) + 1;
  }
  const total = leads.length;
  const result = Object.entries(counts)
    .sort(([a], [b]) => {
      const ai = order.indexOf(a);
      const bi = order.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    })
    .map(([temperatura, count]) => ({
      temperatura,
      count,
      percentage: total > 0 ? Math.round((count / total) * 100 * 10) / 10 : 0,
    }));
  res.json(result);
});

router.get("/leads/by-status", (_req, res): void => {
  const leads = getLeads();
  const retornaram = leads.filter(
    (l) => l.retornou && l.retornou.toLowerCase() === "sim"
  ).length;
  const naoRetornaram = leads.filter(
    (l) => !l.retornou || l.retornou.toLowerCase() === "não"
  ).length;
  const comProposta = leads.filter(
    (l) => l.proposta && l.proposta.toLowerCase() === "sim"
  ).length;
  const comApresentacao = leads.filter(
    (l) => l.apresentacao && l.apresentacao.toLowerCase() === "sim"
  ).length;
  res.json([
    { status: "Retornaram", count: retornaram },
    { status: "Não Retornaram", count: naoRetornaram },
    { status: "Proposta Enviada", count: comProposta },
    { status: "Com Apresentação", count: comApresentacao },
  ]);
});

export default router;
