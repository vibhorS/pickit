import { SoloPickFlow } from "@/components/solo/solo-pick-flow";
import { PageShell } from "@/components/page-shell";

export default function SoloPickPage() {
  return (
    <PageShell top wide fillViewport>
      <SoloPickFlow />
    </PageShell>
  );
}
