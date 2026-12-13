import { SettingsStorage } from "./SettingsStorage.js";

export class SettingsManager {
  constructor(controls) {
    this.controls = controls;
    this.values = SettingsStorage.load();
    this.values.gyro = false;
    this.apply();
  }

  apply() {
    const c = this.controls;

    c.mouse.sensitivity = this.values.mouseSensitivity;
    c.mouse.invertX = this.values.invertX;
    c.mouse.invertY = this.values.invertY;

    c.lookSensitivity = this.values.lookSensitivity;

    c.mouse.setPointerLock(this.values.pointerLock);

    c.setGyroCameraPriority(!!this.values.gyro);
  }

  async set(key, value) {
    this.values[key] = value;

    if (key === "gyro") {
      if (value) {
        const ok = await this.controls.gyro.enable();

        if (!ok) {
          this.values.gyro = false;
        }
      } else {
        this.controls.gyro.disable();
      }

      this.values.gyro = this.controls.gyro.enabled;
    }

    this.apply();

    SettingsStorage.save(this.values);

    return this.values;
  }

  save() {
    SettingsStorage.save(this.values);
  }
}