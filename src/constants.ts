import type { BusinessUnit, FunnelStage, LossReason, OfficialSalesSegment } from "./types";

export const BUSINESS_UNITS: { id: BusinessUnit; label: string; shortLabel: string }[] = [
  {
    id: "freight_projects",
    label: "Freight Forwarder e Projetos",
    shortLabel: "Freight / Projetos",
  },
  {
    id: "maritime_port",
    label: "Serviços Marítimos e Portuários",
    shortLabel: "Marítimo / Portuário",
  },
];

export const DEFAULT_BUSINESS_UNIT: BusinessUnit = "freight_projects";

export const DEFAULT_SELLERS = [
  "Paulo Penna",
  "Luiz Garcia",
  "Leonardo Sgrancio",
  "Erik de Oliveira",
  "Mykaela Moreira",
  "Carlos Cesario",
];

export const SELLERS = DEFAULT_SELLERS;

export const LEGACY_SELLER_MAP: Record<string, string> = {
  Paulo: "Paulo Penna",
  Mariana: "Luiz Garcia",
  Carlos: "Leonardo Sgrancio",
  Fernanda: "Erik de Oliveira",
  Rodrigo: "Mykaela Moreira",
};

export const COMMERCIAL_GOAL = 850000;

export const DEFAULT_SEGMENTS: OfficialSalesSegment[] = [
  "Serviços Portuários",
  "Serviços Marítimos",
  "Freight Forwarder",
  "Projetos",
];

export const BUSINESS_UNIT_SEGMENTS: Record<BusinessUnit, OfficialSalesSegment[]> = {
  freight_projects: ["Freight Forwarder", "Projetos"],
  maritime_port: ["Serviços Portuários", "Serviços Marítimos"],
};

export const DEFAULT_SERVICES_BY_SEGMENT: Record<OfficialSalesSegment, string[]> = {
  "Serviços Portuários": ["Apoio Portuário", "Operação Portuária", "Armazenagem", "Inspeção em Terminal"],
  "Serviços Marítimos": ["Agenciamento Marítimo", "Consultoria Operacional", "Inspeção Técnica", "Apoio Marítimo"],
  "Freight Forwarder": ["Frete Internacional", "Desembaraço Aduaneiro", "Logística Integrada", "Carga Projeto"],
  Projetos: ["Gestão de Projetos", "Treinamento", "Implantação Operacional", "Consultoria Especializada"],
};

export const DEFAULT_SERVICES = Object.values(DEFAULT_SERVICES_BY_SEGMENT).flat();

export const FUNNEL_STAGES: FunnelStage[] = [
  "Prospecção",
  "Lead Identificado",
  "Contato Realizado",
  "Reunião Agendada",
  "Diagnóstico / Qualificação",
  "Proposta Enviada",
  "Negociação",
  "Fechado - Ganhou",
  "Fechado - Perdido",
];

export const OPEN_STAGES = FUNNEL_STAGES.filter((stage) => !stage.startsWith("Fechado"));

export const LOSS_REASONS: LossReason[] = [
  "preço",
  "concorrência",
  "timing",
  "sem fit",
  "sem oferta",
  "desistência",
  "prazo",
  "outro",
];

// Progressão deliberada (não é a rampa padrão do Tailwind): aço/água frios no início do funil,
// latão/sinalização nas etapas de decisão, resolução em verde-porto (ganhou) ou ferrugem (perdido).
export const STAGE_COLORS: Record<FunnelStage, string> = {
  Prospecção: "bg-[#5B7F98]",
  "Lead Identificado": "bg-[#3E6E89]",
  "Contato Realizado": "bg-[#2FA0A8]",
  "Reunião Agendada": "bg-[#1F8F86]",
  "Diagnóstico / Qualificação": "bg-[#2F9B6B]",
  "Proposta Enviada": "bg-[#B9832F]",
  Negociação: "bg-[#C2652F]",
  "Fechado - Ganhou": "bg-harbor-500",
  "Fechado - Perdido": "bg-rust-500",
};
