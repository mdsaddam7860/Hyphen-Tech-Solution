export type Lead = {
  name: string; email: string; company: string; country: string; service: string; systems: string[];
  message: string; phone: string; consentAt: string; consentTextVersion: string; sourcePage: string;
  utm: { source: string; medium: string; campaign: string };
};

/** Resolve only once the enquiry is stored or accepted for delivery; throw otherwise so the visitor keeps their text. */
export interface LeadSink {
  submit(lead: Lead): Promise<void>;
}
