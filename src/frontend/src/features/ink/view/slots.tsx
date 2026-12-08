import { InkAbilityHud } from "./ui/InkAbilityHud";
import { InkScrollControls } from "./ui/InkScrollControls";

export default {
  id: "ink",
  hudSlot: () => <InkAbilityHud />,
  resultSlot: () => <InkScrollControls />,
};
