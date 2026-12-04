import { useState } from "react";
import { useParams } from "react-router-dom";
import { Badge, Button, Space, Tag, Typography } from "antd";
import type { GenerationEvent } from "@forge/shared";
import { PreviewCard } from "./components/PreviewCard";
import { WorkflowCard } from "./components/WorkflowCard";
import { IterationCard } from "./components/IterationCard";
import { GenerationLogs } from "./components/GenerationLogs";
import { subscribeGeneration } from "./util";
import styles from "./less/index.module.less";

export function ProjectDetailPage() {
  const { id } = useParams();
  const [prompt, setPrompt] = useState("");
  const [events, setEvents] = useState<GenerationEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const project = {
    id: id ?? "",
    title: "新建应用项目",
    prompt: "你的自然语言需求",
  };

  const build = () => {
    if (busy || prompt.trim().length < 3) return;

    setBusy(true);
    setEvents([]);
    subscribeGeneration(
      project.id,
      (event) => setEvents((current) => [...current, event]),
      () => setBusy(false),
    );
  };

  return (
    <div className={styles.page}>
      <div className="page-heading">
        <div>
          <Typography.Text type="secondary">项目 / {id}</Typography.Text>
          <Typography.Title level={2}>{project.title}</Typography.Title>
          <Typography.Text type="secondary">
            智能体生成工作台 · 实时预览
          </Typography.Text>
        </div>
        <Space>
          <Badge status="success" text="在线预览" />
          <Button>分享</Button>
          <Button type="primary">发布</Button>
        </Space>
      </div>
      <div className={styles.detailGrid}>
        <PreviewCard prompt={project.prompt} />
        <WorkflowCard busy={busy} />
      </div>
      <IterationCard
        value={prompt}
        busy={busy}
        onChange={setPrompt}
        onSubmit={build}
      />
      <GenerationLogs events={events} />
    </div>
  );
}
