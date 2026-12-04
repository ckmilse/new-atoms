import { Card, Progress, Steps, Tag } from "antd";
import { WORKFLOW_STEPS } from "../constant";
export function WorkflowCard({ busy }: { busy: boolean }) {
  const steps = WORKFLOW_STEPS.map(([title, description]) => ({
    title,
    content: description,
  }));

  return (
    <Card
      title="智能体工作流"
      extra={
        busy ? (
          <Tag color="processing">生成中</Tag>
        ) : (
          <Tag color="green">已完成</Tag>
        )
      }
    >
      <Steps orientation="vertical" current={busy ? 2 : 3} items={steps} />
      <Progress
        percent={busy ? 58 : 100}
        status={busy ? "active" : "success"}
      />
    </Card>
  );
}
