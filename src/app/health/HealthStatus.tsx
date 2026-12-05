import { buildReport, resolveHealthUrl, type HealthReport } from "@/lib/health/health";

async function checkHealth(): Promise<HealthReport> {
  const source = resolveHealthUrl(process.env.HEALTH_CHECK_URL);
  try {
    const res = await fetch(source, { signal: AbortSignal.timeout(5000) });
    const body: unknown = await res.json().catch(() => null);
    return buildReport(source, res.status, body, new Date());
  } catch {
    return buildReport(source, 0, null, new Date());
  }
}

export async function HealthStatus() {
  const report = await checkHealth();
  return (
    <div role="status" className="mt-6 rounded border border-line p-4">
      <p className={`font-semibold ${report.ok ? "text-brand" : "text-danger"}`}>
        {report.ok ? "Healthy" : "Unreachable or failing"}
      </p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-ink-muted">Source</dt>
        <dd className="break-all">{report.source}</dd>
        <dt className="text-ink-muted">HTTP status</dt>
        <dd>{report.status === 0 ? "no response" : report.status}</dd>
        <dt className="text-ink-muted">Fetched data</dt>
        <dd>{report.title ?? "none"}</dd>
        <dt className="text-ink-muted">Checked at</dt>
        <dd>{report.fetchedAt}</dd>
        <dt className="text-ink-muted">Environment</dt>
        <dd>{process.env.VERCEL_ENV ?? "local"}</dd>
      </dl>
    </div>
  );
}
