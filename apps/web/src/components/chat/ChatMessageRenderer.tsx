import type { ChatMessagePart } from "@forge/shared";
import { ErrorBoundary } from "../ErrorBoundary";
import { A2UIMessage } from "./A2UIMessage";

type Props = {
  parts: ChatMessagePart[];
};

/** Chat 消息的统一入口，后续可在这里继续接入 Markdown、工具结果和错误消息。 */
export function ChatMessageRenderer({ parts }: Props) {
  return (
    <>
      {parts.map((part, index) => {
        if (part.type === "text") {
          return <p key={index}>{part.text}</p>;
        }

        return (
          <ErrorBoundary key={`${part.surfaceId}-${index}`} scope="chat">
            <A2UIMessage
              surfaceId={part.surfaceId}
              messages={part.messages}
            />
          </ErrorBoundary>
        );
      })}
    </>
  );
}
