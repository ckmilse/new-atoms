import { Button, Card, Form, Input, Space, Typography } from "antd";
import { RocketOutlined } from "@ant-design/icons";
import { BUILD_SUGGESTIONS } from "../constant";
import styles from "../less/index.module.less";

type Props = { loading: boolean; onSubmit: (values: { prompt: string }) => void };
export function BuildComposer({ loading, onSubmit }: Props) {
  const [form] = Form.useForm();
  return (
    <Card className={styles.buildCard}>
      <div className={styles.buildKicker}>IDEA → INTERFACE</div>
      <Typography.Title level={3}>从一句话开始构建</Typography.Title>
      <Form id="build-form" form={form} onFinish={onSubmit}>
        <Form.Item name="prompt" rules={[{ required: true, min: 3, message: "请至少描述 3 个字符" }]}>
          <Input.TextArea
            autoSize={{ minRows: 4, maxRows: 8 }}
            placeholder="描述你想构建的应用，例如：为独立设计师做一个作品集管理工具…"
          />
        </Form.Item>
        <div className={styles.composerFooter}>
          <Typography.Text type="secondary">支持自然语言 · 生成过程将实时展示</Typography.Text>
          <Button
            type="primary"
            htmlType="submit"
            loading={loading}
            icon={<RocketOutlined />}
          >
            开始构建
          </Button>
        </div>
      </Form>
      <Space wrap className={styles.suggestions}>
        {BUILD_SUGGESTIONS.map((item) => (
          <Button
            key={item}
            shape="round"
            onClick={() => form.setFieldValue("prompt", item)}
          >
            {item}
          </Button>
        ))}
      </Space>
    </Card>
  );
}
