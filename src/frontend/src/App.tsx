import { GameCanvas } from "./game/GameCanvas";
import { GameUi } from "./game/ui/GameUi";

export default function App({
  initialAdventure = false,
}: { initialAdventure?: boolean }) {
  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-night">
      <GameCanvas />
      <GameUi initialAdventure={initialAdventure} />
    </main>
  );
}
