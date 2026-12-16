import { enterWorld } from "@/adapters/enterWorld";
import { createRoot } from "react-dom/client";
import { ForestEdge } from "./ForestEdge";
import "./forestEdge.css";

if (
  !new URLSearchParams(location.search).has("launch") ||
  (await enterWorld("forest"))
)
  createRoot(document.getElementById("root")!).render(<ForestEdge />);
