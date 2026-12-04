import { describe, expect, it } from "vitest";
import { firstInvalidField, validateContact } from "./validation";

const valid = {
  name: "Al",
  email: "a@b.co",
  message: "0123456789",
};

describe("validateContact", () => {
  it("accepts the minimal valid input", () => {
    expect(validateContact(valid)).toEqual({});
  });

  it("reports all three fields for an empty form", () => {
    const errors = validateContact({ name: "", email: "", message: "" });
    expect(Object.keys(errors).sort()).toEqual(["email", "message", "name"]);
  });

  it("treats whitespace-only as empty", () => {
    const errors = validateContact({ name: "   ", email: " \t", message: "\n  \n" });
    expect(errors.name).toMatch(/enter your name/i);
    expect(errors.email).toMatch(/enter your email/i);
    expect(errors.message).toMatch(/enter a message/i);
  });

  describe("name", () => {
    it("rejects 1 char, accepts 2", () => {
      expect(validateContact({ ...valid, name: "A" }).name).toBeDefined();
      expect(validateContact({ ...valid, name: "Al" }).name).toBeUndefined();
    });
    it("counts length after trimming", () => {
      expect(validateContact({ ...valid, name: "  A  " }).name).toBeDefined();
      expect(validateContact({ ...valid, name: "  Al  " }).name).toBeUndefined();
    });
    it("accepts 80, rejects 81", () => {
      expect(validateContact({ ...valid, name: "a".repeat(80) }).name).toBeUndefined();
      expect(validateContact({ ...valid, name: "a".repeat(81) }).name).toBeDefined();
    });
  });

  describe("email", () => {
    it("rejects a@b, accepts a@b.co", () => {
      expect(validateContact({ ...valid, email: "a@b" }).email).toBeDefined();
      expect(validateContact({ ...valid, email: "a@b.co" }).email).toBeUndefined();
    });
    it.each(["plain", "@b.co", "a@.co", "a@b..co", "a b@c.co", "a@b.c", "a@@b.co", "a@b.co."])(
      "rejects %s",
      (email) => {
        expect(validateContact({ ...valid, email }).email).toBeDefined();
      },
    );
    it("trims surrounding whitespace", () => {
      expect(validateContact({ ...valid, email: "  a@b.co  " }).email).toBeUndefined();
    });
    it("accepts 254 chars, rejects 255", () => {
      const build = (total: number) => {
        // local(64) + @ + labels of 63 chars + ".co"
        const domainLen = total - 65;
        const labels: string[] = [];
        let remaining = domainLen - 3; // ".co"
        while (remaining > 0) {
          const take = Math.min(63, remaining - (remaining > 63 ? 1 : 0));
          labels.push("d".repeat(take));
          remaining -= take + 1;
        }
        return `${"l".repeat(64)}@${labels.join(".")}.co`;
      };
      const ok = build(254);
      const bad = build(255);
      expect(ok.length).toBe(254);
      expect(bad.length).toBe(255);
      expect(validateContact({ ...valid, email: ok }).email).toBeUndefined();
      expect(validateContact({ ...valid, email: bad }).email).toMatch(/at most 254/);
    });
  });

  describe("message", () => {
    it("rejects 9 chars, accepts 10", () => {
      expect(validateContact({ ...valid, message: "123456789" }).message).toBeDefined();
      expect(validateContact({ ...valid, message: "1234567890" }).message).toBeUndefined();
    });
    it("counts length after trimming", () => {
      expect(validateContact({ ...valid, message: "  123456789  " }).message).toBeDefined();
    });
    it("accepts 1000, rejects 1001", () => {
      expect(validateContact({ ...valid, message: "m".repeat(1000) }).message).toBeUndefined();
      expect(validateContact({ ...valid, message: "m".repeat(1001) }).message).toBeDefined();
    });
  });
});

describe("firstInvalidField", () => {
  it("returns null when there are no errors", () => {
    expect(firstInvalidField({})).toBeNull();
  });
  it("returns fields in form order", () => {
    expect(firstInvalidField({ message: "x", email: "y" })).toBe("email");
    expect(firstInvalidField({ message: "x", name: "y" })).toBe("name");
  });
});
