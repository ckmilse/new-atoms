import { Navigate, createBrowserRouter, useLocation } from "react-router-dom";
import { Spin } from "antd";
import { useEffect, useState } from "react";
import { ConsoleLayout } from "../layouts/ConsoleLayout";
import { LoginPage } from "../pages/login";
import { OverviewPage } from "../pages/overview";
import { ProjectDetailPage } from "../pages/project-detail";
import { PromptsPage } from "../pages/prompts";
import { ProjectsPage } from "../pages/projects";
import { api } from "../services";

function ProtectedConsole() {
  const location = useLocation();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    void api.getSession().then((session) => setAuthenticated(session.authenticated)).catch(() => setAuthenticated(false));
  }, []);

  if (authenticated === null) return <Spin fullscreen tip="正在验证登录状态" />;
  if (!authenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <ConsoleLayout />;
}

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <ProtectedConsole />,
    children: [
      { path: "/", element: <OverviewPage /> },
      { path: "/prompts", element: <PromptsPage /> },
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/projects/:id", element: <ProjectDetailPage /> },
    ],
  },
]);
