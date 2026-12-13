export class MouseControls {
  constructor(cameraLookArea, options = {}) {
    this.area = cameraLookArea;

    this.enabled = true;
    this.pointerLock = options.pointerLock ?? true;

    this.sensitivity = options.sensitivity ?? 0.0025;

    this.invertX = !!options.invertX;
    this.invertY = !!options.invertY;

    this.delta = { x: 0, y: 0 };

    this.dragging = false;
    this.last = null;

    this.onMove = (e) => {
      if (!this.enabled) return;

      if (document.pointerLockElement === this.area) {
        this.delta.x += e.movementX || 0;
        this.delta.y += e.movementY || 0;
      } else if (!this.pointerLock && this.dragging && this.last) {
        this.delta.x += e.clientX - this.last.x;
        this.delta.y += e.clientY - this.last.y;

        this.last = {
          x: e.clientX,
          y: e.clientY
        };
      }
    };

    this.onDown = (e) => {
      if (!this.enabled || e.button !== 0 || e.pointerType === "touch") {
        return;
      }

      if (this.pointerLock && this.area.requestPointerLock) {
        try {
          const result = this.area.requestPointerLock();
          result?.catch?.(() => {});
        } catch (error) {
          console.warn("Pointer lock unavailable:", error);
        }
      } else {
        this.dragging = true;

        this.last = {
          x: e.clientX,
          y: e.clientY
        };
      }
    };

    this.onUp = (e) => {
      if (e.pointerType !== "touch") {
        this.dragging = false;
        this.last = null;
      }
    };

    this.area.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("blur", this.onUp);
  }

  consume() {
    const result = { ...this.delta };

    this.delta.x = 0;
    this.delta.y = 0;

    return result;
  }

  setEnabled(value) {
    this.enabled = !!value;

    if (!this.enabled) {
      this.consume();
      this.dragging = false;
    }
  }

  setPointerLock(value) {
    this.pointerLock = !!value;

    if (
      !this.pointerLock &&
      document.pointerLockElement === this.area
    ) {
      document.exitPointerLock?.();
    }
  }

  destroy() {
    this.area.removeEventListener("pointerdown", this.onDown);

    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("blur", this.onUp);
  }
}