import { Alert, Button, Card, Checkbox, Form, Input, Space, Typography } from "antd";
import { getTemplateGuide, templateFieldError } from "@forge/shared";
import { RocketOutlined } from "@ant-design/icons";
import { BUILD_SUGGESTIONS } from "../constant";
import styles from "../less/index.module.less";

type BuildValues = { prompt: string; useDetails?: boolean; details?: Record<string, string> };
type Props = { loading: boolean; initialPrompt?: string; templateId?: string; onSubmit: (values: BuildValues) => void };
export function BuildComposer({ loading, onSubmit, initialPrompt, templateId }: Props) {
  const [form] = Form.useForm<BuildValues>();
  const useDetails = Form.useWatch("useDetails", form);
  const guide = templateId ? getTemplateGuide(templateId) : undefined;
  return (
    <Card className={styles.buildCard}>
      <div className={styles.buildKicker}>IDEA → INTERFACE</div>
      <Typography.Title level={3}>从一句话开始构建</Typography.Title>
      <Form id="build-form" form={form} initialValues={{ prompt: initialPrompt }} onFinish={onSubmit}>
        <Form.Item name="prompt" rules={[{ required: true, min: 3, message: "请至少描述 3 个字符" }]}>
          <Input.TextArea
            autoSize={{ minRows: 4, maxRows: 8 }}
            placeholder="描述你想构建的应用，例如：为独立设计师做一个作品集管理工具…"
          />
        </Form.Item>
        {guide && <>
          <Alert type="info" showIcon message="图片准备" description={`${guide.images} 生成首版后，可在项目对话里添加图片。`} />
          <Form.Item name="useDetails" valuePropName="checked" style={{ marginTop: 12 }}>
            <Checkbox>使用自己的资料（留空则使用演示资料）</Checkbox>
          </Form.Item>
          {useDetails && guide.fields.map((field) => (
            <Form.Item key={field.key} name={["details", field.key]} label={field.label} required={field.required}
              extra={field.phone ? "可选。填写后可能展示在生成的网站里。" : undefined}
              rules={[{ validator: async (_, value) => {
                const error = templateFieldError(field, value);
                if (error) throw new Error(error);
              } }]}>
              <Input maxLength={500} type={field.phone ? "tel" : "text"} />
            </Form.Item>
          ))}
        </>}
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
        {BUILD_SUGGESTIONS.map(({ label, prompt }) => (
          <Button
            key={label}
            shape="round"
            onClick={() => form.setFieldValue("prompt", prompt)}
          >
            {label}
          </Button>
        ))}
      </Space>
    </Card>
  );
}
