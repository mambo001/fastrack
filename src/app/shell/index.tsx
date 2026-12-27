import Box from "@mui/material/Box";
import { Outlet } from "react-router";

import { useTokens } from "../theme";
import { EditSheet } from "../sheets/edit-sheet";
import { GoalSheet } from "../sheets/goal-sheet";
import { BottomNav } from "./bottom-nav";

/** What every screen shares: the column it sits in and the navigation. */
export function Shell() {
  const t = useTokens();

  return (
    <Box
      sx={{
        minHeight: "100svh",
        display: "flex",
        flexDirection: "column",
        // A phone layout: on a wider screen it stays a column in the middle.
        maxWidth: 480,
        marginX: "auto",
        color: t.ink,
      }}
    >
      <Outlet />
      <BottomNav />
      <GoalSheet />
      <EditSheet />
    </Box>
  );
}
