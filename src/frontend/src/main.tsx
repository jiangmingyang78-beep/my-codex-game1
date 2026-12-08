import ReactDOM from "react-dom/client";
import { ErrorBoundary } from "./game/diagnostics/ErrorBoundary";
import { installDiagnosticListeners } from "./game/diagnostics/listeners";
import {
  type DiagnosticReport,
  breadcrumb,
  captureDiagnostic,
} from "./game/diagnostics/report";
import { ErrorScreen } from "./game/ui/ErrorScreen";
import "./index.css";

const root = ReactDOM.createRoot(document.getElementById("root")!);
let failed = false;
function showError(report: DiagnosticReport) {
  if (failed) return;
  failed = true;
  root.render(<ErrorScreen report={report} onBack={() => location.reload()} />);
}

installDiagnosticListeners(showError);
breadcrumb("The entrance to adventure with eternal night");
try {
  const { loadGameData } = await import("./core/gameData");
  const data = loadGameData();
  const { loadWorldTuning } = await import("./game/dev/worldTuningHotReload");
  data.balance.survival = await loadWorldTuning();
  if (import.meta.env.DEV) await import("./game/dev/statefulHmr");
  const { default: App } = await import("./App");
  if (!failed)
    root.render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>,
    );
} catch (error) {
  console.error(error);
  showError(captureDiagnostic("Game start failed.", error));
}
