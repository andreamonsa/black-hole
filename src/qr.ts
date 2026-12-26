import QRCode from "qrcode";
import type { PhoneStatus } from "./phones";

/** Keeps both join cards up to date. The page's CSS decides when they show. */
export function showQrCodes(players: PhoneStatus[]) {
  players.forEach((player, i) => {
    const box = document.querySelector<HTMLElement>(`#join-${i + 1}`)!;
    box.classList.toggle("connected", player.connected);
    if (player.connected) box.classList.add("seen"); // it has played with a phone
    QRCode.toCanvas(box.querySelector("canvas")!, player.url, { width: 180, margin: 2 });
  });
}
