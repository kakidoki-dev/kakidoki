import SiteHeader from "../../components/site-header";
import { LoadingLabel, PanelSkeleton } from "../../components/skeletons";

export default function Loading() {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <LoadingLabel>Loading page</LoadingLabel>
      <PanelSkeleton />
    </main>
  );
}
