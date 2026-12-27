import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import type { SxProps, Theme } from "@mui/material/styles";

import { SHORT } from "./shell/page";
import { rem, useTokens } from "./theme";

/** How keyboard focus shows on the app's own buttons. */
export const focusRing = (color: string) => ({
  "&.Mui-focusVisible": { outline: `2px solid ${color}`, outlineOffset: 2 },
});

/** The same for rows that fill their card or sheet from edge to edge. */
export const insetFocusRing = (color: string) => ({
  "&.Mui-focusVisible": { outline: `2px solid ${color}`, outlineOffset: -2 },
});

/** For words that a screen reader should say and the screen need not show. */
export const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
} as const;

interface CardProps {
  children: ReactNode;
  sx?: SxProps<Theme>;
}

/** A panel that groups rows or holds one block of content. */
export function Card({ children, sx }: CardProps) {
  const t = useTokens();
  return (
    <Box
      sx={[
        {
          bgcolor: t.surface,
          border: `1px solid ${t.cardLine}`,
          borderRadius: "16px",
          overflow: "hidden",
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}

/** The hairline between two rows of a card. */
export function RowDivider() {
  const t = useTokens();
  return <Box sx={{ height: "1px", marginX: "16px", bgcolor: t.line }} />;
}

interface ActionButtonProps {
  /** filled for the step the screen is asking for, outlined otherwise. */
  variant: "filled" | "outlined";
  onClick: () => void;
  children: ReactNode;
}

/** The one full-width action at the bottom of a screen. */
export function ActionButton({ variant, onClick, children }: ActionButtonProps) {
  const t = useTokens();
  const filled = variant === "filled";

  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        width: "100%",
        height: 52,
        borderRadius: "26px",
        boxSizing: "border-box",
        border: filled ? 0 : `1.5px solid ${t.primary}`,
        bgcolor: filled ? t.primary : "transparent",
        color: filled ? t.onPrimary : t.primary,
        fontFamily: "inherit",
        fontSize: rem(16),
        lineHeight: rem(24),
        fontWeight: 500,
        letterSpacing: "0.1px",
        [SHORT]: { height: 48, borderRadius: "24px" },
        ...focusRing(t.primary),
      }}
    >
      {children}
    </ButtonBase>
  );
}
