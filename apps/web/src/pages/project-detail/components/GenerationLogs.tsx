import { Card, Tag } from "antd";
import type { GenerationEvent } from "@forge/shared";
import styles from "../less/index.module.less";
export function GenerationLogs({ events }: { events: GenerationEvent[] }) {
  if (!events.length) return null;

  return (
    <Card title="生成日志" className={styles.logsCard}>
      {events.map((event, index) => (
        <div className={styles.logLine} key={index}>
          <Tag color={event.type === "error" ? "red" : "green"}>
            {event.type}
          </Tag>
          {event.type === "complete"
            ? "第一版预览已生成"
            : event.message ?? event.content}
        </div>
      ))}
    </Card>
  );
}
