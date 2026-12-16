import ReactDOM from "react-dom/client";
import { launchIntent } from "./adapters/launchIntent";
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
async function enterAdventure(mode?: "continue" | "eternal") {
  if (opening || failed) return;
  opening = true;
  renderTitle();
  try {
    const { openAdventure } = await import("./adventureBootstrap");
    const { default: App } = await openAdventure();
    if (mode) {
      const { beginRun } = await import("./game/session/activeRun");
      beginRun(mode);
    }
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
      <LandingScreen open={() => void enterAdventure()} pending={opening} />
    </ErrorBoundary>,
  );
}

async function start() {
  const url = new URL(location.href);
  const intent = launchIntent(url);
  if (url.searchParams.has("worlds")) {
    const { showWorlds } = await import("./adapters/transitionCoordinator");
    return showWorlds();
  }
  if (intent.kind === "eternal") return enterAdventure("eternal");
  if (intent.kind !== "direct_legacy") {
    const { startWorld } = await import("./adapters/transitionCoordinator");
    if (await startWorld("adventure", intent)) await enterAdventure("continue");
    return;
  }
  function direct() {
    if (opening || location.hash !== "#adventure") return;
    history.replaceState(null, "", location.pathname + location.search);
    void enterAdventure();
  }
  window.addEventListener("hashchange", direct);
  if (url.hash === "#adventure") direct();
  else if (intent.entry === "adventure") await enterAdventure();
  else renderTitle();
}
void start().catch((error) =>
  showError(captureDiagnostic("Game start failed.", error)),
);
