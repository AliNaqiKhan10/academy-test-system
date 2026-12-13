import { describe, expect, it } from "vitest";
import { postLoginPath, routeAccess, safeNextPath, type SessionInfo } from "@/lib/auth/guards";

const student: SessionInfo = { role: "student", isActive: true, mustChangePassword: false };
const admin: SessionInfo = { role: "admin", isActive: true, mustChangePassword: false };
const inactive: SessionInfo = { role: "student", isActive: false, mustChangePassword: false };
const tempPassword: SessionInfo = { role: "student", isActive: true, mustChangePassword: true };

const go = (to: string) => ({ action: "redirect", to });
const next = { action: "next" };

describe("routeAccess: guests", () => {
  it("can open login and forgot-password", () => {
    expect(routeAccess("/login", null)).toEqual(next);
    expect(routeAccess("/forgot-password", null)).toEqual(next);
  });
  it("are sent to login from protected pages, keeping the target", () => {
    expect(routeAccess("/dashboard", null)).toEqual(go("/login?next=%2Fdashboard"));
    expect(routeAccess("/admin/tests", null, "?phase=1")).toEqual(go("/login?next=%2Fadmin%2Ftests%3Fphase%3D1"));
    expect(routeAccess("/", null)).toEqual(go("/login"));
  });
  it("cannot open reset-password without a recovery session", () => {
    expect(routeAccess("/reset-password", null)).toEqual(go("/forgot-password"));
  });
  it("can always reach auth callbacks", () => {
    expect(routeAccess("/auth/callback", null)).toEqual(next);
  });
});

describe("routeAccess: students", () => {
  it("can use the student area", () => {
    expect(routeAccess("/dashboard", student)).toEqual(next);
    expect(routeAccess("/tests/abc", student)).toEqual(next);
    expect(routeAccess("/results", student)).toEqual(next);
    expect(routeAccess("/results/abc", student)).toEqual(next);
  });
  it("are blocked from the admin area", () => {
    expect(routeAccess("/admin", student)).toEqual(go("/dashboard"));
    expect(routeAccess("/admin/students", student)).toEqual(go("/dashboard"));
  });
  it("are sent home from guest pages", () => {
    expect(routeAccess("/login", student)).toEqual(go("/dashboard"));
    expect(routeAccess("/", student)).toEqual(go("/dashboard"));
  });
  it("does not treat look-alike paths as the admin area", () => {
    expect(routeAccess("/administrator", student)).toEqual(next);
  });
});

describe("routeAccess: admins", () => {
  it("can use the admin area", () => {
    expect(routeAccess("/admin", admin)).toEqual(next);
    expect(routeAccess("/admin/tests/new", admin)).toEqual(next);
  });
  it("are sent to the admin area from student pages and guest pages", () => {
    expect(routeAccess("/dashboard", admin)).toEqual(go("/admin"));
    expect(routeAccess("/results/abc", admin)).toEqual(go("/admin"));
    expect(routeAccess("/login", admin)).toEqual(go("/admin"));
    expect(routeAccess("/", admin)).toEqual(go("/admin"));
  });
});

describe("routeAccess: special states", () => {
  it("locks out deactivated accounts", () => {
    expect(routeAccess("/dashboard", inactive)).toEqual(go("/login?error=inactive"));
    expect(routeAccess("/login", inactive)).toEqual(next);
  });
  it("forces a password change for temporary passwords", () => {
    expect(routeAccess("/dashboard", tempPassword)).toEqual(go("/reset-password"));
    expect(routeAccess("/login", tempPassword)).toEqual(go("/reset-password"));
    expect(routeAccess("/reset-password", tempPassword)).toEqual(next);
  });
});

describe("safeNextPath / postLoginPath", () => {
  it("rejects open redirects", () => {
    expect(safeNextPath("https://evil.com")).toBeNull();
    expect(safeNextPath("//evil.com")).toBeNull();
    expect(safeNextPath("/\\evil.com")).toBeNull();
    expect(safeNextPath("/tests/1")).toBe("/tests/1");
  });
  it("only honours next targets inside the role's area", () => {
    expect(postLoginPath("student", "/tests/1")).toBe("/tests/1");
    expect(postLoginPath("student", "/admin")).toBe("/dashboard");
    expect(postLoginPath("admin", "/admin/tests")).toBe("/admin/tests");
    expect(postLoginPath("admin", "/dashboard")).toBe("/admin");
    expect(postLoginPath("admin", null)).toBe("/admin");
  });
});
