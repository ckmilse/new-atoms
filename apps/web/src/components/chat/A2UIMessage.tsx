import { useEffect, useMemo, useState } from "react";
import { A2uiSurface } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";

type Props = {
  surfaceId: string;
  messages: Record<string, unknown>[];
};

/**
 * A2UI 只接收协议数据，组件目录仍由宿主应用控制。
 * 这样 Agent 只能组合已注册的安全组件，不能向浏览器注入可执行代码。
 */
export function A2UIMessage({ surfaceId, messages }: Props) {
  const processor = useMemo(
    () =>
      new MessageProcessor([basicCatalog], undefined, {
        version: "1.0",
        reportErrorsOnly: true,
      }),
    [],
  );
  const [surfaces, setSurfaces] = useState(() =>
    Array.from(processor.model.surfacesMap.values()),
  );

  useEffect(() => {
    const syncSurfaces = () => {
      setSurfaces(Array.from(processor.model.surfacesMap.values()));
    };
    const createdSubscription = processor.onSurfaceCreated(syncSurfaces);
    const deletedSubscription = processor.onSurfaceDeleted(syncSurfaces);

    return () => {
      createdSubscription.unsubscribe();
      deletedSubscription.unsubscribe();
      processor.dispose();
    };
  }, [processor]);

  useEffect(() => {
    try {
      processor.processMessages(messages as never[]);
      setSurfaces(Array.from(processor.model.surfacesMap.values()));
    } catch {
      // 非法的 Agent 输出只影响当前消息，不阻断整个 Chat 会话。
      setSurfaces([]);
    }
  }, [messages, processor]);

  const surface = surfaces.find((item) => item.id === surfaceId);
  if (!surface) return null;

  return <A2uiSurface surface={surface} />;
}
