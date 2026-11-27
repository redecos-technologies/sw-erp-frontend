import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, Section } from "@/components/common/page-header";
import { LogoutAllButton, SessionList } from "@/components/security/session-list";
import { useSessionsQuery } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/sessions/")({
  head: () => ({ meta: [{ title: "Active Sessions · Single Window ERP" }, { name: "description", content: "Review and revoke your sessions." }, { property: "og:title", content: "Active Sessions · Single Window ERP" }, { property: "og:description", content: "Review and revoke your sessions." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: SessionsPage,
});

function SessionsPage() {
  const { data: sessions = [] } = useSessionsQuery();
  const activeCount = sessions.filter((s) => s.status === "ACTIVE").length;
  return (
    <>
      <PageHeader title="Active sessions" description="Places where your account is signed in." actions={<LogoutAllButton />} />
      <Section title="Your sessions" description={`${activeCount} active · ${sessions.length} total`}>
        <SessionList />
      </Section>
    </>
  );
}
