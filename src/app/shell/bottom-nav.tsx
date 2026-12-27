import Box from "@mui/material/Box";
import { NavLink } from "react-router";

import { rem, useTokens } from "../theme";
import { Icon, type IconName } from "./icons";
import { ToastSlot } from "./toast";

const TABS: readonly { label: string; to: string; icon: IconName }[] = [
  { label: "Today", to: "/", icon: "today" },
  { label: "History", to: "/history", icon: "history" },
  { label: "Insights", to: "/insights", icon: "insights" },
  { label: "Settings", to: "/settings", icon: "settings" },
];

export function BottomNav() {
  const t = useTokens();

  return (
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        // Stays at the bottom of the screen while a long page scrolls, and
        // takes up room of its own, so nothing ends up underneath it.
        position: "sticky",
        bottom: 0,
        zIndex: 2,
        display: "flex",
        bgcolor: t.surface,
        borderTop: `1px solid ${t.line}`,
        padding: "8px 8px calc(12px + env(safe-area-inset-bottom))",
      }}
    >
      <ToastSlot kind="nav" inset={16} />
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === "/"}
          style={({ isActive }) => ({
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 4,
            padding: "4px 0",
            borderRadius: 12,
            textDecoration: "none",
            color: isActive ? t.primary : t.ink2,
            fontSize: rem(12),
            lineHeight: rem(16),
            fontWeight: isActive ? 500 : 400,
          })}
        >
          {({ isActive }) => (
            <>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 56,
                  height: 30,
                  borderRadius: 15,
                  background: isActive ? t.tint : "transparent",
                }}
              >
                <Icon name={tab.icon} size={22} />
              </span>
              <span>{tab.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </Box>
  );
}
