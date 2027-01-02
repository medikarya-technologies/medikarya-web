import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { MAX_SUPPORT_MESSAGE, SUPPORT_TOPICS, cleanEmail, isSupportTopic, normaliseSupport, supportEmail, topicLabel } from "../support-request";

const good = { topic: "account", message: "I cannot sign in on my new phone." };

describe("normaliseSupport", () => {
    it("accepts a topic and a message, trimmed, with Windows line ends made plain", () => {
        const r = normaliseSupport({ ...good, message: "  first line\r\nsecond line  " });
        assert.equal(r.ok, true);
        if (r.ok) {
            assert.equal(r.request.message, "first line\nsecond line");
            assert.equal(r.request.topic, "account");
            assert.equal(r.request.email, undefined);
        }
    });

    it("refuses an unknown topic, and a message too short or too long", () => {
        assert.equal(normaliseSupport({ ...good, topic: "refund-now" }).ok, false);
        assert.equal(normaliseSupport({ ...good, message: "help" }).ok, false);
        assert.equal(normaliseSupport({ ...good, message: "x".repeat(MAX_SUPPORT_MESSAGE + 1) }).ok, false);
        assert.equal(normaliseSupport({ ...good, message: 42 }).ok, false);
    });

    it("keeps a real email, lower case, and refuses one that is not an address", () => {
        const r = normaliseSupport({ ...good, email: "  Student@Example.COM " });
        assert.equal(r.ok && r.request.email, "student@example.com");
        assert.equal(normaliseSupport({ ...good, email: "not an email" }).ok, false);
        assert.equal(normaliseSupport({ ...good, email: "" }).ok, true);
    });

    it("keeps only well-formed context, dropping anything else", () => {
        const r = normaliseSupport({ ...good, page: "/dashboard/cases", appVersion: "1.0.0", platform: "android" });
        assert.deepEqual(r.ok && r.request.context, { page: "/dashboard/cases", appVersion: "1.0.0", platform: "android" });
        const bad = normaliseSupport({ ...good, page: "https://evil.example/x", appVersion: "<script>", platform: "windows" });
        assert.deepEqual(bad.ok && bad.request.context, {});
    });
});

describe("topics and emails", () => {
    it("knows every topic by id, with a label", () => {
        for (const t of SUPPORT_TOPICS) {
            assert.equal(isSupportTopic(t.id), true);
            assert.equal(topicLabel(t.id), t.label);
        }
        assert.equal(isSupportTopic("nope"), false);
    });

    it("cleans an address or gives nothing", () => {
        assert.equal(cleanEmail("a@b.co"), "a@b.co");
        assert.equal(cleanEmail("a@b"), undefined);
        assert.equal(cleanEmail(undefined), undefined);
    });

    it("escapes what the student wrote in the team's email", () => {
        const r = normaliseSupport({ topic: "bug", message: '<img src=x onerror="alert(1)"> it broke' });
        assert.ok(r.ok);
        if (!r.ok) return;
        const mail = supportEmail(r.request, { email: "s@example.com", name: "<b>Sam</b>", signedIn: false }, "app");
        assert.ok(!mail.content.includes("<img"));
        assert.ok(!mail.content.includes("<b>Sam"));
        assert.ok(mail.content.includes("&lt;img"));
        assert.ok(mail.content.includes("(not signed in)"));
        assert.ok(mail.content.includes("the Android app"));
        assert.match(mail.subject, /^Support: Something is not working/);
    });
});
