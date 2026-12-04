import { Component, type ErrorInfo, type ReactNode } from "react";
import { Alert, Button, Result } from "antd";

type Props = {
  children: ReactNode;
  scope: "console" | "chat";
};

type State = {
  hasError: boolean;
};

/**
 * 将渲染异常限制在对应区域，避免一张异常的 Agent 卡片让整个控制台白屏。
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // 生产环境可在这里接入统一错误监控，但不要记录用户输入或模型原文。
    console.error("UI rendering error", { error, componentStack: info.componentStack });
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    if (this.props.scope === "chat") {
      return (
        <Alert
          type="warning"
          showIcon
          message="这条智能体卡片暂时无法展示"
          description="你仍然可以继续查看文本消息或重试当前内容。"
          action={<Button onClick={this.handleRetry}>重试</Button>}
        />
      );
    }

    return (
      <Result
        status="error"
        title="控制台暂时无法加载"
        subTitle="请重试；如果问题持续存在，请联系管理员。"
        extra={<Button onClick={this.handleRetry}>重新加载</Button>}
      />
    );
  }
}
