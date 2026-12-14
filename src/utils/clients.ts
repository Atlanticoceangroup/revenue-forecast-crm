import type { ClientOption } from "../types";

export function findClientIdByName(options: ClientOption[], clientName?: string) {
  return options.find((option) => option.displayName === clientName || option.legalName === clientName)?.id;
}
