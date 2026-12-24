window.FLOOR_GAMES = window.FLOOR_GAMES || {};

window.FLOOR_GAMES.find_me = {
  id: "find_me",
  title: "Find Me!",
  icon: "🎯",
  desc: "Find and step on the matching icon before time runs out",
  duration: 60,
  requiresPlayerSetup: true,

  init() {
    this.time = 0;
    this.items = [];
    this.particles = [];
    this.floaters = [];
    this.ripples = [];
    this.targets = [
      this.pickType(),
      this.pickType()
    ];
    this.finished = false;
    this.spawnItems();
  },

  stop() {
    this.finished = true;
  },

  types: ["flower", "bolt", "fish", "starburst", "star", "butterfly", "heart", "sun"],

  colors: {
    flower: "#f48fb1",
    bolt: "#ffd54f",
    fish: "#70d6e3",
    starburst: "#74c0fc",
    star: "#9d4edd",
    butterfly: "#72ebd4",
    heart: "#ff6b6b",
    sun: "#ffa94d"
  },

  pickType(exclude) {
    const choices = this.types.filter(type => type !== exclude);
    return choices[Math.floor(Math.random() * choices.length)];
  },

  spawnItems() {
    this.items = [];
    const multi = window.gameMode === "multi";
    const count = multi ? 5 : 6;
    const playerIndexes = multi ? [0, 1] : [0];

    for (const playerIndex of playerIndexes) {
      let targetType = this.targets[playerIndex];
      if (!targetType) {
        targetType = this.pickType();
        this.targets[playerIndex] = targetType;
      }

      const decoys = this.types
        .filter(type => type !== targetType)
        .sort(() => Math.random() - 0.5);
      const types = [targetType, ...decoys.slice(0, count - 1)]
        .sort(() => Math.random() - 0.5);

      const bounds = multi
        ? playerIndex === 0
          ? { minX: 0.09, maxX: 0.44, minY: 0.18, maxY: 0.78 }
          : { minX: 0.56, maxX: 0.91, minY: 0.18, maxY: 0.78 }
        : { minX: 0.11, maxX: 0.89, minY: 0.15, maxY: 0.82 };
      const placed = [];

      for (const type of types) {
        let item = null;
        for (let attempt = 0; attempt < 60; attempt += 1) {
          const x = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
          const y = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
          const clear = placed.every(other => Math.hypot(other.x - x, (other.y - y) * 1.25) > 0.17);
          if (clear) {
            item = { x, y, type, playerIndex, isTarget: type === targetType, dwell: 0, scale: 0, shake: 0, grace: 0 };
            break;
          }
        }
        if (item) {
          placed.push(item);
          this.items.push(item);
        }
      }
    }
  },

  drawIcon(ctx, type, x, y, radius) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius / 52, radius / 52);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 4.2;

    if (type === "flower") {
      for (let index = 0; index < 6; index += 1) {
        ctx.save();
        ctx.rotate(index * Math.PI / 3);
        ctx.fillStyle = "#f28bb2";
        ctx.beginPath();
        ctx.ellipse(0, -24, 15, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = "#ffe055";
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (type === "bolt") {
      ctx.fillStyle = "#ffd646";
      ctx.beginPath();
      ctx.moveTo(6, -46); ctx.lineTo(-26, 6); ctx.lineTo(-2, 6);
      ctx.lineTo(-10, 46); ctx.lineTo(28, -8); ctx.lineTo(2, -8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (type === "fish") {
      ctx.fillStyle = "#b93aad";
      ctx.beginPath();
      ctx.moveTo(-24, 0); ctx.lineTo(-48, -24); ctx.lineTo(-42, 0); ctx.lineTo(-48, 24); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(8, 2, 34, 24, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(24, -4, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#18181b";
      ctx.beginPath(); ctx.arc(26, -4, 4, 0, Math.PI * 2); ctx.fill();
    } else if (type === "starburst") {
      ctx.fillStyle = "#74c0fc";
      ctx.beginPath();
      for (let index = 0; index < 24; index += 1) {
        const angle = index * Math.PI / 12;
        const r = index % 2 === 0 ? 46 : 28;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (type === "star") {
      ctx.fillStyle = "#9d4edd";
      ctx.beginPath();
      for (let index = 0; index < 12; index += 1) {
        const angle = index * Math.PI / 6 - Math.PI / 2;
        const r = index % 2 === 0 ? 46 : 23;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (type === "butterfly") {
      ctx.fillStyle = "#72ebd4";
      ctx.beginPath(); ctx.ellipse(-18, -8, 22, 28, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(18, -8, 22, 28, 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#18181b";
      ctx.beginPath(); ctx.ellipse(0, 5, 5, 30, 0, 0, Math.PI * 2); ctx.fill();
    } else if (type === "heart") {
      ctx.fillStyle = "#ff6b6b";
      ctx.beginPath();
      ctx.moveTo(0, 42);
      ctx.bezierCurveTo(-48, 12, -42, -38, 0, -18);
      ctx.bezierCurveTo(42, -38, 48, 12, 0, 42);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = "#ffa94d";
      ctx.beginPath();
      for (let index = 0; index < 20; index += 1) {
        const angle = index * Math.PI / 10;
        const r = index % 2 === 0 ? 48 : 31;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffe066";
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  },

  update(ctx, width, height, inputs, addScore) {
    if (this.finished) return;
    const dt = 1 / 60;
    this.time += dt;

    const background = ctx.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, "#5588d6");
    background.addColorStop(1, "#356dad");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(207, 224, 245, 0.18)";
    ctx.beginPath();
    ctx.ellipse(width / 2, height * 0.98, width * 0.46, height * 0.48, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    if (window.gameMode === "multi") {
      ctx.save();
      ctx.setLineDash([16, 12]);
      ctx.strokeStyle = "rgba(24, 24, 27, 0.35)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.stroke();
      ctx.restore();
    }

    const points = (inputs || []).map(point => ({
      x: point.x * width,
      y: point.y * height,
      radius: (Number(point.hitRadius) || 24 / width) * Math.min(width, height)
    }));

    for (let index = this.items.length - 1; index >= 0; index -= 1) {
      const item = this.items[index];
      item.scale = Math.min(1, item.scale + dt * 5);
      if (item.grace > 0) item.grace -= dt;
      if (item.shake > 0) item.shake -= dt;

      const radius = Math.min(width, height) * (window.gameMode === "multi" ? 0.052 : 0.058);
      const x = item.x * width;
      const y = item.y * height;
      const shakeX = item.shake > 0 ? Math.sin(this.time * 55) * 8 : 0;

      ctx.save();
      ctx.translate(x + shakeX, y);
      ctx.scale(item.scale * (1 + item.dwell * 0.14), item.scale * (1 + item.dwell * 0.14));
      ctx.fillStyle = "rgba(245, 242, 214, 0.96)";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = Math.max(4, radius * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      this.drawIcon(ctx, item.type, x + shakeX, y, radius * 0.78);

      if (item.dwell > 0) {
        ctx.save();
        ctx.strokeStyle = item.isTarget ? "#d6ef56" : "#ff6b6b";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(x, y, radius + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * item.dwell);
        ctx.stroke();
        ctx.restore();
      }

      let stepped = false;
      if (item.grace <= 0) {
        for (const point of points) {
          if (window.gameMode === "multi") {
            const pointPlayer = point.x < width / 2 ? 0 : 1;
            if (pointPlayer !== item.playerIndex) continue;
          }
          if (Math.hypot(point.x - x, point.y - y) <= radius + point.radius) {
            stepped = true;
            break;
          }
        }
      }

      if (stepped) {
        item.dwell = Math.min(1, item.dwell + dt / (item.isTarget ? 0.10 : 0.24));
        if (item.dwell >= 1) {
          if (item.isTarget) {
            addScore(1, item.playerIndex === 1 ? 0.75 : 0.25);
            window.SFX?.pop?.();
            for (let burst = 0; burst < 14; burst += 1) {
              const angle = burst * Math.PI * 2 / 14;
              this.particles.push({
                x, y,
                vx: Math.cos(angle) * (80 + Math.random() * 120),
                vy: Math.sin(angle) * (80 + Math.random() * 120),
                life: 1,
                color: this.colors[item.type]
              });
            }
            this.floaters.push({ x, y: y - 20, text: "+1", life: 1 });
            this.targets[item.playerIndex] = this.pickType(this.targets[item.playerIndex]);
            this.spawnItems();
          } else {
            item.dwell = 0;
            item.shake = 0.35;
            item.grace = 0.35;
            window.SFX?.wrong?.();
          }
          break;
        }
      } else {
        item.dwell = Math.max(0, item.dwell - dt * 4);
      }
    }

    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt * 1.8;
      if (particle.life <= 0) this.particles.splice(index, 1);
      else {
        ctx.globalAlpha = particle.life;
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    for (let index = this.floaters.length - 1; index >= 0; index -= 1) {
      const floater = this.floaters[index];
      floater.y -= 70 * dt;
      floater.life -= dt * 1.2;
      if (floater.life <= 0) this.floaters.splice(index, 1);
      else {
        ctx.save();
        ctx.globalAlpha = floater.life;
        ctx.font = `900 ${Math.round(Math.min(width, height) * 0.045)}px Trebuchet MS, sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 7;
        ctx.strokeStyle = "#18181b";
        ctx.strokeText(floater.text, floater.x, floater.y);
        ctx.fillStyle = "#ffe54f";
        ctx.fillText(floater.text, floater.x, floater.y);
        ctx.restore();
      }
    }

    const activeTargets = this.targets.map((type, index) =>
      window.gameMode === "multi" && index === 1 ? type : type
    );
    const medallionSize = Math.min(width, height) * 0.09;
    const positions = window.gameMode === "multi"
      ? [{ x: width * 0.09, y: height * 0.88, index: 0 }, { x: width * 0.91, y: height * 0.88, index: 1 }]
      : [{ x: width * 0.09, y: height * 0.88, index: 0 }];

    for (const position of positions) {
      ctx.save();
      ctx.translate(position.x, position.y);
      ctx.fillStyle = "#18181b";
      ctx.beginPath();
      ctx.arc(0, 0, medallionSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#cfe0f5";
      ctx.beginPath();
      ctx.arc(0, 0, medallionSize * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      this.drawIcon(ctx, activeTargets[position.index], position.x, position.y, medallionSize * 0.56);
    }
  }
};
