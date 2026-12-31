import SiteHeader from "../../../components/site-header";
import { LoadingLabel, MediaSkeleton } from "../../../components/skeletons";

export default function Loading() {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <SiteHeader />
      <LoadingLabel>Loading story</LoadingLabel>
      <MediaSkeleton />
    </main>
  );
}
