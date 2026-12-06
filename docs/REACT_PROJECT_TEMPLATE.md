# Forge React 项目模板

本文件是 Forge 生成智能体的项目约定。适用于首次生成和后续迭代。每轮以当前任务工作区中的文件为准。

## 目录与编辑权限

```text
/
├── index.html             # Forge 管理，HTML 模板
├── src/
│   ├── main.tsx            # Forge 管理，React 挂载入口
│   ├── App.tsx             # 可编辑，页面根组件
│   ├── styles.css          # 可编辑，应用样式
│   └── components/         # 可选，可创建、修改和删除组件
└── package.json            # 若存在则由 Forge 管理
```

- 必须保留 `src/App.tsx` 的默认导出和 `src/styles.css`。
- 可在 `src/` 下新增应用自己的 `.ts`、`.tsx` 和 `.css` 文件，使用相对路径导入。
- `index.html`、`src/main.tsx`、依赖清单、锁文件和构建配置由 Forge 管理。模型通过工具修改应用源码。
- 可用库为 `react` 和 `react-dom`。额外库仅在当前任务明确提供时使用。不得自行安装依赖或从 CDN 加载脚本。

## 初始化文件

### `index.html` · 平台管理

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Forge 预览</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

这里的模块入口供构建阶段使用。Forge 在最终 HTML 中以内联构建产物替换它。

### `src/main.tsx` · 平台管理

```tsx
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing React root");

createRoot(root).render(<App />);
```

### `src/App.tsx` · 模型编辑

```tsx
import React from "react";

export default function App() {
  return (
    <main className="app">
      <h1>新应用</h1>
    </main>
  );
}
```

首次生成时将初始化内容替换为符合用户需求的应用。后续迭代在现有源码上修改，保留与本轮需求无关的交互。

### `src/styles.css` · 模型编辑

```css
*, *::before, *::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: system-ui, sans-serif;
}

button, input, select, textarea {
  font: inherit;
}
```

## 运行约定

- 应用在沙箱 iframe 内运行。用 React state 管理交互，使用本地示例数据展示需要数据的功能。当前预览契约不依赖外部 API、跨页访问、浏览器持久化存储或控制台会话。
- 资源应随源码构建并进入单页产物。需要图形时可使用 CSS、内联 SVG 或受支持的内嵌资源。避免引用机器路径和远程资源。
- 最终预览产物是自包含的 `index.html`，由 Forge 打包并内联 React、应用脚本和 CSS。React 挂载在预览文档自己的 `#root` 中。模型提交的是 React 源文件。

## 工具流程

1. 用 `list_files` 确认工作区，再用 `read_files` 读取待改文件。迭代时以工作区版本为基准。
2. 用 `write_files` 写入完整文件。仅移除已确认无需保留的文件，并通过 `delete_files` 处理。
3. 调用 `build_preview`。根据返回的文件、行列号和错误信息修复，再次构建。
4. 构建通过后，说明用户现在可以在预览里看到或操作什么。若还有构建错误，说明失败原因。版本提交与产物保存由 Forge 处理。
