import type { PublicConfig } from "@/lib/api-types";

function ChannelValue({ value }: { value: string | null }) {
  if (value) {
    return <dd className="text-sm font-medium text-foreground">{value}</dd>;
  }

  return (
    <dd className="text-sm text-muted-foreground">Not configured</dd>
  );
}

function ChannelRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/70 pb-3 last:border-b-0 last:pb-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>
        <ChannelValue value={value} />
      </dd>
    </div>
  );
}

function ChannelGroup({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: Array<{ label: string; value: string | null }>;
}) {
  return (
    <div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
      <dl className="mt-4 space-y-0">
        {rows.map((row) => (
          <ChannelRow key={row.label} label={row.label} value={row.value} />
        ))}
      </dl>
    </div>
  );
}

export function ContactChannels({
  config,
  configError,
}: {
  config: PublicConfig | null;
  configError: boolean;
}) {
  if (configError) {
    return (
      <section
        aria-labelledby="contact-channels-title"
        className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8"
      >
        <h2
          id="contact-channels-title"
          className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
        >
          Contact channels
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          We could not load the published contact details right now.
        </p>
      </section>
    );
  }

  if (!config) {
    return (
      <section
        aria-labelledby="contact-channels-title"
        className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8"
      >
        <h2
          id="contact-channels-title"
          className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
        >
          Contact channels
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Loading contact details…
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="contact-channels-title"
      className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8"
    >
      <h2
        id="contact-channels-title"
        className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
      >
        Contact channels
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Published contact details come from the public config endpoint. Any
        missing value is shown as not configured; no contact detail is
        invented here.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <ChannelGroup
          title="Support"
          description="For questions, feedback, and help with your account."
          rows={[
            { label: "Email", value: config.contact.email },
            { label: "Phone", value: config.contact.phone },
            { label: "Address", value: config.contact.address },
          ]}
        />
        <ChannelGroup
          title="Emergency"
          description="For immediate emergency guidance."
          rows={[
            { label: "Phone", value: config.emergency.phone },
            { label: "Address", value: config.emergency.address },
          ]}
        />
      </div>
    </section>
  );
}
