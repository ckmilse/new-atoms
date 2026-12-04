import { Link } from "react-router-dom";
import { AppstoreOutlined, CodeOutlined, ThunderboltOutlined } from "@ant-design/icons";
import { Card, Statistic, Steps, Tag, Typography } from "antd";
import styles from "../less/index.module.less";
import type { OverviewData } from "../../../services";

function EmptyProjects() {
  return (
    <div className={styles.emptyState}>
      <AppstoreOutlined />
      <Typography.Text type="secondary">
        还没有项目记录
        <br />
        在上方输入一个想法，开始第一次构建。
      </Typography.Text>
    </div>
  );
}

export function OverviewCards({ data }: { data: OverviewData }) {
  return (
    <>
      <div className={styles.statsGrid}>
        <Card>
          <Statistic
            title="本周构建"
            value={data.stats.weeklyBuilds}
            suffix="个"
            prefix={<ThunderboltOutlined />}
          />
        </Card>
        <Card>
          <Statistic
            title="已生成版本"
            value={data.stats.generatedVersions}
            suffix="个"
            prefix={<CodeOutlined />}
          />
        </Card>
        <Card>
          <Statistic title="平均首版耗时" value={data.stats.averageFirstBuildSeconds} suffix="秒" />
        </Card>
        <Card>
          <Statistic
            title="工作区状态"
            value={data.stats.workspaceStatus === "online" ? "在线" : "离线"}
            styles={{ content: { color: "#2b9a66" } }}
          />
        </Card>
      </div>
      <div className={styles.overviewGrid}>
        <Card title="智能体团队" extra={<Tag color="green">{data.agentSteps.length} agents</Tag>}>
          <Steps
            orientation="vertical"
            size="small"
            current={2}
            items={data.agentSteps.map(({ title, description }) => ({ title, content: description }))}
          />
        </Card>
        <Card title="最近项目" extra={<Link to="/projects">查看全部</Link>}>
          {data.recentProjects.length ? data.recentProjects.map((project) => <div key={project.id}>{project.title}</div>) : <EmptyProjects />}
        </Card>
      </div>
    </>
  );
}
