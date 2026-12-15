import { useMemo, type ReactNode } from "react";
import { Download } from "lucide-react";
import type { Opportunity } from "../types";
import { crmDisplayName } from "../utils/crmDisplayName";
import { calculateDashboardMetrics } from "../utils/dashboardMetrics";
import { isOpenOpportunity } from "../utils/metrics";
import { opportunityFee } from "../utils/money";
import type { QuickFilter } from "../utils/opportunityStatus";
import {
  addAmounts,
  averageCycleDays,
  closedInMonth,
  monthLabel,
  summarizeBySeller,
  summarizeByStage,
  summarizeLossReasons,
} from "../utils/panelMetrics";
import { CurrencyLines } from "./CurrencyLines";

interface MonthlyPanelProps {
  opportunities: Opportunity[];
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  onShowList: (filter: QuickFilter) => void;
  canExport: boolean;
  onExport: () => void;
}

const amountFormat = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function MonthlyPanel({
  opportunities,
  selectedMonth,
  onMonthChange,
  onShowList,
  canExport,
  onExport,
}: MonthlyPanelProps) {
  const metrics = useMemo(
    () => calculateDashboardMetrics(opportunities, selectedMonth),
    [opportunities, selectedMonth],
  );
  const sellers = useMemo(() => summarizeBySeller(opportunities, selectedMonth), [opportunities, selectedMonth]);
  const stages = useMemo(() => summarizeByStage(opportunities), [opportunities]);
  const losses = useMemo(() => summarizeLossReasons(opportunities, selectedMonth), [opportunities, selectedMonth]);
  const cycle = averageCycleDays(opportunities, selectedMonth);
  const openCount = opportunities.filter(isOpenOpportunity).length;
  const { wonCount, lostCount } = metrics.monthly;
  const closedCount = wonCount + lostCount;
  const missingFee = opportunities.filter(
    (opportunity) =>
      opportunityFee(opportunity) === null &&
      (isOpenOpportunity(opportunity) || closedInMonth(opportunity, selectedMonth)),
  ).length;
  const month = monthLabel(selectedMonth);

  return (
    <section aria-label="Painel do mês" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Mês
            <input
              type="month"
              value={selectedMonth}
              onChange={(event) => onMonthChange(event.target.value)}
              className="h-10 rounded-lg border border-stone-300 bg-white px-2 text-sm text-stone-900"
            />
          </label>
          <p className="text-sm text-stone-600">Cada moeda aparece separada, sem conversão.</p>
        </div>
        {canExport && (
          <button
            type="button"
            onClick={onExport}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Download size={16} aria-hidden="true" />
            Exportar planilha
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-stone-200 bg-white sm:grid-cols-3 lg:grid-cols-5">
        <Stat value={closedCount ? percent(metrics.monthly.winRate) : "—"}>
          Taxa de ganho em {month}
          <br />
          {closedCount ? `${wonCount} de ${closedCount} fechadas` : "Nenhuma fechada"}
        </Stat>
        <Stat value={String(openCount)}>Oportunidades abertas hoje</Stat>
        <Stat value={cycle === null ? "—" : `${Math.round(cycle)} dias`}>Ciclo médio das fechadas no mês</Stat>
        <Stat
          value={String(metrics.withoutNextAction)}
          attention={metrics.withoutNextAction > 0}
          onClick={() => onShowList("noNextAction")}
        >
          Sem próxima ação
        </Stat>
        <Stat
          value={String(metrics.stalledOverSeven)}
          attention={metrics.stalledOverSeven > 0}
          onClick={() => onShowList("stalled")}
        >
          Sem interação há mais de 7 dias
        </Stat>
      </div>

      <Block title="Valores por moeda">
        <Table minWidth="640px">
          <thead>
            <tr>
              <Th width="12%">Moeda</Th>
              <Th width="22%" right>
                Fee ganho no mês
              </Th>
              <Th width="22%" right>
                Fee perdido no mês
              </Th>
              <Th width="22%" right>
                Fee em aberto hoje
              </Th>
              <Th width="22%" right>
                Previsão (fee × probabilidade)
              </Th>
            </tr>
          </thead>
          <tbody>
            {metrics.byCurrency.map((group) => (
              <tr key={group.currency}>
                <Td strong>{group.currency}</Td>
                <Td right tone="positive">
                  {amount(group.monthly.wonRevenue)}
                </Td>
                <Td right tone="negative">
                  {amount(group.monthly.lostRevenue)}
                </Td>
                <Td right>{amount(group.metrics.openRevenue)}</Td>
                <Td right>{amount(group.metrics.weightedForecast)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        {missingFee > 0 && (
          <p className="text-sm text-stone-600">
            {missingFee} {missingFee === 1 ? "oportunidade está" : "oportunidades estão"} sem fee e{" "}
            {missingFee === 1 ? "fica" : "ficam"} fora destes totais.{" "}
            <button
              type="button"
              onClick={() => onShowList("noFee")}
              className="font-semibold text-stone-900 underline"
            >
              Ver quais
            </button>
          </p>
        )}
      </Block>

      <Block title="Por responsável">
        {sellers.length ? (
          <Table minWidth="880px">
            <thead>
              <tr>
                <Th width="18%">Responsável</Th>
                <Th width="9%" right>
                  Abertas
                </Th>
                <Th width="18%" right>
                  Fee em aberto
                </Th>
                <Th width="13%" right>
                  Sem interação +7 dias
                </Th>
                <Th width="9%" right>
                  Ganhas no mês
                </Th>
                <Th width="9%" right>
                  Perdidas no mês
                </Th>
                <Th width="9%" right>
                  Taxa de ganho
                </Th>
                <Th width="15%" right>
                  Fee ganho no mês
                </Th>
              </tr>
            </thead>
            <tbody>
              {sellers.map((row) => (
                <tr key={row.seller}>
                  <Td strong>{crmDisplayName(row.seller)}</Td>
                  <Td right>{row.openCount}</Td>
                  <Td right>
                    <CurrencyLines amounts={row.openFee} />
                    {row.openWithoutFee > 0 && (
                      <span className="block text-xs text-stone-600">{row.openWithoutFee} sem fee</span>
                    )}
                  </Td>
                  <Td right tone={row.stalled ? "attention" : undefined}>
                    {row.stalled}
                  </Td>
                  <Td right>{row.won}</Td>
                  <Td right>{row.lost}</Td>
                  <Td right>{row.won + row.lost ? percent(row.won / (row.won + row.lost)) : "—"}</Td>
                  <Td right>
                    <CurrencyLines amounts={row.wonFee} />
                  </Td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <Td total>Total do time</Td>
                <Td total right>
                  {sum(sellers.map((row) => row.openCount))}
                </Td>
                <Td total right>
                  <CurrencyLines amounts={addAmounts(sellers.map((row) => row.openFee))} />
                </Td>
                <Td total right>
                  {sum(sellers.map((row) => row.stalled))}
                </Td>
                <Td total right>
                  {sum(sellers.map((row) => row.won))}
                </Td>
                <Td total right>
                  {sum(sellers.map((row) => row.lost))}
                </Td>
                <Td total right>
                  {teamWinRate(sellers)}
                </Td>
                <Td total right>
                  <CurrencyLines amounts={addAmounts(sellers.map((row) => row.wonFee))} />
                </Td>
              </tr>
            </tfoot>
          </Table>
        ) : (
          <Empty>Nenhuma oportunidade aberta ou fechada em {month}.</Empty>
        )}
      </Block>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Block title="Funil por etapa">
          <Table minWidth="560px">
            <thead>
              <tr>
                <Th width="32%">Etapa</Th>
                <Th width="12%" right>
                  Abertas
                </Th>
                <Th width="22%" right>
                  Fee em aberto
                </Th>
                <Th width="17%" right>
                  Sem interação +7 dias
                </Th>
                <Th width="17%" right>
                  Avançaram de etapa
                </Th>
              </tr>
            </thead>
            <tbody>
              {stages.map((row) => (
                <tr key={row.stage}>
                  <Td>{row.stage}</Td>
                  <Td right>{row.openCount}</Td>
                  <Td right>
                    <CurrencyLines amounts={row.openFee} />
                  </Td>
                  <Td right tone={row.stalled ? "attention" : undefined}>
                    {row.stalled}
                  </Td>
                  <Td right>{row.advanced === null ? "—" : percent(row.advanced)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-xs text-stone-600">
            Avançaram de etapa: parte das oportunidades que passaram pela etapa e chegaram à seguinte.
          </p>
        </Block>

        <Block title={`Motivos de perda em ${month}`}>
          {losses.length ? (
            <Table>
              <thead>
                <tr>
                  <Th width="44%">Motivo</Th>
                  <Th width="20%" right>
                    Perdas
                  </Th>
                  <Th width="36%" right>
                    Fee perdido
                  </Th>
                </tr>
              </thead>
              <tbody>
                {losses.map((row) => (
                  <tr key={row.reason}>
                    <Td>{capitalize(row.reason)}</Td>
                    <Td right>{row.count}</Td>
                    <Td right>
                      <CurrencyLines amounts={row.fee} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty>Nenhuma perda registrada no mês.</Empty>
          )}
        </Block>
      </div>
    </section>
  );
}

function Stat({
  value,
  children,
  attention = false,
  onClick,
}: {
  value: string;
  children: ReactNode;
  attention?: boolean;
  onClick?: () => void;
}) {
  const content = (
    <>
      <span className={`block text-xl font-bold tabular-nums ${attention ? "text-amber-800" : "text-stone-950"}`}>
        {value}
      </span>
      <span className="block text-[13px] leading-snug text-stone-600">{children}</span>
      {onClick && <span className="mt-1 block text-xs font-semibold text-stone-900 underline">Ver na lista</span>}
    </>
  );
  const frame = "-mb-px -mr-px border-b border-r border-stone-200 px-4 py-3 text-left";
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${frame} hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-stone-950`}
    >
      {content}
    </button>
  ) : (
    <div className={frame}>{content}</div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <h2 className="text-base font-semibold text-stone-950">{title}</h2>
      {children}
    </div>
  );
}

function Table({ children, minWidth }: { children: ReactNode; minWidth?: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
      <table className="w-full border-separate border-spacing-0 text-sm" style={minWidth ? { minWidth } : undefined}>
        {children}
      </table>
    </div>
  );
}

function Th({ children, width, right = false }: { children: ReactNode; width: string; right?: boolean }) {
  return (
    <th
      scope="col"
      style={{ width }}
      className={`border-b border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-semibold text-stone-600 ${
        right ? "text-right" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

const TONES = {
  positive: "text-emerald-800 font-semibold",
  negative: "text-red-800",
  attention: "text-amber-800 font-semibold",
};

function Td({
  children,
  right = false,
  strong = false,
  total = false,
  tone,
}: {
  children: ReactNode;
  right?: boolean;
  strong?: boolean;
  total?: boolean;
  tone?: keyof typeof TONES;
}) {
  return (
    <td
      className={`px-4 py-3 align-top tabular-nums ${right ? "text-right" : "text-left"} ${
        total ? "border-t border-stone-300 bg-stone-50 font-semibold" : "border-b border-stone-100"
      } ${strong ? "font-semibold text-stone-950" : ""} ${tone ? TONES[tone] : ""}`}
    >
      {children}
    </td>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-stone-300 bg-white px-4 py-6 text-sm text-stone-600">
      {children}
    </p>
  );
}

function amount(value: number) {
  return value ? amountFormat.format(value) : "—";
}

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function teamWinRate(rows: { won: number; lost: number }[]) {
  const won = sum(rows.map((row) => row.won));
  const closed = won + sum(rows.map((row) => row.lost));
  return closed ? percent(won / closed) : "—";
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
