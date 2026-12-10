import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HealthStatus } from "./HealthStatus";

async function renderStatus() {
  render(await HealthStatus());
}

afterEach(() => vi.unstubAllEnvs());

describe("HealthStatus", () => {
  it("says Healthy and shows the fetched title when the endpoint answers", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ title: "hello" }), { status: 200 })),
    );
    await renderStatus();
    expect(screen.getByRole("status")).toHaveTextContent("Healthy");
    expect(screen.getByText("200")).toBeInTheDocument();
    expect(screen.getByText("hello")).toBeInTheDocument();
  });

  it("says Unreachable and 'no response' when the fetch throws", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    await renderStatus();
    expect(screen.getByRole("status")).toHaveTextContent("Unreachable or failing");
    expect(screen.getByText("no response")).toBeInTheDocument();
  });

  it("reports a failing status code as not healthy", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 500 })));
    await renderStatus();
    expect(screen.getByRole("status")).toHaveTextContent("Unreachable or failing");
    expect(screen.getByText("500")).toBeInTheDocument();
  });

  it("shows 'local' when VERCEL_ENV is not set", async () => {
    vi.stubEnv("VERCEL_ENV", undefined);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    await renderStatus();
    expect(screen.getByText("local")).toBeInTheDocument();
  });

  it("shows the deployment environment when VERCEL_ENV is set", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    await renderStatus();
    expect(screen.getByText("production")).toBeInTheDocument();
  });
});
