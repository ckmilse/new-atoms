import { createBrowserRouter } from "react-router-dom";
import { ConsoleLayout } from "../layouts/ConsoleLayout";
import { OverviewPage } from "../pages/overview";
import { ProjectDetailPage } from "../pages/project-detail";
import { ProjectsPage } from "../pages/projects";

export const router = createBrowserRouter([
  {
    element: <ConsoleLayout />,
    children: [
      { path: "/", element: <OverviewPage /> },
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/projects/:id", element: <ProjectDetailPage /> },
    ],
  },
]);
