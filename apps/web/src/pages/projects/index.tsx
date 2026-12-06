import { Button, Typography } from "antd";
import { useEffect, useState } from "react";
import { PlusOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";
import { ProjectTable } from "./components/ProjectTable";
import { getProjectStatusLabel } from "./util";
import styles from "./less/index.module.less";
import { api } from "../../services";
import type { Project } from "@forge/shared";

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  useEffect(() => { void api.getProjects().then(setProjects); }, []);
  return (
    <div className={styles.page}>
      <div className="page-heading">
        <div>
          <Typography.Title level={2}>项目管理</Typography.Title>
          <Typography.Text type="secondary">
            查看和继续你的所有构建任务。
          </Typography.Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />}>
          <Link to="/">新建项目</Link>
        </Button>
      </div>
      <ProjectTable projects={projects} />
      <span className="sr-only">
        状态示例：{getProjectStatusLabel("ready")}
      </span>
    </div>
  );
}
