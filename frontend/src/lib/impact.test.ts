import { impactSentence } from "./impact";

test("delete dialog sentences (R-DEL-1..3)", () => {
  expect(impactSentence("organizations", { contacts: 3, deals: 2 })).toBe("3 contacts and 2 deals will be kept without an organization.");
  expect(impactSentence("organizations", { contacts: 0, deals: 0 })).toBe("No contacts or deals are linked to it.");
  expect(impactSentence("contacts", { activities: 4, deals: 2 })).toBe("Their 4 activities will be deleted. 2 deals will be kept without a main contact.");
  expect(impactSentence("contacts", { activities: 0, deals: 1 })).toBe("They have no activities. 1 deal will be kept without a main contact.");
  expect(impactSentence("deals", { activities: 1 })).toBe("Its 1 activity and its stage history will be deleted.");
  expect(impactSentence("deals", { activities: 0 })).toBe("Its stage history will be deleted.");
});
