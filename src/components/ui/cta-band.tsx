import { getPublicSiteConfig } from "@/server/content/provider";
import { ButtonLink } from "./button";

export async function CtaBand({ serviceKey, heading = "Which two systems should be talking?", text = "Tell us the systems and the data you move by hand. We will say whether a built-in connector, a no-code tool or custom code fits.", label = "Book a consultation" }: { serviceKey?: string; heading?: string; text?: string; label?: string }) {
  const cfg = await getPublicSiteConfig();
  return (
    <section className="dark-surface section" aria-labelledby="cta-heading">
      <div className="wrap flex flex-wrap items-center justify-between gap-8">
        <div className="flex flex-[1_1_32rem] flex-col gap-3">
          <h2 id="cta-heading">{heading}</h2>
          <p className="max-w-[36em] text-on-dark">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={serviceKey ? `/contact?service=${serviceKey}` : "/contact"}>{label}</ButtonLink>
          <ButtonLink href={cfg.whatsapp} variant="secondary">Chat on WhatsApp</ButtonLink>
        </div>
      </div>
    </section>
  );
}
