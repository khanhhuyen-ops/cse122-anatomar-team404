import { getConfig } from "./config.js";
import { request } from "./http-client.js";

const rpc = (name, body = {}) => request("/rest/v1/rpc/" + name, {
  method: "POST", body, config: { ...getConfig(), mode: "cloud" }, useCache: false,
});

export const getCloudFlashcards = () => rpc("cloud_flashcards");
export const rateCloudFlashcard = (group, card, known) => rpc("cloud_rate_flashcard", {
  p_group: group.id, p_version: group.version, p_card: card.id, p_known: known,
});
export const saveCloudFlashcards = (group, title, system, cards, submit) => rpc("cloud_save_flashcards", {
  p_group: group?.id ?? null, p_latest_version: group?.version ?? null,
  p_title: title, p_system: system || null, p_cards: cards, p_submit: submit,
});
