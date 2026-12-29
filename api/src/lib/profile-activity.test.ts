import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { describeProfileActivity, formatProfileActorName } from "./profile-activity.js";
import { detectProfilePhotoType } from "./profile-photo.js";

describe("formatProfileActorName", () => {
  it("includes a middle name and the doctor prefix", () => {
    assert.equal(formatProfileActorName("John", "Clyde", "Apas", true), "Dr. John Clyde Apas");
  });

  it("omits a missing middle name for staff", () => {
    assert.equal(formatProfileActorName("Maria", null, "Santos", false), "Maria Santos");
  });
});

describe("describeProfileActivity", () => {
  it("names a picture update", () => {
    assert.equal(describeProfileActivity({ profilePhoto: null }, { profilePhoto: "updated" }), "updated profile picture");
  });

  it("names a picture removal", () => {
    assert.equal(
      describeProfileActivity({ profilePhoto: "present" }, { profilePhoto: null }),
      "removed profile picture",
    );
  });

  it("names every changed profile field", () => {
    assert.equal(
      describeProfileActivity(
        { firstName: "Ana", lastName: "Reyes", licenseNumber: "123" },
        { firstName: "Anna", lastName: "Reyes", licenseNumber: "456" },
      ),
      "updated first name and license",
    );
  });
});

describe("detectProfilePhotoType", () => {
  it("accepts JPEG, PNG, and WebP signatures", () => {
    assert.equal(detectProfilePhotoType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.ext, "jpg");
    assert.equal(
      detectProfilePhotoType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext,
      "png",
    );
    assert.equal(
      detectProfilePhotoType(
        Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
      )?.ext,
      "webp",
    );
  });

  it("rejects other bytes", () => {
    assert.equal(detectProfilePhotoType(Uint8Array.from([0x00, 0x01, 0x02])), null);
  });
});
