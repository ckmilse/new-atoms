import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Typography } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { BuildComposer } from "./components/BuildComposer";
import { OverviewCards } from "./components/OverviewCards";
import { api } from "../../services";
import type { OverviewData } from "../../services";
import styles from "./less/index.module.less";

export function OverviewPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState<OverviewData | null>(null);

  useEffect(() => { void api.getOverview().then(setData); }, []);

  const submit = async ({ prompt }: { prompt: string }) => {
    setSubmitting(true);

    try {
      const project = await api.createProject(prompt);
      navigate(`/projects/${project.id}`, { state: { initialGeneration: true } });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className="page-heading">
        <div>
          <Typography.Title level={2}>今天，想构建什么？</Typography.Title>
          <Typography.Paragraph type="secondary">
            把一个模糊的想法交给智能体团队，快速变成可运行的应用原型。
          </Typography.Paragraph>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() =>
            document
              .getElementById("build-form")
              ?.scrollIntoView({ behavior: "smooth" })
          }
        >
          新建项目
        </Button>
      </div>
      <BuildComposer loading={submitting} onSubmit={submit} />
      {data && <OverviewCards data={data} />}
    </div>
  );
}
