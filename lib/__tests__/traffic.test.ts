import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { adSourceFromSearch, internalFlagFromSearch, rememberId, visitSourceFromSearch } from "../traffic";

describe("traffic: visitors from Meta ads", () => {
    it("counts an ad click (fbclid) or a Meta utm_source", () => {
        assert.equal(adSourceFromSearch("?fbclid=IwAR123"), "meta");
        assert.equal(adSourceFromSearch("?utm_source=facebook&utm_medium=paid"), "meta");
        assert.equal(adSourceFromSearch("?utm_source=Instagram"), "meta");
        assert.equal(adSourceFromSearch("utm_source=ig"), "meta");
    });

    it("does not count other sources or an empty fbclid", () => {
        for (const search of ["", "?utm_source=google", "?fbclid=", "?ref=facebook", "?utm_source=whatsapp"]) assert.equal(adSourceFromSearch(search), null, search);
    });
});

describe("traffic: the founder's internal switch", () => {
    it("reads mk_internal=1 and mk_internal=0, nothing else", () => {
        assert.equal(internalFlagFromSearch("?mk_internal=1"), true);
        assert.equal(internalFlagFromSearch("?x=2&mk_internal=0"), false);
        assert.equal(internalFlagFromSearch("?mk_internal=yes"), null);
        assert.equal(internalFlagFromSearch(""), null);
    });
});

describe("traffic: ids of events already sent", () => {
    it("moves a repeat to the end and keeps only the newest", () => {
        assert.deepEqual(rememberId(["a", "b"], "a"), ["b", "a"]);
        assert.deepEqual(rememberId(["a", "b", "c"], "d", 3), ["b", "c", "d"]);
    });
});

describe("where a /try visit came from", () => {
    it("tells a Meta ad from a link in our college emails, and leaves everything else unmarked", () => {
        assert.equal(visitSourceFromSearch("?fbclid=IwAR1"), "meta");
        assert.equal(visitSourceFromSearch("?ref=college"), "college");
        assert.equal(visitSourceFromSearch("?ref=College&x=1"), "college");
        for (const search of ["", "?ref=facebook", "?ref=colleges", "?utm_source=google"]) assert.equal(visitSourceFromSearch(search), null, search);
    });
});
