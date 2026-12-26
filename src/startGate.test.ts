import { expect, test } from "vitest";
import { StartGate } from "./startGate";

test("waits for both players, then counts down from 3", () => {
  const gate = new StartGate();
  gate.update(false, 100);
  expect(gate.message).toBe("Waiting for both players");
  gate.update(true, 0.5);
  expect(gate.message).toBe("3");
  gate.update(true, 2);
  expect(gate.message).toBe("1");
  gate.update(true, 0.6);
  expect(gate.started).toBe(true);
  expect(gate.message).toBe("");
});

test("starts over if a phone drops out during the countdown", () => {
  const gate = new StartGate();
  gate.update(true, 2.5);
  gate.update(false, 0.1);
  gate.update(true, 1);
  expect(gate.started).toBe(false);
});

test("keeps going if a phone drops out during the game", () => {
  const gate = new StartGate();
  gate.update(true, 3);
  gate.update(false, 1);
  expect(gate.started).toBe(true);
});
