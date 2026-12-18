import type { BusinessUnit, CurrentUser, Opportunity } from "../types";

// Todas as bases liberadas para a pessoa, sem filtro de base: usado no relatório total.
export function opportunitiesInAllowedBases(opportunities: Opportunity[], user: CurrentUser | null) {
  if (!user) return [];
  const canViewAllSellers = user.role === "manager" || user.role === "admin";
  return opportunities.filter(
    (opportunity) =>
      user.allowedBusinessUnits.includes(opportunity.businessUnit) &&
      (canViewAllSellers || opportunity.seller === user.sellerName),
  );
}

export function visibleOpportunitiesForUser(
  opportunities: Opportunity[],
  user: CurrentUser | null,
  businessUnit: BusinessUnit,
) {
  if (!user || !user.allowedBusinessUnits.includes(businessUnit)) return [];
  const canViewAllSellers = user.role === "manager" || user.role === "admin";
  return opportunities.filter(
    (opportunity) =>
      opportunity.businessUnit === businessUnit && (canViewAllSellers || opportunity.seller === user.sellerName),
  );
}
