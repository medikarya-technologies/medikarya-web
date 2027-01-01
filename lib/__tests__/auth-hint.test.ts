import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { signedInHint } from "../auth-hint";

describe("auth hint: signed in or not, from cookies alone", () => {
    it("reads Clerk's session-change time: a timestamp is signed in, 0 is signed out", () => {
        assert.equal(signedInHint("__client_uat=1767225600"), true);
        assert.equal(signedInHint("__client_uat=0"), false);
        assert.equal(signedInHint("a=1; __client_uat=1767225600; b=2"), true);
    });

    it("is signed out with no cookie, an empty one, or a value that is not a time", () => {
        assert.equal(signedInHint(""), false);
        assert.equal(signedInHint("theme=dark"), false);
        assert.equal(signedInHint("__client_uat="), false);
        assert.equal(signedInHint("__client_uat=yes"), false);
    });

    it("lets a suffixed copy win over the plain one", () => {
        assert.equal(signedInHint("__client_uat=1767225600; __client_uat_Ab12Cd34=0"), false);
        assert.equal(signedInHint("__client_uat=0; __client_uat_Ab12Cd34=1767225600"), true);
    });

    it("does not mistake a cookie whose name only starts the same way", () => {
        assert.equal(signedInHint("__client_uatx=1767225600"), false);
    });

    it("counts the test-mode dummy user only when asked to", () => {
        const dev = "medikarya_dev_user=%7B%22clerkId%22%3A%22dev_student%22%7D";
        assert.equal(signedInHint(dev), false);
        assert.equal(signedInHint(dev, { testUserCookie: "medikarya_dev_user" }), true);
        assert.equal(signedInHint("medikarya_dev_user=", { testUserCookie: "medikarya_dev_user" }), false);
    });
});
