import { useEffect, useState } from "react";
import { Alert, Button, Card, Empty, Form, Input, Modal, Space, Spin, Typography } from "antd";
import { useNavigate } from "react-router-dom";
import { getTemplateGuide, type PromptTemplate } from "@forge/shared";
import { api } from "../../services";
import styles from "./less/index.module.less";

type PromptFields = Omit<PromptTemplate, "id">;

export function PromptsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<PromptTemplate[]>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form] = Form.useForm<PromptFields>();

  async function load() {
    setError("");
    try { setItems(await api.getPrompts()); }
    catch { setError("提示词加载失败，请重试。"); }
  }

  useEffect(() => { void load(); }, []);

  async function save(values: PromptFields) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await api.createPrompt(values);
      form.resetFields();
      setEditing(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "提示词保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className="page-heading">
        <div>
          <Typography.Title level={2}>提示词库</Typography.Title>
          <Typography.Paragraph type="secondary">选择一个示例，带入新建项目后继续编辑。</Typography.Paragraph>
        </div>
        {api.realMode && <Button type="primary" onClick={() => { setError(""); setEditing(true); }}>新增提示词</Button>}
      </div>
      {error && !editing && <Alert showIcon type="error" message={error} action={<Button onClick={() => void load()}>重试</Button>} />}
      {!items && !error && <Spin />}
      {items?.length === 0 && <Empty description="还没有提示词" />}
      <div className={styles.grid}>
        {items?.map((item) => {
          const guide = getTemplateGuide(item.id);
          return (
          <Card key={item.id} title={item.title}>
            {item.description && <Typography.Paragraph type="secondary">{item.description}</Typography.Paragraph>}
            {guide && <>
              <Typography.Paragraph><strong>准备资料：</strong>{guide.fields.map((field) => field.label).join("、")}</Typography.Paragraph>
              <Typography.Paragraph type="secondary"><strong>图片建议：</strong>{guide.images}</Typography.Paragraph>
            </>}
            <Typography.Paragraph className={styles.prompt}>{item.prompt}</Typography.Paragraph>
            <Space>
              <Button type="primary" onClick={() => navigate("/", { state: { prompt: item.prompt, templateId: item.id } })}>使用提示词</Button>
            </Space>
          </Card>
          );
        })}
      </div>
      <Modal title="新增提示词" open={editing} onCancel={() => { if (!saving) setEditing(false); }}
        onOk={form.submit} confirmLoading={saving} okText="保存" cancelText="取消">
        {error && <Alert showIcon type="error" message={error} />}
        <Form form={form} layout="vertical" onFinish={save}>
          <Form.Item name="title" label="标题" rules={[{ required: true, whitespace: true }]}><Input maxLength={80} /></Form.Item>
          <Form.Item name="description" label="简介"><Input maxLength={300} /></Form.Item>
          <Form.Item name="prompt" label="提示词" rules={[{ required: true, whitespace: true, min: 3 }]}>
            <Input.TextArea rows={7} maxLength={20000} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
