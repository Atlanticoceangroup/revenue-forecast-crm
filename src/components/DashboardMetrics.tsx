import { crmDisplayName } from "../utils/crmDisplayName";
import { FUNNEL_STAGES, OPEN_STAGES } from "../constants";
import { useMemo } from "react";
import type { Opportunity } from "../types";
import { numberFormat, sumFees } from "../utils/metrics";
import { calculateDashboardMetrics } from "../utils/dashboardMetrics";
import { formatMoney, opportunityCurrency } from "../utils/money";
import { MetricCard, type MetricAccent } from "./MetricCard";

interface DashboardMetricsProps {
  opportunities: Opportunity[];
  selectedMonth: string;
  onMonthChange: (month: string) => void;
}

interface MetricDef {
  label: string;
  value: string | string[];
  accent: MetricAccent;
  detail?: string;
}

export function DashboardMetrics({ opportunities, selectedMonth, onMonthChange }: DashboardMetricsProps) {
  const metrics = useMemo(
    () => calculateDashboardMetrics(opportunities, selectedMonth),
    [opportunities, selectedMonth],
  );
  const { monthly, byCurrency } = metrics;
  const money = (
    field: "openRevenue" | "wonRevenue" | "lostRevenue" | "weightedForecast" | "avgTicket" | "grossValue",
  ) => byCurrency.map((group) => formatMoney(group.metrics[field], group.currency));
  const monthlyMoney = (field: "wonRevenue" | "lostRevenue") =>
    byCurrency.map((group) => formatMoney(group.monthly[field], group.currency)).join("\n");
  const sellerMoney = (seller: string, inMonth = false) =>
    byCurrency
      .flatMap(({ currency }) => {
        const won = opportunities.filter(
          (opportunity) =>
            opportunity.seller === seller &&
            opportunity.stage === "Fechado - Ganhou" &&
            opportunityCurrency(opportunity) === currency &&
            (!inMonth || opportunity.closedAt?.startsWith(selectedMonth)),
        );
        return won.length ? [formatMoney(sumFees(won), currency)] : [];
      })
      .join("\n");
  const topStage = Object.entries(metrics.stageCounts).sort((a, b) => b[1] - a[1])[0];
  const worstStall = Object.entries(metrics.stageStallAverage).sort((a, b) => b[1] - a[1])[0];
  const bestCloser = metrics.wonRanking[0];
  const proposalConversion = metrics.stageConversionRates["Proposta Enviada"] ?? 0;

  // Cada grupo responde uma pergunta que o time comercial faz ao abrir o painel: o que está em
  // jogo, o que fechou, o processo está saudável, e o que precisa de atenção agora.
  const groups: Array<{ title: string; metrics: MetricDef[] }> = [
    {
      title: "Pipeline em aberto",
      metrics: [
        {
          label: "Fee em aberto",
          value: money("openRevenue"),
          accent: "neutral",
          detail: "Receita Atlantic no pipeline",
        },
        {
          label: "Forecast do fee",
          value: money("weightedForecast"),
          accent: "neutral",
          detail: "Fee x probabilidade",
        },
        {
          label: "Bruto das cotações",
          value: money("grossValue"),
          accent: "neutral",
          detail: "Volume cotado, separado da receita Atlantic",
        },
        {
          label: "Total de oportunidades",
          value: numberFormat.format(metrics.totalOpportunities),
          accent: "neutral",
          detail: "Todas as moedas",
        },
        {
          label: "Oportunidades por etapa",
          value: `${topStage?.[1] ?? 0}`,
          accent: "neutral",
          detail: topStage?.[0] ?? "Sem etapa",
        },
      ],
    },
    {
      title: "Resultado do período",
      metrics: [
        { label: "Fee ganho", value: money("wonRevenue"), accent: "positive", detail: "Receita Atlantic confirmada" },
        {
          label: "Fee perdido",
          value: money("lostRevenue"),
          accent: "negative",
          detail: "Receita Atlantic não realizada",
        },
        { label: "Win rate", value: percent(metrics.winRate), accent: "positive", detail: "Ganhas / fechadas" },
        { label: "Loss rate", value: percent(metrics.lossRate), accent: "negative", detail: "Perdidas / fechadas" },
        {
          label: "Fee médio ganho",
          value: money("avgTicket"),
          accent: "positive",
          detail: "Somente ganhos com fee informado, por moeda",
        },
      ],
    },
    {
      title: "Conversão e ritmo",
      metrics: [
        {
          label: "Conversão geral",
          value: percent(metrics.overallConversionRate),
          accent: "positive",
          detail: "Ganhas sobre total",
        },
        {
          label: "Conversão proposta",
          value: percent(proposalConversion),
          accent: "positive",
          detail: "Avanço pós-proposta",
        },
        {
          label: "Ciclo médio",
          value: `${Math.round(metrics.avgConversionDays)} dias`,
          accent: "neutral",
          detail: "Entrada até fechamento",
        },
        {
          label: "Parado médio",
          value: `${Math.round(worstStall?.[1] ?? 0)} dias`,
          accent: "warning",
          detail: worstStall?.[0] ?? "Sem etapa",
        },
      ],
    },
    {
      title: "Exige atenção",
      metrics: [
        {
          label: "Sem próxima ação",
          value: `${metrics.withoutNextAction}`,
          accent: "warning",
          detail: "Oportunidades abertas",
        },
        {
          label: "Paradas +7 dias",
          value: `${metrics.stalledOverSeven}`,
          accent: "warning",
          detail: "Exigem follow-up",
        },
      ],
    },
    {
      title: "Destaques do time",
      metrics: [
        {
          label: "Ranking negociação",
          value: byCurrency.map(({ currency, metrics }) => {
            const leader = metrics.negotiationRanking[0];
            return leader
              ? `${crmDisplayName(leader.seller)} · ${formatMoney(leader.value, currency)}`
              : `${currency}: sem negociações`;
          }),
          accent: "neutral",
          detail: "Maior fee em cada moeda",
        },
        {
          label: "Ranking ganhos",
          value: bestCloser ? crmDisplayName(bestCloser.seller) : "Sem ganhos",
          accent: "positive",
          detail: bestCloser ? `${bestCloser.count} oportunidades` : "Sem ganhos",
        },
      ],
    },
  ];

  return (
    <section className="mx-auto max-w-[1800px] px-4 py-5 sm:px-6">
      <div className="mb-4 rounded-lg border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-900">
        Todos os indicadores consideram oportunidades de todas as moedas. Os valores financeiros aparecem separados por
        moeda, sem conversão cambial. Receita e forecast calculados pelo fee da Atlantic.
        {metrics.missingFeeCount > 0 && (
          <p className="mt-1 font-semibold">
            Totais de receita parciais: {metrics.missingFeeCount} oportunidades sem fee informado. Edite os cards para
            preencher.
          </p>
        )}
      </div>
      <div className="space-y-5">
        {groups.map((group) => (
          <div key={group.title}>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-normal text-stone-500">{group.title}</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              {group.metrics.map((metric) => (
                <MetricCard
                  key={metric.label}
                  label={metric.label}
                  value={metric.value}
                  accent={metric.accent}
                  detail={metric.detail}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-soft">
          <h2 className="text-sm font-bold uppercase tracking-normal text-stone-500">Taxa de conversão por etapa</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {FUNNEL_STAGES.slice(0, -2).map((stage) => (
              <div key={stage}>
                <div className="mb-1 flex items-center justify-between text-xs text-stone-500">
                  <span className="truncate">{stage}</span>
                  <b>{percent(metrics.stageConversionRates[stage] ?? 0)}</b>
                </div>
                <div className="h-2 rounded-full bg-stone-100">
                  <div
                    className="h-2 rounded-full bg-stone-900"
                    style={{ width: `${Math.round((metrics.stageConversionRates[stage] ?? 0) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-soft">
          <h2 className="text-sm font-bold uppercase tracking-normal text-stone-500">Ranking executivo</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="space-y-3">
              {byCurrency.map(({ currency, metrics }) => (
                <Ranking
                  key={currency}
                  title={`Fee em negociação · ${currency}`}
                  data={metrics.negotiationRanking.map((item): [string, string] => [
                    item.seller,
                    formatMoney(item.value, currency),
                  ])}
                />
              ))}
            </div>
            <Ranking
              title="Ranking por quantidade de ganhos"
              data={metrics.wonRanking.map((item): [string, string] => [
                item.seller,
                `${item.count} ganhos\n${sellerMoney(item.seller)}`,
              ])}
            />
          </div>
        </div>
      </div>
      <div className="mt-4 rounded-lg border border-stone-200 bg-white p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-normal text-stone-500">Dashboard de gestão mensal</h2>
            <p className="mt-1 text-xs text-stone-500">
              Ganhos, perdas, ranking e pipeline da base operacional selecionada.
            </p>
          </div>
          <input
            type="month"
            aria-label="Mês dos indicadores"
            value={selectedMonth}
            onChange={(event) => onMonthChange(event.target.value)}
            className="h-10 rounded-lg border border-stone-200 bg-stone-50 px-3 text-sm font-semibold text-stone-700 outline-none focus:border-teal-700"
          />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <MiniMetric
            label="Fee ganho no mês"
            value={`${monthly.wonCount} oportunidades\n${monthlyMoney("wonRevenue")}`}
            tone="text-emerald-700"
          />
          <MiniMetric
            label="Fee perdido no mês"
            value={`${monthly.lostCount} oportunidades\n${monthlyMoney("lostRevenue")}`}
            tone="text-rose-700"
          />
          <MiniMetric label="Win rate mensal" value={percent(monthly.winRate)} tone="text-lime-700" />
          <MiniMetric
            label="Top vendedor do mês por ganhos"
            value={monthly.sellerRanking[0] ? crmDisplayName(monthly.sellerRanking[0].seller) : "Sem ganhos"}
            tone="text-stone-800"
          />
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          <Ranking
            title="Ranking por vendedor no mês"
            data={monthly.sellerRanking.map((item): [string, string] => [
              item.seller,
              `${item.count} ganhos\n${sellerMoney(item.seller, true)}`,
            ])}
          />
          <Ranking
            title="Motivos de perda no mês"
            data={monthly.lossReasonRanking.map((item): [string, string] => [item.reason, `${item.count} perdas`])}
          />
          <Ranking
            title="Fee aberto por etapa"
            data={OPEN_STAGES.map((stage): [string, string] => [
              stage,
              `${monthly.pipelineCounts[stage]} oportunidades\n${byCurrency.map(({ currency, monthly }) => formatMoney(monthly.pipelineByStage[stage]?.value ?? 0, currency)).join("\n")}`,
            ])}
          />
        </div>
      </div>
    </section>
  );
}

function MiniMetric({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-lg bg-stone-50 p-3">
      <p className="text-xs font-bold uppercase tracking-normal text-stone-500">{label}</p>
      <p className={`mt-2 whitespace-pre-line break-words text-base font-bold ${tone}`}>{value}</p>
    </div>
  );
}

function Ranking({ title, data }: { title: string; data: Array<[string, string]> }) {
  return (
    <div className="rounded-lg bg-stone-50 p-3">
      <p className="text-xs font-bold uppercase tracking-normal text-stone-500">{title}</p>
      <div className="mt-2 space-y-2">
        {data.length ? (
          data.map(([seller, value], index) => (
            <div key={seller} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 break-words font-semibold text-stone-700">
                {index + 1}. {crmDisplayName(seller)}
              </span>
              <span className="min-w-0 whitespace-pre-line break-words text-right text-stone-500">{value}</span>
            </div>
          ))
        ) : (
          <span className="text-sm text-stone-400">Sem dados</span>
        )}
      </div>
    </div>
  );
}

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}
