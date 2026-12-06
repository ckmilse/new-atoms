import { useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { Alert, Button, Card, Empty, Input, Select, Space, Spin, Typography } from "antd";
import { MarkdownMessage } from "../../components/chat/MarkdownMessage";
import { api } from "../../services";
import type { ProjectDetail } from "../../services";
import { usePreviewStorage } from "./util/preview-storage";
import styles from "./less/index.module.less";

export function ProjectDetailPage() {
  const { id } = useParams();
  return id ? <ProjectWorkspace key={id} id={id} /> : null;
}

function ProjectWorkspace({ id }: { id: string }) {
  const { state } = useLocation();
  const [project, setProject] = useState<ProjectDetail>();
  const [attachment, setAttachment] = useState<File>();
  const [prompt, setPrompt] = useState("");
  const [selectedVersion, selectVersion] = useState<string>();
  const [preview, setPreview] = useState<{ id: string; html: string }>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const initialStarted = useRef(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const previewFrame = useRef<HTMLIFrameElement>(null);
  usePreviewStorage(id, previewFrame);
  const chatEnd = useRef<HTMLDivElement>(null);
  const running = project?.status === "generating";
  const busy = running || submitting;
  // 查看历史版本时，选中的版本也是下一轮修改的基准。
  const versionId = selectedVersion ?? project?.currentVersion;

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const detail = await api.getProject(id);
        if (!active) return;
        setProject(detail);
        // 首次生成复用项目 ID 作为请求 ID，刷新后不会重复创建首版。
        if (!initialStarted.current && state?.initialGeneration && detail.status === "draft" && api.realMode) {
          initialStarted.current = true;
          try {
            await api.startGeneration(id, detail.prompt, id);
            const started = await api.getProject(id);
            if (active) setProject(started);
          }
          catch (error) { if (active) setError(error instanceof Error ? error.message : "首次生成无法启动"); }
        }
      } catch (error) {
        if (active) setError(error instanceof Error ? error.message : "项目加载失败");
      } finally {
        // 正在生成时用较短间隔兜底，空闲时减少项目详情请求。
        if (active && api.realMode) timer = setTimeout(load, running ? 5_000 : 30_000);
      }
    };
    void load();
    return () => { active = false; clearTimeout(timer); };
  }, [id, state, running]);

  useEffect(() => {
    if (!versionId || !api.realMode) return;
    let active = true;
    // 新产物加载成功前保留当前预览，过期请求不得覆盖最新选择。
    api.getPreview(id, versionId).then(({ html }) => {
      if (active) setPreview({ id: versionId, html });
    }).catch((error: Error) => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [id, versionId]);

  const latestTask = project?.tasks?.at(-1);
  // SSE 更新生成日志，项目查询负责同步最终版本和恢复刷新后的状态。
  const activeTaskId = latestTask?.status === "running" ? latestTask.id : undefined;
  useEffect(() => {
    if (!activeTaskId) return;
    let active = true;
    const stop = api.trackTask(id, activeTaskId, (task) => {
      if (task.status === "running") {
        setProject((current) => current && {
          ...current, tasks: current.tasks?.map((entry) => entry.id === task.id ? task : entry),
        });
        return;
      }

      // 终态事件到达后马上拿完整版本信息；拉取失败时由定时查询补上。
      void api.getProject(id).then((detail) => {
        if (active) setProject(detail);
      }).catch(() => undefined);
    });
    return () => {
      active = false;
      stop();
    };
  }, [id, activeTaskId]);
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "nearest" });
  }, [latestTask?.id, latestTask?.logs.length, latestTask?.status]);

  const submit = async (value: string, baseVersionId = versionId) => {
    const instruction = value.trim() || (attachment ? "请把附件图片放到页面的主要内容区域。" : "");
    if (busy || instruction.length < 3) return;
    setSubmitting(true);
    setError("");
    try {
      const image = attachment ? await new Promise<{ name: string; data: string }>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("无法读取图片，请重新选择"));
        reader.onload = () => resolve({ name: attachment.name.slice(0, 255), data: String(reader.result).split(",")[1] ?? "" });
        reader.readAsDataURL(attachment);
      }) : undefined;
      await api.startGeneration(id, instruction, crypto.randomUUID(), baseVersionId, image);
      setAttachment(undefined);
      setPrompt("");
      selectVersion(undefined);
      setProject(await api.getProject(id));
    } catch (error) {
      setError(error instanceof Error ? error.message : "生成请求失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <Typography.Title level={2}>{project?.title ?? "项目工作台"}</Typography.Title>
      {error && <Alert showIcon type="error" message={error} closable onClose={() => setError("")} />}
      <div className={styles.workspace}>
        <Card title="项目对话" className={styles.chat}>
          <div className={styles.thread} role="log" aria-label="项目对话记录">
            {project && !project.tasks?.length && (
              <div className={styles.userMessage}>{project.prompt}</div>
            )}
            {project?.tasks?.map((task) => (
              <div key={task.id} className={styles.turn}>
                <div className={styles.userMessage}>{task.prompt}{task.imageName && <div>图片 · {task.imageName}</div>}</div>
                <Space direction="vertical" size={4} className={styles.agentMessage}>
                  {task.status === "running" && (
                    <Space role="status" aria-live="polite">
                      <Spin size="small" />
                      <Typography.Text type="secondary">{task.logs.at(-1) ?? "正在生成应用"}</Typography.Text>
                    </Space>
                  )}
                  {task.status === "complete" && (
                    <div className={styles.completedMessage}>
                      <MarkdownMessage text={project.versions?.find((version) => version.id === task.versionId)?.summary || "预览已生成"} />
                    </div>
                  )}
                  {task.status === "failed" && <>
                    <Typography.Text type="danger">{task.error ?? "生成失败"}</Typography.Text>
                    {task.imageName
                      ? <Typography.Text type="secondary">请重新附上图片后发送。</Typography.Text>
                      : <Button size="small" disabled={busy} onClick={() => void submit(task.prompt, task.baseVersionId ?? versionId)}>重试</Button>}
                  </>}
                </Space>
              </div>
            ))}
            <div ref={chatEnd} />
          </div>
          <form className={styles.composer} onSubmit={(event) => { event.preventDefault(); void submit(prompt); }}>
            <Input.TextArea aria-label="应用需求" placeholder="描述你想修改的内容…" rows={3}
              value={prompt} maxLength={20000} onChange={(event) => setPrompt(event.target.value)}
              onPressEnter={(event) => {
                if (event.shiftKey || event.nativeEvent.isComposing) return;
                event.preventDefault();
                void submit(prompt);
              }}
            />
            <Button disabled={busy || !api.realMode} onClick={() => imageInput.current?.click()}>添加图片</Button>
            <input ref={imageInput} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 1024 * 1024) {
                setError("请选择不超过 1 MB 的 PNG、JPEG 或 WebP 图片");
                return;
              }
              setError("");
              setAttachment(file);
            }} />
            {attachment && <Button disabled={busy} onClick={() => setAttachment(undefined)}>移除 {attachment.name}</Button>}
            <Button type="primary" htmlType="submit" loading={busy} disabled={!project || (prompt.trim().length < 3 && !(attachment && !prompt.trim())) || !api.realMode}>
              发送
            </Button>
            {project?.status === "draft" && api.realMode && <Button disabled={busy} onClick={() => void submit(project.prompt)}>开始生成</Button>}
          </form>
        </Card>
        <Card title="应用预览" className={styles.preview} extra={
          !!project?.versions?.length && <Select aria-label="预览版本" value={preview?.id ?? versionId}
            options={project.versions.map((version) => ({ value: version.id, label: `v${version.number}` }))}
            onChange={selectVersion} />
        }>
          {/* 允许 React 接收表单提交事件，预览文档的 CSP 仍禁止表单导航请求。 */}
          {busy && preview && (
            <Alert type="info" role="status" icon={<Spin size="small" />} showIcon
              message="正在生成新版本，当前预览仍可操作" />
          )}
          {preview ? <iframe ref={previewFrame} key={preview.id} className={styles.frame} title="生成应用预览" sandbox="allow-scripts allow-forms" srcDoc={preview.html} />
            : busy ? (
              <div className={styles.previewLoading} role="status">
                <Spin />
                <Typography.Text type="secondary">正在生成首版预览</Typography.Text>
              </div>
            ) : <Empty description={api.realMode ? "生成后将在这里显示网页" : "切换到真实 API 模式以生成预览"} />}
        </Card>
      </div>
    </div>
  );
}
