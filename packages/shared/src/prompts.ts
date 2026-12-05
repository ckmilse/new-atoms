export type PromptTemplate = {
  id: string;
  title: string;
  description: string;
  prompt: string;
};

export const anniversaryPrompt: PromptTemplate = {
  id: "shiguang-tenth-anniversary",
  title: "拾光十周年庆",
  description: "一个包含品牌回顾、活动日程和模拟报名的中文单页网站。",
  prompt: `创建一个中文单页网站，主题是「拾光十周年 · 与光同行」。整体使用午夜蓝、香槟金和暖白，兼顾桌面与手机。

1. 首屏展示「10 周年」、2026 年 12 月 18 日 19:00 和「杭州 · 拾光会客厅」，点击「立即报名」滚动到报名区。
2. 十年回顾提供 2016、2019、2022、2026 四个年份按钮，选中时切换故事并高亮年份。
3. 活动日程展示 18:30 签到、19:00 十年故事、19:40 现场演出、20:30 合影。
4. 模拟报名支持姓名及 1 或 2 位到场人数。姓名为空时显示校验，提交后显示姓名、人数和「演示报名」说明。

使用 React 和 CSS。确保年份切换与表单可在预览中操作，完成后运行构建检查。`,
};


export const resumePrompt: PromptTemplate = {
  id: "personal-resume-website",
  title: "个人简历网站",
  description: "制作一页适合求职分享、手机浏览和打印的个人简历。",
  prompt: `创建一个中文个人简历单页网站，用于应聘前端开发工程师。使用明确标注的示例资料，姓名、联系方式、公司和项目都便于替换，不编造真实个人信息。

1. 顶部展示姓名、目标岗位、个人简介和联系方式。
2. 内容按核心技能、工作经历、项目经历和教育背景组织。项目写清我负责的工作和结果，没有数据时用占位提示。
3. 每段经历显示时间、角色和要点。提供可展开的项目详情，并支持键盘操作。
4. 使用克制的配色和易读的字号，兼顾桌面与手机。打印时隐藏操作按钮，展开全部项目详情，尽量防止经历卡片被分页截断。

使用 React 和 CSS，不引入外部依赖。完成构建后说明如何在预览中验证详情展开，并说明独立打开页面时可用浏览器打印或保存 PDF。`,
};

const artDesignerPrompt: PromptTemplate = {
  id: "art-designer-portfolio",
  title: "美术设计师 · 个人作品集",
  description: "展示视觉设计、插画与品牌项目，适合求职或接洽合作。",
  prompt: `创建一个中文美术设计师自我介绍网站。首屏展示姓名、设计方向和一句自我介绍。作品区放置四个明确标注为示例的案例，覆盖品牌视觉、海报、插画和界面设计。按类别筛选作品，点击卡片展开项目目标、个人职责、创意过程和成果。补充工具技能和联系区。采用留白充足的画廊式布局，用 CSS 或内联 SVG 创建可替换的作品缩略图，兼顾桌面和手机。使用 React 和 CSS，验证筛选和案例展开可操作。`,
};

const architectPrompt: PromptTemplate = {
  id: "architect-portfolio",
  title: "建筑大师 · 设计案例与理念",
  description: "以建筑案例、空间理念和设计过程介绍建筑从业者。",
  prompt: `创建一个中文建筑设计师自我介绍网站。首屏显示姓名、设计方向和对空间的设计主张。案例区包含住宅、公共建筑、城市更新三个虚构示例，标注地点、年份、项目角色和设计策略。点击案例切换概览、设计过程和空间示意图。附上职业经历、合作方式和联系方式占位内容。视觉参考建筑图册，使用米白、炭灰、细网格和 CSS 或内联 SVG 示意图。不要虚构真实获奖记录或执业资格。使用 React 和 CSS，兼顾手机浏览并验证案例切换。`,
};

const constructionWorkerPrompt: PromptTemplate = {
  id: "construction-worker-profile",
  title: "农民工 · 施工技能与工作经历",
  description: "面向工地招聘和班组合作，直观展示工种、经验与可到岗时间。",
  prompt: `创建一个中文自我介绍网站，帮助一位农民工向用工方介绍自己的施工技能和工作经历。首屏用简洁口语介绍自己会做什么、在哪些城市接活以及什么时候能到岗。技能区展示砌筑、抹灰或钢筋等可替换工种，项目经历按地点、时间、负责工作和安全做法组织。加入可点击的经验卡片和联系区，联系方式、证书和履历用示例占位，方便本人替换。语气朴实专业，尊重劳动者。采用醒目标题、大字号、清晰按钮和手机优先布局。使用 React 和 CSS，并验证经验卡片可展开。`,
};

export const builtInPrompts = [
  anniversaryPrompt,
  resumePrompt,
  artDesignerPrompt,
  architectPrompt,
  constructionWorkerPrompt,
];
