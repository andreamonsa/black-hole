const COUNTDOWN = 3; // seconds

/** Holds the ships still until both players are ready, then counts down. */
export class StartGate {
  private left = COUNTDOWN;

  get started(): boolean {
    return this.left <= 0;
  }

  update(everyoneReady: boolean, dt: number) {
    if (this.started) return; // losing a phone later doesn't stop the game
    this.left = everyoneReady ? this.left - dt : COUNTDOWN;
  }

  /** Still missing a player, so the countdown hasn't begun. */
  get waiting(): boolean {
    return this.left === COUNTDOWN;
  }

  /** What to show in the middle of the screen. */
  get message(): string {
    if (this.started) return "";
    if (this.waiting) return "Waiting for both players";
    return String(Math.ceil(this.left));
  }
}
