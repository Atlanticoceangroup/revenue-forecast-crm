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
  type CurrencyAmounts,
  summarizeBySeller,
  summarizeByStage,
  summarizeLossReasons,
} from "../utils/panelMetrics";
import { CurrencyLines } from "./CurrencyLines";
import { MonthFilter } from "./MonthFilter";

interface MonthlyPanelProps {
  opportunities: Opportunity[];
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  monthOptions: string[];
  onShowList: (filter: QuickFilter) => void;
  canExport: boolean;
  onExport: () => void;
}

export function MonthlyPanel({
  opportunities,
  selectedMonth,
  onMonthChange,
  monthOptions,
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
  // Com um mês escolhido, os textos dizem "no mês"; sem mês, valem para todos os meses.
  const inMonth = selectedMonth ? " no mês" : "";
  const fromCurrencies = (pick: (group: (typeof metrics.byCurrency)[number]) => number): CurrencyAmounts =>
    Object.fromEntries(metrics.byCurrency.map((group) => [group.currency, pick(group)]));

  return (
    <section aria-label="Painel do mês" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <MonthFilter value={selectedMonth} months={monthOptions} onChange={onMonthChange} />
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

      <CardGroup
        title={selectedMonth ? `Resultado de ${month}` : "Resultado de todos os meses"}
        hint={
          selectedMonth
            ? "Oportunidades ganhas e perdidas com data de fechamento no mês."
            : "Todas as oportunidades ganhas e perdidas. Escolha um mês para ver só um período."
        }
      >
        <Card
          title="Fee ganho"
          tone="positive"
          money
          note={`${countLabel(wonCount, "oportunidade ganha", "oportunidades ganhas")}${inMonth}.`}
        >
          <CurrencyLines amounts={fromCurrencies((group) => group.monthly.wonRevenue)} />
        </Card>
        <Card
          title="Fee perdido"
          tone="negative"
          money
          note={`${countLabel(lostCount, "oportunidade perdida", "oportunidades perdidas")}${inMonth}.`}
        >
          <CurrencyLines amounts={fromCurrencies((group) => group.monthly.lostRevenue)} />
        </Card>
        <Card
          title="Taxa de ganho"
          note={
            closedCount
              ? `${wonCount} de ${closedCount} fechadas${inMonth} foram ganhas.`
              : `Nenhuma fechada${inMonth}.`
          }
        >
          {closedCount ? percent(metrics.monthly.winRate) : "—"}
        </Card>
        <Card title="Ciclo médio" note="Dias, em média, da entrada no funil até o fechamento.">
          {cycle === null ? "—" : `${Math.round(cycle)} dias`}
        </Card>
      </CardGroup>

      <CardGroup title="Carteira hoje" hint="Oportunidades abertas agora, de qualquer mês.">
        <Card
          title="Fee em aberto"
          money
          note={`${countLabel(openCount, "oportunidade aberta", "oportunidades abertas")} hoje.`}
        >
          <CurrencyLines amounts={fromCurrencies((group) => group.metrics.openRevenue)} />
        </Card>
        <Card title="Previsão" money note="Fee em aberto vezes a probabilidade de cada oportunidade.">
          <CurrencyLines amounts={fromCurrencies((group) => group.metrics.weightedForecast)} />
        </Card>
        <Card
          title="Sem próxima ação"
          tone={metrics.withoutNextAction ? "attention" : undefined}
          note="Abertas sem data ou sem próximo passo definido."
          onClick={() => onShowList("noNextAction")}
        >
          {metrics.withoutNextAction}
        </Card>
        <Card
          title="Sem interação há +7 dias"
          tone={metrics.stalledOverSeven ? "attention" : undefined}
          note="Abertas sem contato registrado há mais de uma semana."
          onClick={() => onShowList("stalled")}
        >
          {metrics.stalledOverSeven}
        </Card>
      </CardGroup>

      {missingFee > 0 && (
        <p className="-mt-2 text-sm text-stone-600">
          {missingFee} {missingFee === 1 ? "oportunidade está" : "oportunidades estão"} sem fee e{" "}
          {missingFee === 1 ? "fica" : "ficam"} fora dos valores acima.{" "}
          <button type="button" onClick={() => onShowList("noFee")} className="font-semibold text-stone-900 underline">
            Ver quais
          </button>
        </p>
      )}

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
                  Ganhas{inMonth}
                </Th>
                <Th width="9%" right>
                  Perdidas{inMonth}
                </Th>
                <Th width="9%" right>
                  Taxa de ganho
                </Th>
                <Th width="15%" right>
                  Fee ganho{inMonth}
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
          <Empty>Nenhuma oportunidade aberta ou fechada{selectedMonth ? ` em ${month}` : ""}.</Empty>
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

        <Block title={selectedMonth ? `Motivos de perda em ${month}` : "Motivos de perda"}>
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
            <Empty>Nenhuma perda registrada{inMonth}.</Empty>
          )}
        </Block>
      </div>
    </section>
  );
}

function CardGroup({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div>
        <h2 className="text-base font-semibold text-stone-950">{title}</h2>
        <p className="text-[13px] text-stone-600">{hint}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>
    </div>
  );
}

const CARD_TONES = {
  positive: "text-emerald-800",
  negative: "text-red-800",
  attention: "text-amber-800",
};

function Card({
  title,
  note,
  children,
  tone,
  money = false,
  onClick,
}: {
  title: string;
  note: string;
  children: ReactNode;
  tone?: keyof typeof CARD_TONES;
  money?: boolean;
  onClick?: () => void;
}) {
  return (
    <article
      className={`flex min-w-0 flex-col rounded-lg border border-stone-200 bg-white p-4 ${money ? "col-span-2 sm:col-span-1" : ""}`}
    >
      <h3 className="text-sm font-semibold text-stone-700">{title}</h3>
      <div
        className={`mt-2 font-bold leading-tight tabular-nums ${money ? "text-xl" : "text-3xl"} ${
          tone ? CARD_TONES[tone] : "text-stone-950"
        }`}
      >
        {children}
      </div>
      <p className="mt-2 text-[13px] leading-snug text-stone-600">{note}</p>
      {onClick && (
        <button
          type="button"
          onClick={onClick}
          className="mt-auto self-start pt-3 text-sm font-semibold text-stone-900 underline hover:text-stone-700"
        >
          Ver na lista
        </button>
      )}
    </article>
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

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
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
