import ReactDOM from "react-dom/client";
import { ErrorBoundary } from "./game/diagnostics/ErrorBoundary";
import { installDiagnosticListeners } from "./game/diagnostics/listeners";
import {
  type DiagnosticReport,
  breadcrumb,
  captureDiagnostic,
} from "./game/diagnostics/report";
import { ErrorScreen } from "./game/ui/ErrorScreen";
import { LandingScreen } from "./game/ui/LandingScreen";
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
let opening = false;
async function enterAdventure() {
  if (opening || failed) return;
  opening = true;
  renderTitle();
  try {
    const { openAdventure } = await import("./adventureBootstrap");
    const { default: App } = await openAdventure();
    if (!failed)
      root.render(
        <ErrorBoundary>
          <App initialAdventure />
        </ErrorBoundary>,
      );
  } catch (error) {
    console.error(error);
    showError(captureDiagnostic("Game start failed.", error));
  }
}

function renderTitle() {
  root.render(
    <ErrorBoundary>
      <LandingScreen open={enterAdventure} pending={opening} />
    </ErrorBoundary>,
  );
}
renderTitle();
