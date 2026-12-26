import QRCode from "qrcode";
import type { PhoneStatus } from "./phones";

/** Shows a QR code in each half of the screen until that phone is connected. */
export function showQrCodes(players: PhoneStatus[]) {
  players.forEach((player, i) => {
    const box = document.querySelector<HTMLElement>(`#join-${i + 1}`)!;
    box.hidden = player.connected;
    QRCode.toCanvas(box.querySelector("canvas")!, player.url, {
      width: 170,
      margin: 2,
    });
  });
}
