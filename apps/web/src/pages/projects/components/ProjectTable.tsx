import { AppstoreOutlined } from "@ant-design/icons";
import { Card, Typography } from "antd";
import { PROJECT_TABLE_COLUMNS } from "../constant";
import styles from "../less/index.module.less";
import type { Project } from "@forge/shared";
import { Link } from "react-router-dom";

export function ProjectTable({ projects }: { projects: Project[] }) {
  return (
    <Card>
      <div className={`${styles.projectList} project-list-row project-list-head`}>
        {PROJECT_TABLE_COLUMNS.map((column) => (
          <span key={column}>{column}</span>
        ))}
      </div>
      {!projects.length && <div className={styles.emptyState}>
        <AppstoreOutlined />
        <Typography.Text type="secondary">
          还没有项目记录
          <br />
          创建项目后会显示在这里。
        </Typography.Text>
      </div>}
      {projects.map((project) => <div className="project-list-row" key={project.id}>
        <Link to={`/projects/${project.id}`}>{project.title}</Link>
        <span>{project.status === "ready" ? "已完成" : project.status === "generating" ? "生成中" : "草稿"}</span>
        <span>{new Date(project.updatedAt).toLocaleDateString("zh-CN")}</span>
        <Link to={`/projects/${project.id}`}>查看</Link>
      </div>)}
    </Card>
  );
}
