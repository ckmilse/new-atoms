import { useEffect, useState } from "react";
import { Alert, Button, Card, Form, Input, Typography } from "antd";
import { LockOutlined, UserOutlined } from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../../services";
import { getLoginRedirect } from "./util";
import styles from "./less/index.module.less";

type LoginValues = { username: string; password: string };

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void api
      .getSession()
      .then((session) => {
        if (session.authenticated) navigate("/", { replace: true });
      })
      .catch(() => undefined);
  }, [navigate]);

  const handleSubmit = async ({ username, password }: LoginValues) => {
    setLoading(true);
    setError("");
    try {
      await api.login(username, password);
      const target = getLoginRedirect(location.state);
      navigate(target, { replace: true });
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "登录失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.ambient} />
      <Card className={styles.card} bordered={false}>
        <div className={styles.brand}>
          <span>ƒ</span>
          <Typography.Title level={2}>Forge</Typography.Title>
        </div>
        <Typography.Text className={styles.kicker}>CONSOLE ACCESS</Typography.Text>
        <Typography.Title level={3}>欢迎回来</Typography.Title>
        <Typography.Paragraph type="secondary">
          登录你的工作台，继续管理 AI 产品构建流程。
        </Typography.Paragraph>
        {error && <Alert className={styles.alert} type="error" showIcon message={error} />}
        <Form<LoginValues>
          layout="vertical"
          requiredMark={false}
          initialValues={{ username: "newAtoms" }}
          onFinish={handleSubmit}
        >
          <Form.Item
            label="账号"
            name="username"
            rules={[{ required: true, message: "请输入账号" }]}
          >
            <Input
              size="large"
              prefix={<UserOutlined />}
              placeholder="请输入账号"
              autoComplete="username"
            />
          </Form.Item>
          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: "请输入密码" }]}
          >
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder="请输入密码"
              autoComplete="current-password"
            />
          </Form.Item>
          <Button size="large" type="primary" htmlType="submit" block loading={loading}>
            登录控制台
          </Button>
        </Form>
      </Card>
    </main>
  );
}
