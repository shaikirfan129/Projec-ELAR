export class SettingsUI {
  constructor(manager, controls) {
    this.manager = manager;
    this.controls = controls;
    this.opened = false;

    const actions = document.querySelector("#actions");
    if (!actions) {
      throw new Error("SettingsUI: missing #actions element");
    }

    // Settings icon
    const mobile = document.createElement("button");
    mobile.id = "settingsBtn";
    mobile.type = "button";
    mobile.title = "Settings";
    mobile.setAttribute("aria-label", "Open settings");
    mobile.textContent = "⚙";
    actions.appendChild(mobile);

    // Settings panel
    const panel = document.createElement("section");
    panel.id = "settingsPanel";
    panel.className = "settings-panel";
    panel.hidden = true;

    panel.innerHTML = `
      <header>
        <div>
          <small>PROJECT ELAR</small>
          <h2>Settings</h2>
        </div>
        <button type="button" data-close>✕</button>
      </header>

      <div class="settings-group">
        <h3>Camera Controls</h3>

        <label class="setting-row">
          <span>Gyroscope</span>
          <input id="settingGyro" type="checkbox">
        </label>

        <p class="setting-note">
          When enabled, gyro controls camera rotation.
          Mouse look, touch swipe and gamepad camera
          rotation are disabled. Movement remains active.
        </p>

        <label class="setting-row">
          <span>Mouse Pointer Lock</span>
          <input id="settingPointerLock" type="checkbox">
        </label>

        <h3>Mouse Horizontal Axis</h3>

        <label class="setting-row">
          <span>X Axis</span>
          <select id="settingMouseX">
            <option value="normal">Normal</option>
            <option value="inverted">Inverted</option>
          </select>
        </label>

        <h3>Mouse Vertical Axis</h3>

        <label class="setting-row">
          <span>Y Axis</span>
          <select id="settingMouseY">
            <option value="normal">Normal</option>
            <option value="inverted">Inverted</option>
          </select>
        </label>

        <label class="setting-slider">
          <span>Mouse Sensitivity</span>
          <input
            id="settingMouseSensitivity"
            type="range"
            min="0.001"
            max="0.008"
            step="0.0005"
          >
        </label>

        <label class="setting-slider">
          <span>Touch / Stick Sensitivity</span>
          <input
            id="settingLookSensitivity"
            type="range"
            min="0.002"
            max="0.012"
            step="0.001"
          >
        </label>
      </div>

      <div class="settings-group">
        <h3>Remote Phone VR View</h3>
        <p class="setting-note">Pair your phone as a motion tracker and live-view display. The PC renders the game; the phone receives a low-latency video view.</p>
        <div class="remote-code" id="remoteCode">Not connected</div>
        <p class="setting-note" id="remoteStatus">Remote phone: not connected</p>
        <div class="remote-actions">
          <button type="button" id="remoteConnect">Create connection</button>
          <button type="button" id="remoteDisconnect">Disconnect</button>
          <button type="button" id="remoteVideo">Start phone VR view</button>
          <button type="button" id="remoteCopy">Copy code</button>
        </div>
        <p class="setting-note">Phone page: <span id="remoteUrl"></span></p>
      </div>

      <div class="settings-group">
        <h3>Graphics</h3>

        <label class="setting-row">
          <span>Quality</span>
          <select id="settingGraphics">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
      </div>

      <footer>
        <button type="button" data-reset>Reset View</button>
        <button type="button" class="resume" data-close>
          Resume Game
        </button>
      </footer>
    `;

    document.body.appendChild(panel);

    this.panel = panel;
    this.button = mobile;

    // Open settings
    mobile.addEventListener("click", () => this.toggle());

    // Close settings
    panel.querySelectorAll("[data-close]").forEach(button => {
      button.addEventListener("click", () => this.close());
    });

    // Reset camera
    panel.querySelector("[data-reset]").addEventListener("click", () => {
      controls.reset();
    });

    // Gyroscope
    panel.querySelector("#settingGyro").addEventListener(
      "change",
      async event => {
        await manager.set("gyro", event.target.checked);
        this.sync();
      }
    );

    // Pointer lock
    panel.querySelector("#settingPointerLock").addEventListener(
      "change",
      event => {
        manager.set("pointerLock", event.target.checked);
      }
    );

    // Mouse X axis
    panel.querySelector("#settingMouseX").addEventListener(
      "change",
      event => {
        manager.set(
          "invertX",
          event.target.value === "inverted"
        );
      }
    );

    // Mouse Y axis
    panel.querySelector("#settingMouseY").addEventListener(
      "change",
      event => {
        manager.set(
          "invertY",
          event.target.value === "inverted"
        );
      }
    );

    // Mouse sensitivity
    panel.querySelector("#settingMouseSensitivity").addEventListener(
      "input",
      event => {
        manager.set(
          "mouseSensitivity",
          Number(event.target.value)
        );
      }
    );

    // Touch sensitivity
    panel.querySelector("#settingLookSensitivity").addEventListener(
      "input",
      event => {
        manager.set(
          "lookSensitivity",
          Number(event.target.value)
        );
      }
    );

    // Remote phone gyro connection
    const remoteCode = panel.querySelector("#remoteCode");
    const remoteStatus = panel.querySelector("#remoteStatus");
    const remoteUrl = panel.querySelector("#remoteUrl");
    remoteUrl.textContent = `${location.origin}/phone.html`;
    controls.onRemoteStatus = message => { remoteStatus.textContent = message; };
    panel.querySelector("#remoteConnect").addEventListener("click", () => {
      const code = controls.remoteGyro.connect();
      remoteCode.textContent = code;
      remoteStatus.textContent = "Waiting for phone…";
    });
    panel.querySelector("#remoteVideo").addEventListener("click", async () => {
      const button = panel.querySelector("#remoteVideo");
      if (controls.remoteGyro.peerConnection) {
        controls.remoteGyro.stopVideoShare();
        button.textContent = "Start phone VR view";
      } else {
        const canvas = document.querySelector("#game canvas");
        const ok = await controls.remoteGyro.startVideoShare(canvas);
        if (ok) button.textContent = "Stop phone VR view";
      }
    });
    panel.querySelector("#remoteDisconnect").addEventListener("click", () => {
      panel.querySelector("#remoteVideo").textContent = "Start phone VR view";
      controls.remoteGyro.disconnect();
      remoteCode.textContent = "Not connected";
    });
    panel.querySelector("#remoteCopy").addEventListener("click", async () => {
      const code = controls.remoteGyro.room;
      if (!code) { remoteStatus.textContent = "Create a connection first."; return; }
      try {
        await navigator.clipboard.writeText(code);
        remoteStatus.textContent = "Connection code copied.";
      } catch {
        remoteStatus.textContent = `Connection code: ${code}`;
      }
    });

    // Graphics
    panel.querySelector("#settingGraphics").addEventListener(
      "change",
      event => {
        manager.set("graphics", event.target.value);
      }
    );

    this.sync();

    // ESC key
    this.onKey = event => {
      if (event.key !== "Escape") return;

      if (document.pointerLockElement) return;

      event.preventDefault();
      this.toggle();
    };

    // Browser pointer lock released
    this.onPointerLockChange = () => {
      if (
        !document.pointerLockElement &&
        !this.opened &&
        !this.controls.paused
      ) {
        this.open();
      }
    };

    window.addEventListener("keydown", this.onKey, true);

    document.addEventListener(
      "pointerlockchange",
      this.onPointerLockChange
    );
  }

  sync() {
    const values = this.manager.values;

    this.panel.querySelector("#settingGyro").checked =
      !!this.controls.gyroOn;

    this.panel.querySelector("#settingPointerLock").checked =
      !!values.pointerLock;

    this.panel.querySelector("#settingMouseX").value =
      values.invertX ? "inverted" : "normal";

    this.panel.querySelector("#settingMouseY").value =
      values.invertY ? "inverted" : "normal";

    this.panel.querySelector("#settingMouseSensitivity").value =
      values.mouseSensitivity;

    this.panel.querySelector("#settingLookSensitivity").value =
      values.lookSensitivity;

    this.panel.querySelector("#settingGraphics").value =
      values.graphics || "medium";
  }

  toggle() {
    this.opened ? this.close() : this.open();
  }

  open() {
    this.opened = true;
    this.panel.hidden = false;

    this.controls.setPaused(true);

    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    this.sync();
  }

  close() {
    this.opened = false;
    this.panel.hidden = true;

    this.controls.setPaused(false);
  }

  destroy() {
    window.removeEventListener(
      "keydown",
      this.onKey,
      true
    );

    document.removeEventListener(
      "pointerlockchange",
      this.onPointerLockChange
    );

    this.panel.remove();
    this.button.remove();
  }
}