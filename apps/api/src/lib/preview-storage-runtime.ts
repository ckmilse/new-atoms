// 这段脚本随每个新预览运行，由父页面代为访问已鉴权的存储 API。
export const PREVIEW_STORAGE_RUNTIME = `
(() => {
  if (window.parent === window) return;
  const pending = new Map();
  let counter = 0;
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.data?.type !== "forge:storage:reply") return;
    const result = pending.get(event.data.id);
    if (!result) return;
    pending.delete(event.data.id);
    clearTimeout(result.timer);
    if (event.data.ok) result.resolve(event.data.value);
    else result.reject(new Error(event.data.error || "保存应用数据失败"));
  });
  function request(action, key, value) {
    return new Promise((resolve, reject) => {
      const id = String(++counter);
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("Forge 存储请求超时"));
      }, 10000);
      pending.set(id, { resolve, reject, timer });
      try {
        window.parent.postMessage({ type: "forge:storage", action, id, key, value }, "*");
      } catch (error) {
        pending.delete(id);
        clearTimeout(timer);
        reject(error);
      }
    });
  }
  window.forge = Object.freeze({
    storage: Object.freeze({
      get: (key) => request("get", key),
      set: (key, value) => request("set", key, value),
    }),
  });
})();
`;
