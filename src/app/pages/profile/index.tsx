import { Stack } from "@mui/material";

import { Page } from "../../shell/page";
import { FastingSessionsTable } from "./table";

export function Profile() {
  return (
    <Page title="History">
      <Stack marginTop={2} paddingBottom={3} gap={2}>
        <FastingSessionsTable />
      </Stack>
    </Page>
  );
}
