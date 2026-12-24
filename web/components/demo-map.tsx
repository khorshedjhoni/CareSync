const DEMO_MAP_BBOX = "90.4000,23.8000,90.4200,23.8200";
const DEMO_MAP_URL = `https://www.openstreetmap.org/export/embed.html?bbox=${DEMO_MAP_BBOX}&layer=mapnik`;

export function DemoMap() {
  return (
    <figure className="rounded-[1.75rem] border border-border bg-card p-5 shadow-sm shadow-black/[0.04] dark:shadow-black/40">
      <figcaption className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <span className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">
          Interactive demo map
        </span>
      </figcaption>
      <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
        This map uses illustrative demo coordinates and is not a real
        CareSync facility location.
      </p>
      <div className="relative mt-4 overflow-hidden rounded-2xl border border-border bg-muted">
        <iframe
          src={DEMO_MAP_URL}
          title="Interactive demonstration map"
          className="h-[280px] w-full"
          loading="lazy"
          allowFullScreen
        />
      </div>
    </figure>
  );
}
