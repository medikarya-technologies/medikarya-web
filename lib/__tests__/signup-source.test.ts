import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    classifyVisit, decodeFirstVisit, encodeFirstVisit, firstVisitFrom, heardFromAnswer, heardFromLabel, referrerHost,
    sourceLabel, tally, visitBelongsToAccount, FIRST_VISIT_MAX_AGE_DAYS,
} from "../signup-source";

const OWN = "www.medikarya.in";
const visit = (referrer: string, search = "", pathname = "/") => firstVisitFrom({ referrer, search, pathname, ownHost: OWN, now: 1_000 });

describe("signup source: where a first visit came from", () => {
    it("reads the referrer's host without www", () => {
        assert.equal(referrerHost("https://www.google.com/"), "google.com");
        assert.equal(referrerHost("android-app://com.whatsapp/"), "com.whatsapp");
        assert.equal(referrerHost(""), null);
        assert.equal(referrerHost("not a url"), null);
    });

    it("sorts search engines, AI assistants and email apart, although they share google.com", () => {
        assert.equal(visit("https://www.google.com/").source, "google");
        assert.equal(visit("https://www.google.co.in/").source, "google");
        assert.equal(visit("https://www.google.de/").source, "google");
        assert.equal(visit("https://gemini.google.com/").source, "ai");
        assert.equal(visit("https://chatgpt.com/").source, "ai");
        assert.equal(visit("https://mail.google.com/").source, "email");
        assert.equal(visit("android-app://com.google.android.gm/").source, "email");
        assert.equal(visit("https://www.bing.com/").source, "search_other");
    });

    it("knows the social apps by their web hosts and Android packages", () => {
        assert.equal(visit("https://l.instagram.com/").source, "instagram");
        assert.equal(visit("https://lm.facebook.com/").source, "facebook");
        assert.equal(visit("https://m.youtube.com/").source, "youtube");
        assert.equal(visit("https://www.linkedin.com/").source, "linkedin");
        assert.equal(visit("android-app://com.whatsapp/").source, "whatsapp");
        assert.equal(visit("https://t.me/").source, "telegram");
        assert.equal(visit("https://t.co/abc").source, "x");
    });

    it("a visit with no referrer is direct, and a link from our own site means an earlier visit", () => {
        assert.equal(visit("").source, "direct");
        const ours = visit("https://www.medikarya.in/blog");
        assert.equal(ours.source, "earlier_visit");
        assert.equal(ours.host, null, "our own host is not kept as the site that sent them");
        assert.equal(visit("https://medikarya.in/").source, "earlier_visit");
        assert.equal(visit("https://some-blog.example/post").source, "other");
    });

    it("our own tags win over the referrer", () => {
        assert.equal(visit("https://mail.zoho.in/", "?ref=college").source, "college_email");
        assert.equal(visit("", "?utm_source=instagram").source, "instagram");
        assert.equal(visit("https://www.google.com/", "?utm_source=YouTube").source, "youtube");
        assert.equal(visit("", "?utm_source=somepartner").source, "other");
    });

    it("a Meta click id alone is Instagram or Facebook, and paid Meta tags make it an ad", () => {
        assert.equal(visit("", "?fbclid=abc").source, "meta_app");
        assert.equal(visit("https://l.instagram.com/", "?fbclid=abc").source, "instagram");
        assert.equal(visit("", "?utm_source=facebook&utm_medium=paid&fbclid=x").source, "meta_ad");
        assert.equal(visit("", "?utm_source=ig&utm_medium=cpc").source, "meta_ad");
        // a paid tag on a non-Meta source is not a Meta ad
        assert.equal(classifyVisit({ host: null, tags: { utm_source: "google", utm_medium: "cpc" } }), "google");
    });

    it("keeps only cleaned campaign tags and the landing path, never the full referrer", () => {
        const v = visit("https://www.google.com/search?q=secret+words", "?utm_source=Insta Gram<script>&utm_campaign=Dec-Reel&email=a@b.c", "/try");
        assert.deepEqual(v.tags, { utm_source: "instagramscript", utm_campaign: "dec-reel" });
        assert.equal(v.host, "google.com");
        assert.equal(v.landing, "/try");
        assert.ok(!JSON.stringify(v).includes("secret"));
    });
});

describe("signup source: the cookie", () => {
    it("round-trips, encoded or already decoded", () => {
        const v = visit("https://l.instagram.com/", "?utm_campaign=bio", "/try");
        const raw = encodeFirstVisit(v);
        assert.deepEqual(decodeFirstVisit(raw), v);
        assert.deepEqual(decodeFirstVisit(decodeURIComponent(raw)), v);
    });

    it("refuses anything we would not have written", () => {
        assert.equal(decodeFirstVisit(undefined), null);
        assert.equal(decodeFirstVisit("garbage"), null);
        assert.equal(decodeFirstVisit(JSON.stringify({ s: "made_up", a: 1 })), null);
        assert.equal(decodeFirstVisit(JSON.stringify({ s: "google" })), null);
        const odd = decodeFirstVisit(JSON.stringify({ s: "google", a: 5, h: "evil.com/<x>", l: "javascript:x", t: { utm_source: "A B", other: "x" } }));
        assert.equal(odd?.landing, "/");
        assert.deepEqual(odd?.tags, { utm_source: "ab" });
    });
});

describe("signup source: which accounts a visit belongs to", () => {
    const day = 86_400_000;
    it("a visit before sign-up belongs; one long after the account was made does not", () => {
        const v = { ...visit(""), at: 10 * day };
        assert.equal(visitBelongsToAccount(v, 10 * day + 5 * 60_000), true);
        assert.equal(visitBelongsToAccount(v, 40 * day), true);
        assert.equal(visitBelongsToAccount(v, 10 * day - 30 * 60_000), true, "an hour's grace for clocks");
        assert.equal(visitBelongsToAccount(v, 9 * day), false, "an old account met a new cookie");
        assert.equal(visitBelongsToAccount(v, 10 * day + (FIRST_VISIT_MAX_AGE_DAYS + 1) * day), false);
    });
});

describe("signup source: how did you hear about us", () => {
    it("takes only our own answers, and a note only for somewhere else", () => {
        assert.deepEqual(heardFromAnswer("instagram", "ignored"), { heardFrom: "instagram", note: null });
        assert.deepEqual(heardFromAnswer("other", "  a  poster in\nthe hostel "), { heardFrom: "other", note: "a poster in the hostel" });
        assert.deepEqual(heardFromAnswer("other", "   "), { heardFrom: "other", note: null });
        assert.deepEqual(heardFromAnswer("skipped", "x"), { heardFrom: "skipped", note: null });
        assert.equal(heardFromAnswer("hacker", null), null);
        assert.equal(heardFromAnswer(5, null), null);
        assert.equal(heardFromAnswer("other", "x".repeat(500))?.note?.length, 200);
    });

    it("labels and counts", () => {
        assert.equal(heardFromLabel("group"), "A WhatsApp or Telegram group");
        assert.equal(heardFromLabel(null), "Not asked yet");
        assert.equal(sourceLabel("google"), "Google");
        assert.equal(sourceLabel(null), "Not recorded");
        const counts = tally(["a", "b", "a", "c", "a", "b"], (x) => x, (k) => k.toUpperCase());
        assert.deepEqual(counts.map((c) => [c.key, c.count]), [["a", 3], ["b", 2], ["c", 1]]);
    });
});
