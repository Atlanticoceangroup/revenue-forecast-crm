import { useState } from "react";
import { addClient, addOption, deleteOption, loadOptionLists } from "../services/opportunityRepository";
import { DEFAULT_SERVICES_BY_SEGMENT } from "../constants";
import type { ClientDraft, ClientOption, OfficialSalesSegment, OptionLists } from "../types";

const EMPTY_OPTION_LISTS: OptionLists = {
  clients: [],
  clientOptions: [],
  sellers: [],
  segments: [],
  services: [],
  servicesBySegment: DEFAULT_SERVICES_BY_SEGMENT,
};

export function useOptionLists() {
  const [optionLists, setOptionLists] = useState<OptionLists>(EMPTY_OPTION_LISTS);

  async function reload() {
    const nextOptions = await loadOptionLists();
    setOptionLists(nextOptions);
    return nextOptions;
  }

  async function handleAddOption(type: keyof OptionLists, name: string, segment?: OfficialSalesSegment) {
    await addOption(type, name, segment);
    await reload();
  }

  async function handleAddClient(client: ClientDraft): Promise<ClientOption> {
    const createdClient = await addClient(client);
    await reload();
    return createdClient;
  }

  async function handleDeleteOption(type: keyof OptionLists, name: string, segment?: OfficialSalesSegment) {
    await deleteOption(type, name, segment);
    await reload();
  }

  return { optionLists, setOptionLists, reload, handleAddOption, handleAddClient, handleDeleteOption };
}
