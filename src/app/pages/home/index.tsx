import {
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  Box,
  Container,
  Stack,
  Typography,
  Skeleton,
  Snackbar,
  type SnackbarCloseReason,
} from "@mui/material";
import { format } from "date-fns";
import { useState, type PropsWithChildren } from "react";

import { SplitButton } from "./split-button";
import { CircularWithValueLabel } from "./progress-bar";
import { useFastContext } from "../../context";
import { goalTime } from "../../../lib/session";
import { useTapPause } from "../../../lib/tap-pause";
import {
  endSession,
  resumeSession,
  startSession,
} from "../../../dexie/sessions";

function formatClock(date: Date) {
  return format(date, "E, h:mm a");
}

export function Home() {
  const { isLoading, activeSession, goalHours } = useFastContext();
  // The fast that was just ended, kept so Undo can carry it on.
  const [endedId, setEndedId] = useState<number | null>(null);
  // Start, Break and the toast's Undo take each other's place, so each of
  // them pauses taps on all three.
  const [tapsPaused, pauseTaps] = useTapPause();

  const handleStartFastingClick = () => {
    pauseTaps();
    setEndedId(null);
    void startSession(goalHours);
  };

  const handleStopFastingClick = async () => {
    if (!activeSession) return;
    pauseTaps();
    const { id } = activeSession;
    await endSession(id);
    setEndedId(id);
  };

  const handleUndoClick = async () => {
    if (endedId === null) return;
    pauseTaps();
    setEndedId(null);
    await resumeSession(endedId);
  };

  const handleEndedToastClose = (
    _event: unknown,
    reason?: SnackbarCloseReason,
  ) => {
    // A tap somewhere else must not take the Undo away.
    if (reason === "clickaway") return;
    setEndedId(null);
  };

  // Until the stored fasts are known there is no telling whether one is
  // running, so show neither Start nor Break.
  if (isLoading) return <HomeSkeleton />;

  return (
    <HomeLayout>
      <Card
        sx={{
          width: "100%",
          maxWidth: 600,
          flex: 1,
        }}
      >
        <CardHeader action={<SplitButton />} />
        <CardContent
          sx={{
            display: "flex",
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Stack gap={1}>
            <Box>
              <CircularWithValueLabel />
            </Box>
            {activeSession && (
              <Stack direction="row" gap={4} justifyContent="space-around">
                <Stack>
                  <Typography variant="caption" align="center">
                    Started
                  </Typography>
                  <Typography variant="body2" align="center" fontWeight={500}>
                    {formatClock(activeSession.startedAt)}
                  </Typography>
                </Stack>
                <Stack>
                  <Typography variant="caption" align="center">
                    Goal
                  </Typography>
                  <Typography variant="body2" align="center" fontWeight={500}>
                    {formatClock(goalTime(activeSession))}
                  </Typography>
                </Stack>
              </Stack>
            )}
          </Stack>
        </CardContent>
        <CardActions sx={{ py: 4, justifyContent: "center" }}>
          {!activeSession ? (
            <Button
              variant="contained"
              disabled={tapsPaused}
              onClick={handleStartFastingClick}
            >
              Start Fasting
            </Button>
          ) : (
            <Button
              variant="outlined"
              color="secondary"
              disabled={tapsPaused}
              onClick={handleStopFastingClick}
            >
              Break Fast
            </Button>
          )}
        </CardActions>
      </Card>
      <Snackbar
        open={endedId !== null}
        autoHideDuration={10_000}
        onClose={handleEndedToastClose}
        message="Fast ended"
        // Sits above the bottom navigation instead of on top of it.
        sx={{ bottom: { xs: 72, sm: 80 } }}
        action={
          <Button
            color="secondary"
            size="small"
            disabled={tapsPaused}
            // The usual grey for a disabled button cannot be read on the
            // dark toast, and Undo must not look as if it were missing.
            sx={{ "&.Mui-disabled": { color: "secondary.main" } }}
            onClick={handleUndoClick}
          >
            UNDO
          </Button>
        }
      />
    </HomeLayout>
  );
}

export function HomeSkeleton() {
  return (
    <HomeLayout>
      <Card
        sx={{
          width: "100%",
          maxWidth: 600,
          flex: 1,
        }}
      >
        <CardHeader
          action={<Skeleton variant="rectangular" width={100} height={36} />}
        />
        <CardContent
          sx={{
            display: "flex",
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Stack gap={1}>
            <Box>
              <Skeleton variant="circular" width={350} height={350} />
            </Box>
          </Stack>
        </CardContent>
        <CardActions sx={{ py: 4, justifyContent: "center" }}>
          <Skeleton variant="rectangular" width={130} height={36} />
        </CardActions>
      </Card>
    </HomeLayout>
  );
}

export function HomeLayout(props: PropsWithChildren) {
  return (
    <Container
      sx={{
        flex: 1,
        maxWidth: {
          xs: "100%",
          sm: "500px",
          md: "750px",
          lg: "800px",
          xl: "800px",
        },
      }}
    >
      <Stack marginTop={6} paddingBottom={4} gap={2} alignItems={"center"}>
        {props.children}
      </Stack>
    </Container>
  );
}
