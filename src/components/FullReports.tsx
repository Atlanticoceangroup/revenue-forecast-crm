import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { BUSINESS_UNITS } from "../constants";
import type { BusinessUnit, ClientRecord, Opportunity } from "../types";
import { exportClientsWorkbook, exportFullCrmWorkbook } from "../utils/fullReports";
import { reportToday } from "../utils/reportingPeriod";

type ReportKind = "total" | "clients";

interface FullReportsProps {
  // Oportunidades de todas as bases liberadas para a pessoa, sem os filtros da tela.
  opportunities: Opportunity[];
  businessUnits: BusinessUnit[];
  generatedBy: string;
  loadClients: () => Promise<ClientRecord[]>;
}

export function FullReports({ opportunities, businessUnits, generatedBy, loadClients }: FullReportsProps) {
  const [running, setRunning] = useState<ReportKind | null>(null);
  const [error, setError] = useState("");
  const runningRef = useRef(false);
  const bases = businessUnits.map((id) => BUSINESS_UNITS.find((unit) => unit.id === id)?.shortLabel ?? id).join(" e ");

  async function download(kind: ReportKind) {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(kind);
    setError("");
    try {
      const today = reportToday();
      if (kind === "total") {
        await exportFullCrmWorkbook({ opportunities, businessUnits, generatedBy, today });
      } else {
        await exportClientsWorkbook({ clients: await loadClients(), opportunities, today });
      }
    } catch {
      setError(
        kind === "total"
          ? "Não foi possível gerar o relatório total. Tente novamente."
          : "Não foi possível carregar os clientes. Confira sua conexão e tente de novo.",
      );
    } finally {
      runningRef.current = false;
      setRunning(null);
    }
  }

  const reports: { kind: ReportKind; title: string; description: string }[] = [
    {
      kind: "total",
      title: "Relatório total do CRM",
      description: `Todas as oportunidades de ${bases}: abertas e fechadas, de todos os meses e de todos os responsáveis, inclusive ex-vendedores. Traz o acumulado do ano mês a mês.`,
    },
    {
      kind: "clients",
      title: "Clientes",
      description:
        "Todos os clientes, com localização (endereço no Brasil; cidade e país no exterior), contato, responsáveis e oportunidades. Tem uma aba por cidade para planejar visitas e envios.",
    },
  ];

  return (
    <section aria-labelledby="full-reports-title" className="rounded-lg border border-stone-200 bg-white">
      <div className="px-4 pt-4 sm:px-5">
        <h2 id="full-reports-title" className="text-lg font-bold text-stone-950">
          Planilhas completas
        </h2>
        <p className="mt-1 text-sm text-stone-600">Não usam os filtros da tela.</p>
      </div>
      <ul className="mt-3 divide-y divide-stone-200 border-t border-stone-200">
        {reports.map((report) => (
          <li
            key={report.kind}
            className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
          >
            <div className="max-w-3xl">
              <h3 className="text-sm font-semibold text-stone-950">{report.title}</h3>
              <p className="mt-1 text-sm text-stone-600">{report.description}</p>
            </div>
            <button
              type="button"
              disabled={running !== null}
              aria-label={`Baixar planilha: ${report.title}`}
              onClick={() => void download(report.kind)}
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-stone-300 px-3 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50 sm:self-center"
            >
              <Download size={16} aria-hidden="true" />
              {running === report.kind ? "Gerando..." : "Baixar planilha"}
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="border-t border-stone-200 px-4 py-3 text-sm font-semibold text-red-700 sm:px-5">
          {error}
        </p>
      )}
    </section>
  );
}
