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
  const { default: App } = await import("./App");
  const { loadGameData } = await import("./core/gameData");
  const { loadWorldTuning } = await import("./game/dev/worldTuningHotReload");
  loadGameData().balance.survival = await loadWorldTuning();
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
