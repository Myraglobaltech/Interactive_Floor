window.FLOOR_GAMES = window.FLOOR_GAMES || {};

window.FLOOR_GAMES.block_jump = {
  id: "block_jump",
  title: "Block Jump",
  icon: "🟦",
  desc: "Step on the glowing pads and jump along the musical road",
  duration: 60,
  usesCustomTimer: true,
  selfManaged: true,
  singlePlayerOnly: true,

  init() {
    this.active = true;
    this.pendingUpdate = null;
    this.runtime = null;
    const container = document.getElementById("floor-container");
    if (!container) throw new Error("Block Jump requires the game-library floor container.");

    import("./block_jump/runtime.js")
      .then(({ default: runtime }) => {
        if (!this.active) return;
        this.runtime = runtime;
        runtime.init({ container });
        if (this.pendingUpdate) runtime.update(...this.pendingUpdate);
      })
      .catch((error) => {
        if (!this.active) return;
        console.error("Could not start Block Jump:", error);
        this.showError(container);
      });
  },

  showError(container) {
    this.errorElement = document.createElement("div");
    Object.assign(this.errorElement.style, {
      position: "absolute",
      inset: "0",
      zIndex: "20",
      display: "grid",
      placeItems: "center",
      padding: "24px",
      color: "#fff",
      background: "rgba(20, 16, 80, 0.96)",
      font: '700 clamp(18px, 3vw, 32px) "Fredoka", sans-serif',
      textAlign: "center",
    });
    this.errorElement.textContent = "Block Jump could not start. Check WebGL support and reload.";
    container.appendChild(this.errorElement);
  },

  update(ctx, width, height, inputs, addScore, level, endGame, metadata) {
    if (!this.active) return;
    this.pendingUpdate = [ctx, width, height, inputs, addScore, level, endGame, metadata];
    this.runtime?.update(...this.pendingUpdate);
  },

  stop() {
    this.active = false;
    this.runtime?.stop();
    this.runtime = null;
    this.pendingUpdate = null;
    this.errorElement?.remove();
    this.errorElement = null;
  },
};
