import { expect, it } from "vitest";
import { invitationText } from "./invitation";

const link = "https://connect.example/m/abc-defg-hij";

it("says when it is and what to do", () => {
  expect(
    invitationText({
      title: "Physics",
      when: "Thu, Jan 8, 4:00 PM to 5:00 PM CST",
      link,
      guests: true,
      passcode: false,
    }),
  ).toBe(
    `Physics\nThu, Jan 8, 4:00 PM to 5:00 PM CST\n\nOpen this link and type your name. There is nothing to install.\n${link}`,
  );
});

it("does not promise what the meeting does not allow", () => {
  const text = invitationText({
    title: "Physics",
    when: null,
    link,
    guests: false,
    passcode: true,
  });
  expect(text).toBe(
    `Physics\n\nOpen this link and sign in to Connect. There is nothing to install.\n${link}\nIt asks for a passcode. I will send it to you.`,
  );
});
