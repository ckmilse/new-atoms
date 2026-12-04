import { Link } from "react-router-dom";
import { AppstoreOutlined, CodeOutlined, ThunderboltOutlined } from "@ant-design/icons";
import { Card, Statistic, Steps, Tag, Typography } from "antd";
import { AGENT_STEPS } from "../constant";
import styles from "../less/index.module.less";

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

export function OverviewCards() {
  return (
    <>
      <div className={styles.statsGrid}>
        <Card>
          <Statistic
            title="本周构建"
            value={12}
            suffix="个"
            prefix={<ThunderboltOutlined />}
          />
        </Card>
        <Card>
          <Statistic
            title="已生成版本"
            value={28}
            suffix="个"
            prefix={<CodeOutlined />}
          />
        </Card>
        <Card>
          <Statistic title="平均首版耗时" value={46} suffix="秒" />
        </Card>
        <Card>
          <Statistic
            title="工作区状态"
            value="在线"
            styles={{ content: { color: "#2b9a66" } }}
          />
        </Card>
      </div>
      <div className={styles.overviewGrid}>
        <Card title="智能体团队" extra={<Tag color="green">4 agents</Tag>}>
          <Steps
            orientation="vertical"
            size="small"
            current={2}
            items={AGENT_STEPS.map(([title, description]) => ({
              title,
              content: description,
            }))}
          />
        </Card>
        <Card title="最近项目" extra={<Link to="/projects">查看全部</Link>}>
          <EmptyProjects />
        </Card>
      </div>
    </>
  );
}
