import { z } from "zod";

type Field = { key: string; label: string; required?: boolean; phone?: boolean };
type Guide = { images: string; fields: Field[] };
const name = { key: "name", label: "展示姓名或昵称", required: true };
const phone = { key: "phone", label: "公开联系电话", phone: true };
const guides: Record<string, Guide> = {
  "shiguang-tenth-anniversary": {
    images: "品牌标志、周年海报或活动主视觉。优先选横图。",
    fields: [
      { key: "name", label: "品牌或活动名称", required: true },
      { key: "date", label: "活动时间", required: true },
      { key: "location", label: "活动地点", required: true },
      { key: "agenda", label: "活动日程" }, phone,
    ],
  },
  "personal-resume-website": {
    images: "可选职业头像；如果想展示项目，可选一张代表性截图。",
    fields: [name, { key: "role", label: "目标岗位", required: true },
      { key: "experience", label: "代表经历或项目", required: true }, phone],
  },
  "art-designer-portfolio": {
    images: "选一张代表作品作为封面，例如海报、插画或品牌视觉。",
    fields: [name, { key: "direction", label: "设计方向", required: true },
      { key: "project", label: "代表作品及本人职责", required: true }, phone],
  },
  "architect-portfolio": {
    images: "选一张有权展示的建筑照片、效果图或平面示意图。",
    fields: [name, { key: "direction", label: "建筑设计方向", required: true },
      { key: "project", label: "案例名称、年份和本人职责", required: true }, phone],
  },
  "construction-worker-profile": {
    images: "选一张施工成果或作业照片。上传前遮挡他人面孔、身份证件和工牌。",
    fields: [name, { key: "trade", label: "擅长工种", required: true },
      { key: "city", label: "意向城市或可到岗时间", required: true }, phone],
  },
};

export const templateDetailsSchema = z.object({
  id: z.string(),
  values: z.record(z.string().max(500)),
});
export type TemplateDetails = z.infer<typeof templateDetailsSchema>;

export function getTemplateGuide(id: string) {
  return Object.hasOwn(guides, id) ? guides[id] : undefined;
}

export function templateFieldError(field: Field, input?: string) {
  const value = input?.trim() ?? "";
  if (!value) return field.required ? `请填写${field.label}` : undefined;
  if (field.phone) {
    // 只检查常见电话写法，地区号码规则和号码归属仍由用户确认。
    const digits = value.replace(/\D/g, "").length;
    if (!/^\+?[\d ()-]+$/.test(value) || digits < 7 || digits > 15) return "请输入有效的联系电话格式";
  }
  return undefined;
}

export function applyTemplateDetails(prompt: string, details?: TemplateDetails) {
  if (!details) return { prompt };
  const guide = getTemplateGuide(details.id);
  if (!guide) return { error: "无法识别模板资料" };
  const entries: string[] = [];
  for (const field of guide.fields) {
    const value = details.values[field.key]?.trim();
    const error = templateFieldError(field, value);
    if (error) return { error };
    if (value) entries.push(`${field.label}：${value}`);
  }
  const result = `${prompt}\n\n以下为用户确认可用于网页的资料，请用它们替换相关示例。没有提供的信息用明确占位，不编造真实资料。若用户没有提供公开联系电话，省略真实电话号码。\n${entries.join("\n")}`;
  return result.length > 20000 ? { error: "提示词与资料合计不能超过 20,000 个字符" } : { prompt: result };
}
