import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Files,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import "./WorkspaceLayout.css";

function WorkspaceLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const closeMobileMenu = () => setMobileOpen(false);
  const sidebarClassName = [
    "workspace-sidebar",
    collapsed ? "is-collapsed" : "",
    mobileOpen ? "is-mobile-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="workspace-shell">
      <aside className={sidebarClassName} id="workspace-sidebar">
        <div className="workspace-sidebar-top">
          <div className="workspace-brand" title="PageCraft">
            <span className="workspace-brand-mark" aria-hidden="true">
              P
            </span>
            <span className="workspace-brand-name">
              Page<span>Craft</span>
            </span>
          </div>
          <button
            type="button"
            className="workspace-collapse-toggle"
            onClick={() => setCollapsed((current) => !current)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={19} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={19} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="workspace-mobile-close"
            onClick={closeMobileMenu}
            aria-label="Close menu"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className="workspace-nav" aria-label="Main navigation">
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `workspace-nav-link${isActive ? " is-active" : ""}`
            }
            title="Dashboard"
            onClick={closeMobileMenu}
          >
            <LayoutDashboard size={19} aria-hidden="true" />
            <span>Dashboard</span>
          </NavLink>
          <NavLink
            to="/templates"
            className={({ isActive }) =>
              `workspace-nav-link${isActive ? " is-active" : ""}`
            }
            title="Templates"
            onClick={closeMobileMenu}
          >
            <Files size={19} aria-hidden="true" />
            <span>Templates</span>
          </NavLink>
        </nav>

        <button
          type="button"
          className="workspace-logout"
          onClick={() => {
            localStorage.removeItem("token");
            navigate("/login", { replace: true });
          }}
          title="Logout"
        >
          <LogOut size={19} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </aside>

      {mobileOpen && (
        <button
          type="button"
          className="workspace-backdrop"
          onClick={closeMobileMenu}
          aria-label="Close menu"
        />
      )}

      <div className="workspace-main">
        <header className="workspace-mobile-header">
          <button
            type="button"
            className="workspace-mobile-menu-toggle"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            aria-controls="workspace-sidebar"
          >
            <Menu size={22} aria-hidden="true" />
          </button>
          <span className="workspace-mobile-brand">
            Page<span>Craft</span>
          </span>
        </header>
        <Outlet />
      </div>
    </div>
  );
}

export default WorkspaceLayout;
