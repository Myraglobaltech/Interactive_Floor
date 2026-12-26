window.FLOOR_GAMES = window.FLOOR_GAMES || {};

window.FLOOR_GAMES.koi_pond = {
  id: "koi_pond",
  title: "Koi Pond",
  icon: "🐟",
  desc: "Explore a living pond filled with koi, ripples, and hidden surprises",
  duration: 180,
  ownsSetupFlow: true,
  ownsTimer: true,
  selfManaged: true,
  singlePlayerOnly: true,

  init() {
    this.active = true;
    this.pendingUpdate = null;
    this.runtime = null;
    this.previousAspectRatio = window.setAspectRatio;
    this.aspectRatioHandler = (ratio) => this.runtime?.setAspectRatio(ratio);
    window.setAspectRatio = this.aspectRatioHandler;

    const container = document.getElementById("floor-container");
    if (!container) throw new Error("Koi Pond requires the game-library floor container.");
    const ratio = container.classList.contains("ratio-4-3") ? "4:3" : "16:10";

    import("./koi_pond/runtime.js")
      .then(({ default: runtime }) => {
        if (!this.active) return;
        this.runtime = runtime;
        runtime.init({ container, ratio, audioContext: window.SFX?.ctx });
        if (this.pendingUpdate) runtime.update(...this.pendingUpdate);
      })
      .catch((error) => {
        if (!this.active) return;
        console.error("Could not start Koi Pond:", error);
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
      color: "#eafff5",
      background: "rgba(1, 20, 26, 0.94)",
      font: '700 clamp(18px, 3vw, 32px) "Fredoka", sans-serif',
      textAlign: "center",
    });
    this.errorElement.textContent = "Koi Pond could not start. Check WebGL support and reload.";
    container.appendChild(this.errorElement);
  },

  update(ctx, width, height, inputs, _addScore, _level, _endGame, metadata) {
    if (!this.active) return;
    const lidarPoints = Array.isArray(metadata?.lidarBlobs) ? metadata.lidarBlobs : inputs;
    this.pendingUpdate = [ctx, width, height, lidarPoints];
    this.runtime?.update(...this.pendingUpdate);
  },

  setAspectRatio(ratio) {
    this.runtime?.setAspectRatio(ratio);
  },

  stop() {
    this.active = false;
    this.runtime?.stop();
    this.runtime = null;
    this.pendingUpdate = null;
    this.errorElement?.remove();
    this.errorElement = null;

    if (window.setAspectRatio === this.aspectRatioHandler) {
      if (this.previousAspectRatio === undefined) delete window.setAspectRatio;
      else window.setAspectRatio = this.previousAspectRatio;
    }
    this.previousAspectRatio = null;
    this.aspectRatioHandler = null;
  },
};
