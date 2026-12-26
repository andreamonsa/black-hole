import { expect, test } from "vitest";
import { PhoneControls } from "./phones";

const fullPush = { thrust: { x: 0, y: 1 }, look: { x: 0, y: 0 } };

test("keeps the last position through short gaps", () => {
  const phone = new PhoneControls();
  phone.receive(fullPush, 1000);
  expect(phone.thrust(1400)).toEqual({ x: 0, y: 1 });
});

test("switches the engine off when the phone goes silent", () => {
  const phone = new PhoneControls();
  phone.receive(fullPush, 1000);
  expect(phone.thrust(1600)).toEqual({ x: 0, y: 0 });
});

test("does nothing before the first message", () => {
  expect(new PhoneControls().thrust(100)).toEqual({ x: 0, y: 0 });
});
