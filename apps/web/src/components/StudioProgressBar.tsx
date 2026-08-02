import { useLocation } from "react-router-dom";
import { Progress } from "@/components/ui/progress";

const STEP_ROUTES = ["/studio", "/studio/cartoon", "/studio/preview-3d", "/studio/orcamento", "/checkout"];

/** Barra fina sob o header nas 5 telas do fluxo Studio (ui_kits/website/studio.html). */
export function StudioProgressBar() {
  const { pathname } = useLocation();
  const stepIndex = Math.max(0, STEP_ROUTES.indexOf(pathname));
  const value = ((stepIndex + 1) / STEP_ROUTES.length) * 100;
  return <Progress value={value} className="rounded-none" />;
}
