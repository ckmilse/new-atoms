import React from "react";
import { createRoot } from "react-dom/client";
import { App as AntApp, ConfigProvider } from "antd";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./styles.css";

function App() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#2b6953",
          borderRadius: 10,
          fontFamily: "Inter, Noto Sans SC, sans-serif",
        },
      }}
    >
      <AntApp>
        <ErrorBoundary scope="console">
          <RouterProvider router={router} />
        </ErrorBoundary>
      </AntApp>
    </ConfigProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
