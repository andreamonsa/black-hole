export const POINTS_TO_WIN = 3;

/** The rules: finding the hole scores a point, and 3 points win the match. */
export class Match {
  readonly scores = [0, 0];
  level = 1;

  award(player: number) {
    this.scores[player]++;
    if (this.winner === null) this.level++;
  }

  /** 0 or 1 once someone has won, otherwise null. */
  get winner(): number | null {
    const player = this.scores.findIndex((score) => score >= POINTS_TO_WIN);
    return player === -1 ? null : player;
  }
}
