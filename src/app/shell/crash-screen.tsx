import Box from "@mui/material/Box";
import type { FallbackProps } from "react-error-boundary";

import { rem, useTokens } from "../theme";
import { ActionButton } from "../ui";

/**
 * What is shown in place of the app when a screen fails to draw. It leans on
 * nothing but the theme, since whatever else there is may be what failed.
 */
export function CrashScreen({ error }: FallbackProps) {
  const t = useTokens();
  const detail = error instanceof Error ? error.message : String(error);

  return (
    <Box
      role="alert"
      sx={{
        minHeight: "100svh",
        maxWidth: 480,
        marginX: "auto",
        boxSizing: "border-box",
        padding: "24px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: "12px",
        color: t.ink,
      }}
    >
      <Box
        component="h1"
        sx={{
          margin: 0,
          fontSize: rem(22),
          lineHeight: rem(28),
          fontWeight: 500,
        }}
      >
        Something went wrong
      </Box>
      <Box
        component="p"
        sx={{ margin: 0, fontSize: rem(16), lineHeight: rem(24), color: t.ink2 }}
      >
        The app ran into a problem and stopped. Reloading usually puts it
        right, and does not touch the fasts stored on this device.
      </Box>
      {detail && (
        <Box
          component="p"
          sx={{
            margin: 0,
            padding: "10px 12px",
            borderRadius: "12px",
            bgcolor: t.surface,
            border: `1px solid ${t.cardLine}`,
            fontFamily: "ui-monospace, Menlo, Consolas, monospace",
            fontSize: rem(13),
            lineHeight: rem(18),
            color: t.ink2,
            overflowWrap: "anywhere",
          }}
        >
          {detail}
        </Box>
      )}
      <Box sx={{ marginTop: "12px" }}>
        <ActionButton variant="filled" onClick={() => window.location.reload()}>
          Reload
        </ActionButton>
      </Box>
    </Box>
  );
}
