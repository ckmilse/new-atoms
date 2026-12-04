import { Card, Space, Tag, Typography } from "antd";
import styles from "../less/index.module.less";
export function PreviewCard({ prompt }: { prompt: string }) {
  return (
    <Card
      className={styles.previewCard}
      title="Live Preview"
      extra={<Tag color="green">v1 · 预览</Tag>}
    >
      <div className={styles.browserBar}>
        ●　●　● <span>preview.forge.local</span>
      </div>
      <div className={styles.previewBody}>
        <Typography.Text type="secondary">YOUR GENERATED APP</Typography.Text>
        <Typography.Title level={1}>把想法变成下一步。</Typography.Title>
        <Typography.Paragraph>{prompt}</Typography.Paragraph>
        <Space>
          <Card size="small">
            <b>01</b>
            <br />
            <Typography.Text type="secondary">清晰的核心流程</Typography.Text>
          </Card>
          <Card size="small">
            <b>02</b>
            <br />
            <Typography.Text type="secondary">真实可操作的状态</Typography.Text>
          </Card>
          <Card size="small">
            <b>03</b>
            <br />
            <Typography.Text type="secondary">随时继续迭代</Typography.Text>
          </Card>
        </Space>
      </div>
    </Card>
  );
}
