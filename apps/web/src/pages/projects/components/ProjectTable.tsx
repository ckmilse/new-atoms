import { AppstoreOutlined } from "@ant-design/icons";
import { Card, Typography } from "antd";
import { PROJECT_TABLE_COLUMNS } from "../constant";
import styles from "../less/index.module.less";

export function ProjectTable() {
  return (
    <Card>
      <div className={`${styles.projectList} project-list-row project-list-head`}>
        {PROJECT_TABLE_COLUMNS.map((column) => (
          <span key={column}>{column}</span>
        ))}
      </div>
      <div className={styles.emptyState}>
        <AppstoreOutlined />
        <Typography.Text type="secondary">
          还没有项目记录
          <br />
          创建项目后会显示在这里。
        </Typography.Text>
      </div>
    </Card>
  );
}
