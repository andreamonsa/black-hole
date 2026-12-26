import { RELEASED, type Controls, type Stick, type Sticks } from "./stick";

const SILENCE_LIMIT = 500; // ms

/** A phone's sticks, as last heard over the network. */
export class PhoneControls implements Controls {
  private sticks: Sticks | null = null;
  private heardAt = 0;

  receive(sticks: Sticks, now = performance.now()) {
    this.sticks = sticks;
    this.heardAt = now;
  }

  thrust = (now = performance.now()): Stick => this.current(now)?.thrust ?? RELEASED;
  look = (now = performance.now()): Stick => this.current(now)?.look ?? RELEASED;

  /**
   * After half a second of silence we let go of both sticks. Otherwise a lost
   * phone would leave its last command, maybe full thrust, on forever.
   */
  private current(now: number): Sticks | null {
    return now - this.heardAt < SILENCE_LIMIT ? this.sticks : null;
  }
}

/** Uses the phone, or the keyboard while that phone stick isn't touched. */
export function phoneOrKeys(phone: Controls, keys: Controls): Controls {
  const pick = (first: Stick, second: Stick) =>
    first.x !== 0 || first.y !== 0 ? first : second;
  return {
    thrust: () => pick(phone.thrust(), keys.thrust()),
    look: () => pick(phone.look(), keys.look()),
  };
}

export interface PhoneStatus {
  connected: boolean;
  url: string; // what this player's QR code should open
}

/** Listens to the relay and hands each message to the right player's phone. */
export function listenToPhones(
  phones: PhoneControls[],
  onStatus: (players: PhoneStatus[]) => void,
) {
  const socket = new WebSocket(`ws://${location.host}/controllers?role=game`);
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.type === "status") onStatus(message.players);
    if (message.type === "sticks") phones[message.player].receive(message.sticks);
  });
  socket.addEventListener("close", () =>
    setTimeout(() => listenToPhones(phones, onStatus), 1000),
  );
}
