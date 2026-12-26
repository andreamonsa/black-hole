import { RELEASED, stickFromDrag, type Stick } from "../stick";

const RADIUS = 70; // pixels from the centre to a full push (as in the CSS)

/**
 * A stick with no fixed place: its centre is wherever the thumb lands, so you
 * never need to look down to find it. At rest it waits, faded, in its usual spot.
 */
export class TouchStick {
  value: Stick = RELEASED;
  private finger: number | null = null; // which finger is holding this stick
  private centerX = 0;
  private centerY = 0;
  private readonly knob: HTMLElement;

  constructor(private readonly element: HTMLElement) {
    this.knob = element.querySelector<HTMLElement>(".knob")!;
  }

  press(event: PointerEvent) {
    if (this.finger !== null) return; // a second finger on the same half
    this.finger = event.pointerId;
    this.centerX = event.clientX;
    this.centerY = event.clientY;
    this.element.style.left = `${event.clientX}px`;
    this.element.style.top = `${event.clientY}px`;
    this.element.classList.add("held");
    this.drag(event);
  }

  drag(event: PointerEvent) {
    if (event.pointerId !== this.finger) return;
    this.value = stickFromDrag(
      event.clientX - this.centerX,
      event.clientY - this.centerY,
      RADIUS,
    );
    const { x, y } = this.value;
    this.knob.style.transform = `translate(${x * RADIUS}px, ${-y * RADIUS}px)`;
  }

  lift(event: PointerEvent) {
    if (event.pointerId === this.finger) this.release();
  }

  release() {
    this.finger = null;
    this.value = RELEASED;
    this.element.classList.remove("held");
    this.element.style.left = this.element.style.top = ""; // back to the CSS spot
    this.knob.style.transform = "";
  }
}
