import { FaqsClient } from "@/components/admin/faqs-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminFaqsPage() {
  const session = await requirePageAuth("cms:read");
  const items = await prisma.faqItem.findMany({ orderBy: [{ scope: "asc" }, { sortOrder: "asc" }] });
  return (
    <FaqsClient
      initial={items.map((i) => ({ id: i.id, scope: i.scope, question: i.question, answer: i.answer, requiredClaimKey: i.requiredClaimKey, sortOrder: i.sortOrder, workflowStatus: i.workflowStatus }))}
      canEdit={hasPermission(session.user.role, "cms:write_draft")}
      canDelete={hasPermission(session.user.role, "cms:publish")}
    />
  );
}
