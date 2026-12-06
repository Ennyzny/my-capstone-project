import type { Metadata } from "next";
import Link from "next/link";
import { ErrorPanel, primaryAction, secondaryAction } from "@/components/ErrorPanel";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <ErrorPanel
      title="We can't find that page"
      actions={
        <>
          <Link href="/chat" className={primaryAction}>
            Ask the assistant instead
          </Link>
          <Link href="/" className={secondaryAction}>
            Go to the home page
          </Link>
        </>
      }
    >
      The link may be old or mistyped. The assistant can point you to the right reed product.
    </ErrorPanel>
  );
}
