import { Button, Card, Input, Typography } from "antd";
import { ThunderboltOutlined } from "@ant-design/icons";
import styles from "../less/index.module.less";
type Props = { value: string; busy: boolean; onChange: (value: string) => void; onSubmit: () => void };
export function IterationCard({ value, busy, onChange, onSubmit }: Props) {
  return (
    <Card title="继续迭代" className={styles.iterateCard}>
      <Input.TextArea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="告诉智能体下一步怎么改，例如：把主色调改成深蓝，并增加一个导出按钮…"
        autoSize={{ minRows: 3, maxRows: 6 }}
      />
      <div className={styles.composerFooter}>
        <Typography.Text type="secondary">
          一次只描述一个可验证的改动
        </Typography.Text>
        <Button
          type="primary"
          onClick={onSubmit}
          loading={busy}
          icon={<ThunderboltOutlined />}
        >
          继续生成
        </Button>
      </div>
    </Card>
  );
}
