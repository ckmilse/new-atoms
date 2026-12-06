import { useEffect, type RefObject } from "react";
import { api } from "../../../services";

const keyPattern = /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,79}$/;
const maxPendingRequests = 8;

export function usePreviewStorage(projectId: string, frame: RefObject<HTMLIFrameElement>) {
  useEffect(() => {
    let active = true;
    let pending = 0;
    async function receive(event: MessageEvent) {
      const source = frame.current?.contentWindow;
      const { data } = event;
      // 沙箱 iframe 的 origin 为 null；只信任当前预览窗口，项目 ID 始终由父页面决定。
      if (!source || event.source !== source || event.origin !== "null" || data?.type !== "forge:storage") return;
      if (typeof data.id !== "string" || data.id.length > 40 || typeof data.key !== "string" || !keyPattern.test(data.key)) return;
      if (data.action !== "get" && data.action !== "set") return;
      const reply = (result: { ok: boolean; value?: unknown; error?: string }) => {
        if (active && frame.current?.contentWindow === source) {
          source.postMessage({ type: "forge:storage:reply", id: data.id, ...result }, "*");
        }
      };
      if (pending >= maxPendingRequests) {
        reply({ ok: false, error: "存储请求过多，请稍后重试" });
        return;
      }
      pending++;
      try {
        if (data.action === "get") {
          const { value } = await api.readAppStorage(projectId, data.key);
          reply({ ok: true, value });
        } else {
          await api.writeAppStorage(projectId, data.key, data.value);
          reply({ ok: true });
        }
      } catch (error) {
        reply({ ok: false, error: error instanceof Error ? error.message : "访问应用存储失败" });
      } finally {
        pending--;
      }
    }
    window.addEventListener("message", receive);
    return () => {
      active = false;
      window.removeEventListener("message", receive);
    };
  }, [projectId, frame]);
}
