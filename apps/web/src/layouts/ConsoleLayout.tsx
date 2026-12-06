import { useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Avatar, Badge, Button, Layout, Menu, Space, Tag, Typography } from "antd";
import { BulbOutlined, DashboardOutlined, FolderOpenOutlined, SettingOutlined } from "@ant-design/icons";
import styles from "./ConsoleLayout.module.less";
import { api } from "../services";

const { Header, Sider, Content } = Layout;

export function ConsoleLayout() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const selected = location.pathname.startsWith("/prompts") ? "/prompts" : location.pathname.startsWith("/projects") ? "/projects" : "/";

  const handleLogout = async () => {
    await api.logout().catch(() => undefined);
    window.location.href = "/login";
  };

  const menuItems = [
    { key: "/", icon: <DashboardOutlined />, label: <Link to="/">总览</Link> },
    {
      key: "/projects",
      icon: <FolderOpenOutlined />,
      label: <Link to="/projects">项目管理</Link>,
    },
    { key: "/prompts", icon: <BulbOutlined />, label: <Link to="/prompts">提示词库</Link> },
    { key: "/settings", icon: <SettingOutlined />, label: "系统设置" },
  ];

  return (
    <Layout className={styles.shell}>
      <Sider
        className={styles.sider}
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={246}
        theme="light"
      >
        <div className={styles.brand}>
          <span className={styles.brandMark}>ƒ</span>
          {!collapsed && "Forge"}
        </div>
        <div className={styles.workspaceSwitcher}>
          <span className={styles.workspaceIcon}>◈</span>
          {!collapsed && <span>你的工作台</span>}
        </div>
        <Menu
          className={styles.menu}
          mode="inline"
          selectedKeys={[selected]}
          items={menuItems}
        />
      </Sider>
      <Layout>
        <Header className={styles.header}>
          <Typography.Text type="secondary">
            Workspace / <b>{selected === "/prompts" ? "提示词库" : selected === "/projects" ? "项目管理" : "总览"}</b>
          </Typography.Text>
          <Space>
            <Tag color="green" variant="filled">
              <Badge status="success" /> API 在线
            </Tag>
            <Avatar style={{ background: "#f3c4a0", color: "#18211f" }}>
              YC
            </Avatar>
            <Button type="text" onClick={handleLogout}>退出</Button>
          </Space>
        </Header>
        <Content className={styles.content}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
