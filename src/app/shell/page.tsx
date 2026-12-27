import type { ReactNode } from "react";
import Box from "@mui/material/Box";

import { rem } from "../theme";

/** Applies from the width of an ordinary phone upwards. */
export const NOT_NARROW = "@media (min-width: 380px)";
/** Applies on a short screen, where every row gives up a few pixels. */
export const SHORT = "@media (max-height: 700px)";

interface PageProps {
  title: string;
  children: ReactNode;
}

/** A screen: its title, and its content filling the room above the navigation. */
export function Page({ title, children }: PageProps) {
  return (
    <>
      <Box
        component="header"
        sx={{
          padding: "calc(20px + env(safe-area-inset-top)) 20px 4px",
          [NOT_NARROW]: { paddingLeft: "24px", paddingRight: "24px" },
          [SHORT]: { paddingTop: "calc(14px + env(safe-area-inset-top))" },
        }}
      >
        <Box
          component="h1"
          sx={{
            margin: 0,
            fontSize: rem(22),
            lineHeight: rem(32),
            fontWeight: 500,
            [NOT_NARROW]: { fontSize: rem(26) },
          }}
        >
          {title}
        </Box>
      </Box>
      <Box
        component="main"
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          padding: "0 20px",
          [NOT_NARROW]: { paddingLeft: "24px", paddingRight: "24px" },
        }}
      >
        {children}
      </Box>
    </>
  );
}
