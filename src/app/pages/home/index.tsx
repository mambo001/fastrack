import {
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  Box,
  Stack,
  Typography,
  Skeleton,
} from "@mui/material";
import { format } from "date-fns";
import { useRef, type PropsWithChildren } from "react";

import { SplitButton } from "./split-button";
import { CircularWithValueLabel } from "./progress-bar";
import { useFastContext } from "../../context";
import { Page } from "../../shell/page";
import { usePauseTaps } from "../../shell/tap-guard";
import { useToast } from "../../shell/toast";
import { goalTime } from "../../../lib/session";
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
  const showToast = useToast();
  // Takes away the toast of the fast that was ended last, if it still shows.
  const hideEndedToast = useRef<() => void>(() => undefined);
  // Start, Break and the toast's Undo take each other's place.
  const pauseTaps = usePauseTaps();

  const handleStartFastingClick = () => {
    pauseTaps();
    // With a new fast running, the one before it cannot be carried on.
    hideEndedToast.current();
    void startSession(goalHours);
  };

  const handleStopFastingClick = async () => {
    if (!activeSession) return;
    pauseTaps();
    const { id } = activeSession;
    await endSession(id);
    hideEndedToast.current = showToast({
      message: "Fast ended",
      undo: () => resumeSession(id),
    });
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
            <Button variant="contained" onClick={handleStartFastingClick}>
              Start Fasting
            </Button>
          ) : (
            <Button
              variant="outlined"
              color="secondary"
              onClick={handleStopFastingClick}
            >
              Break Fast
            </Button>
          )}
        </CardActions>
      </Card>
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
    <Page title="Today">
      <Stack marginTop={2} paddingBottom={3} gap={2} alignItems={"center"}>
        {props.children}
      </Stack>
    </Page>
  );
}
