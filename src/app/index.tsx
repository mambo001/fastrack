import { HashRouter, Navigate, Route, Routes } from "react-router";
import { ErrorBoundary } from "react-error-boundary";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";

import { FastProvider } from "./context";
import { History, Insights, Settings, Today } from "./pages";
import { Shell } from "./shell";
import { BrowserColour } from "./shell/browser-colour";
import { TapGuard } from "./shell/tap-guard";
import { ToastProvider } from "./shell/toast";
import { appTheme } from "./theme";

const errorBoundaryFallback = <div>Something went wrong</div>;

export function AppInternal() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Today />} />
        <Route path="history" element={<History />} />
        <Route path="insights" element={<Insights />} />
        <Route path="settings" element={<Settings />} />
        {/* Where the history used to live, so an old shortcut still lands on it. */}
        <Route path="profile/*" element={<Navigate to="/history" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    // noSsr: the chosen scheme is known on the first render, so the app never
    // flashes the other one.
    <ThemeProvider
      theme={appTheme}
      defaultMode="system"
      // Named here because index.html reads the same key before the app loads.
      modeStorageKey="mui-mode"
      noSsr
    >
      <CssBaseline enableColorScheme />
      <BrowserColour />
      <ErrorBoundary fallback={errorBoundaryFallback}>
        <TapGuard>
          <ToastProvider>
            <HashRouter>
              <FastProvider>
                <AppInternal />
              </FastProvider>
            </HashRouter>
          </ToastProvider>
        </TapGuard>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
