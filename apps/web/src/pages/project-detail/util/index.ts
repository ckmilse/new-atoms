import type { GenerationEvent } from "@forge/shared";
import { api } from "../../../services";

export function subscribeGeneration(
  projectId: string,
  onEvent: (event: GenerationEvent) => void,
  onFinish: () => void,
  onStreamError?: (message: string) => void,
) {
  return api.subscribeGeneration(projectId, onEvent, onFinish, onStreamError);
}
