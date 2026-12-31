// src/components/seo/JsonLd.tsx
export function OrganizationJsonLd({
  siteUrl = "https://www.hyphentechsolution.com",
}: {
  siteUrl?: string;
}) {
  const normalizedUrl = siteUrl.replace(/\/+$/, "");

  const schema = {
    "@context": "https://schema.org",
    "@type": ["Organization", "ProfessionalService"],
    "@id": `${normalizedUrl}/#organization`,
    name: "Hyphen Tech Solution",
    url: normalizedUrl,
    logo: `${normalizedUrl}/logo.png`, // update if your logo path differs
    email: "hyphentechsolution@gmail.com",
    telephone: "+91-96942-87806",
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: "+91-96942-87806",
        contactType: "sales",
        areaServed: ["IN", "AE"],
        availableLanguage: ["English", "Hindi"],
      },
      {
        "@type": "ContactPoint",
        telephone: "+91-78779-89296",
        contactType: "customer support",
        areaServed: ["IN", "AE"],
        availableLanguage: ["English", "Hindi"],
      },
    ],
    areaServed: [
      { "@type": "City", name: "Gurugram" },
      { "@type": "AdministrativeArea", name: "Delhi NCR" },
      { "@type": "City", name: "Patna" },
      { "@type": "Country", name: "India" },
      { "@type": "Country", name: "United Arab Emirates" },
    ],
    knowsAbout: [
      "HubSpot CRM Integration",
      "NetSuite Integration",
      "Enterprise Workflow Automation",
      "Custom Full-Stack Web Development",
      "Field Service Management Integrations",
    ],
    sameAs: [
      // Add your live GBP, LinkedIn, GitHub, etc. URLs here once verified
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
      }}
    />
  );
}
