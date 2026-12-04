import {
  generationStreamEventSchema,
  type GenerationEvent,
} from "@forge/shared";

export function subscribeGeneration(
  projectId: string,
  onEvent: (event: GenerationEvent) => void,
  onFinish: () => void,
  onStreamError?: (message: string) => void,
) {
  const stream = new EventSource(`/api/projects/${projectId}/generations/stream`);
  let lastSequence = 0;

  const handleMessage = (message: MessageEvent<string>) => {
    let rawEvent: unknown;
    try {
      rawEvent = JSON.parse(message.data);
    } catch {
      onStreamError?.("生成流消息不是有效 JSON");
      return;
    }

    const parsed = generationStreamEventSchema.safeParse(rawEvent);
    if (!parsed.success) {
      onStreamError?.("生成流消息格式不正确");
      return;
    }

    const event = parsed.data;
    if (event.sequence <= lastSequence) return;
    if (event.sequence !== lastSequence + 1) {
      onStreamError?.("生成流消息顺序不连续，请重试");
      stream.close();
      onFinish();
      return;
    }

    lastSequence = event.sequence;
    onEvent(event.payload);

    if (event.payload.type === "complete" || event.payload.type === "error") {
      stream.close();
      onFinish();
    }
  };
  stream.addEventListener("generation", handleMessage);
  stream.onerror = () => {
    onStreamError?.("生成流连接中断");
    stream.close();
    onFinish();
  };
  return () => {
    stream.removeEventListener("generation", handleMessage);
    stream.close();
  };
}
