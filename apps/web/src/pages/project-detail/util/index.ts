import type { GenerationEvent } from "@forge/shared";

export function subscribeGeneration(projectId: string, onEvent: (event: GenerationEvent) => void, onFinish: () => void) {
  const stream = new EventSource(`/api/projects/${projectId}/generations/stream`);
  stream.onmessage = (message) => {
    const event = JSON.parse(message.data) as GenerationEvent;
    onEvent(event);

    if (event.type === "complete" || event.type === "error") {
      stream.close();
      onFinish();
    }
  };
  stream.onerror = () => { stream.close(); onFinish(); };
  return () => stream.close();
}
