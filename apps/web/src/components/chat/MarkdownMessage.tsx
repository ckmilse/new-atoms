import MarkdownIt from "markdown-it";
import styles from "./MarkdownMessage.module.less";

// 模型返回的内容仅作为 Markdown 解析。原始 HTML 和远程图片不进入对话 DOM。
const markdown = new MarkdownIt({ html: false, breaks: true }).disable("image");

export function MarkdownMessage({ text }: { text: string }) {
  return <div className={styles.message} dangerouslySetInnerHTML={{ __html: markdown.render(text) }} />;
}
