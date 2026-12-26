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

  /** What to show in the middle of the screen. */
  get message(): string {
    if (this.started) return "";
    if (this.left === COUNTDOWN) return "Waiting for both players";
    return String(Math.ceil(this.left));
  }
}
