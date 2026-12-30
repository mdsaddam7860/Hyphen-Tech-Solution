export const site = {
  name: "Hyphen Tech Solution",
  tagline: "We Integrate Systems. Automate Operations. Engineer Growth.",
  description: "Websites, digital marketing, e-commerce and system integration for businesses in India and the UAE.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://www.hyphentechsolution.com").replace(/\/$/, ""),
  indexable: process.env.SITE_ENV === "production",
  email: "info@hyphentechsolution.com",
  phones: [
    { display: "+91 96942 87806", href: "tel:+919694287806" },
    { display: "+91 78779 89296", href: "tel:+917877989296" },
  ],
  whatsapp: "https://wa.me/919694287806",
  /** Confirmed at region level. No street address, so no LocalBusiness data. */
  locations: ["Delhi NCR, India", "Patna, Bihar, India"],
  /** Set when a booking tool is chosen (Q7). Empty hides "Pick a time". */
  bookingUrl: "",
  toolkitUrl: "https://www.npmjs.com/package/@mohammadsaddam-dev/hubspot-toolkit",
};
