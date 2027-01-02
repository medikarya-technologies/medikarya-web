import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { DELETION_PLAN, KEPT_TABLES, isMissingTable, stillCharges } from "../deletion-plan";

describe("account deletion plan", () => {
    it("removes the student's attempts, profile and app sign-ins", () => {
        const deleted = DELETION_PLAN.filter((s) => s.action === "delete").map((s) => s.table);
        for (const table of ["case_attempts", "case_starts", "user_profiles", "app_users"]) assert.ok(deleted.includes(table), table);
    });

    it("keeps payment records and never deletes them", () => {
        assert.ok(KEPT_TABLES.includes("subscriptions"));
        assert.ok(!DELETION_PLAN.some((s) => s.table === "subscriptions"));
    });

    it("clears the name on case reports instead of deleting them", () => {
        assert.deepEqual(DELETION_PLAN.find((s) => s.table === "case_reports")?.action, "anonymise");
    });

    it("removes the profile last, so the email is still there for plan_grants on a retry", () => {
        assert.equal(DELETION_PLAN[DELETION_PLAN.length - 1].table, "user_profiles");
        const byEmail = DELETION_PLAN.findIndex((s) => s.by === "email");
        assert.ok(byEmail >= 0 && byEmail < DELETION_PLAN.length - 1);
    });

    it("lists each table once", () => {
        const tables = DELETION_PLAN.map((s) => s.table);
        assert.equal(new Set(tables).size, tables.length);
    });
});

describe("stillCharges", () => {
    it("is true for a subscription with a live mandate", () => {
        for (const s of ["authenticated", "active", "pending", "halted"]) assert.equal(stillCharges(s), true, s);
    });
    it("is false once it has ended or before a mandate exists", () => {
        for (const s of ["created", "cancelled", "completed", "expired"]) assert.equal(stillCharges(s), false, s);
    });
});

describe("isMissingTable", () => {
    it("recognises a table that was never created", () => {
        assert.equal(isMissingTable({ code: "42P01", message: 'relation "public.x" does not exist' }), true);
        assert.equal(isMissingTable({ code: "PGRST205", message: "Could not find the table 'public.x' in the schema cache" }), true);
    });
    it("does not hide other errors", () => {
        assert.equal(isMissingTable({ code: "23503", message: "violates foreign key constraint" }), false);
        assert.equal(isMissingTable(null), false);
    });
});
