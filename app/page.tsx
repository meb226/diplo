import { Capture } from "@/components/Capture";
import { InstallPrompt } from "@/components/InstallPrompt";
import { tableMeta } from "@/lib/ofm";

export default function Home() {
  return (
    <div className="space-y-6">
      <Capture />

      <InstallPrompt />

      {!tableMeta.complete && (
        <aside className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="text-sm font-medium text-amber-200">
            Partial code table loaded
          </p>
          <p className="mt-1 text-xs text-amber-200/80">
            {tableMeta.loadedEntries} of {tableMeta.expectedEntries} entries. Most
            plates will read fine but come back as “not in table” until the full
            reconciled list is added.
          </p>
        </aside>
      )}
    </div>
  );
}
