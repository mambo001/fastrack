import { HashRouter, Outlet, Route, Routes } from "react-router";
import { ErrorBoundary } from "react-error-boundary";
import Box from "@mui/material/Box";
import { ThemeProvider } from "@mui/material";

import { BottomNavigation } from "./components";
import { AppBar } from "./nav";
import { Home, Profile, Settings } from "./pages";
import { FastProvider } from "./context";
import { appTheme } from "./theme";

const errorBoundaryFallback = <div>Something went wrong</div>;

function AppLayout() {
  return (
    <Box sx={{ minHeight: "100svh", display: "flex", flexDirection: "column" }}>
      <AppBar />
      <Outlet />
      <BottomNavigation />
    </Box>
  );
}

export function AppInternal() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Home />} />
        <Route path="/profile/:profileId" element={<Profile />} />
        <Route path="/settings/" element={<Settings />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <ThemeProvider theme={appTheme}>
      <ErrorBoundary fallback={errorBoundaryFallback}>
        <HashRouter>
          <FastProvider>
            <AppInternal />
          </FastProvider>
        </HashRouter>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
