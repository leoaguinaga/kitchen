import { describe, expect, it } from "vitest";
import { extraerContextoRedDeHeaders } from "@/shared/db/auditoria";

describe("shared/db/auditoria", () => {
  it("extrae IP real, User-Agent y geo de Vercel desde headers HTTP", () => {
    const h = new Headers({
      "x-forwarded-for": "190.236.45.12, 10.0.0.1",
      "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
      "x-vercel-ip-country": "PE",
      "x-vercel-ip-city": "San%20Isidro",
    });

    const ctx = extraerContextoRedDeHeaders(h);
    expect(ctx).toEqual({
      ip: "190.236.45.12",
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
      pais: "PE",
      ciudad: "San Isidro",
    });
  });

  it("hace fallback a x-real-ip / cf-connecting-ip y trunca User-Agent largo", () => {
    const h = new Headers({
      "cf-connecting-ip": "200.48.10.5",
      "user-agent": "A".repeat(400),
    });

    const ctx = extraerContextoRedDeHeaders(h);
    expect(ctx.ip).toBe("200.48.10.5");
    expect(ctx.userAgent).toHaveLength(300);
    expect(ctx.pais).toBeNull();
    expect(ctx.ciudad).toBeNull();
  });
});
