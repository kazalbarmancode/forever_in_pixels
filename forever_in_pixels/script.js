
const canvas = document.getElementById("artCanvas");
const ctx = canvas.getContext("2d");

const canvasWrap = document.getElementById("canvasWrap");
const imageInput = document.getElementById("imageInput");
const placeholder = document.getElementById("placeholder");
const densityInput = document.getElementById("density");
const glowInput = document.getElementById("glow");

// Exact animation timeline: 15 seconds
const TOTAL_DURATION = 15000;
const SCATTER_HOLD = 1000;
const STAGGER = 600;
const FLY_DURATION = 11400;
const REVEAL_DURATION = 2000;

let sourceImage = null;
let particles = [];
let animationStart = 0;
let animationRunning = false;

let canvasWidth = 0;
let canvasHeight = 0;

// Canvas setup
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvasWidth = rect.width;
  canvasHeight = rect.height;

  canvas.width = Math.floor(canvasWidth * dpr);
  canvas.height = Math.floor(canvasHeight * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (sourceImage) {
    createParticles();
  }
}

// Draw image without cropping
function drawImageContain(context, image, x, y, width, height) {
  const scale = Math.min(
    width / image.width,
    height / image.height
  );

  const w = image.width * scale;
  const h = image.height * scale;

  context.drawImage(
    image,
    x + (width - w) / 2,
    y + (height - h) / 2,
    w,
    h
  );
}

// Smooth easing
function easeInOutCubic(t) {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Random position
function randomPosition() {
  return {
    x: Math.random() * canvasWidth,
    y: Math.random() * canvasHeight
  };
}

// Create particles
function createParticles() {
  if (!sourceImage) return;

  const offscreen = document.createElement("canvas");

  const grid = Math.max(
    55,
    Math.min(150, 45 + Number(densityInput.value) * 7)
  );

  offscreen.width = grid;
  offscreen.height = grid;

  const offCtx = offscreen.getContext("2d", {
    willReadFrequently: true
  });

  offCtx.fillStyle = "#050711";
  offCtx.fillRect(0, 0, grid, grid);

  drawImageContain(
    offCtx,
    sourceImage,
    0,
    0,
    grid,
    grid
  );

  const imageData = offCtx.getImageData(
    0, 0, grid, grid
  ).data;

  particles = [];

  const cellW = canvasWidth / grid;
  const cellH = canvasHeight / grid;

  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const index = (y * grid + x) * 4;

      const r = imageData[index];
      const g = imageData[index + 1];
      const b = imageData[index + 2];

      const brightness = (r + g + b) / 3;

      if (brightness < 9) continue;

      const start = randomPosition();

      particles.push({
        x: start.x,
        y: start.y,

        targetX: (x + 0.5) * cellW,
        targetY: (y + 0.5) * cellH,

        color: `rgb(${r}, ${g}, ${b})`,

        size: Math.max(1.5, cellW),

        delay: Math.random() * STAGGER
      });
    }
  }

  animationStart = performance.now();
  animationRunning = true;

  placeholder.classList.add("hidden");
}

// Upload photo
function uploadPhoto(file) {
  if (!file || !file.type.startsWith("image/")) {
    return;
  }

  const url = URL.createObjectURL(file);
  const img = new Image();

  img.onload = () => {
    sourceImage = img;
    createParticles();
    URL.revokeObjectURL(url);
  };

  img.onerror = () => {
    URL.revokeObjectURL(url);
    alert("Image could not be loaded.");
  };

  img.src = url;
}

// Canvas click opens image picker
canvasWrap.addEventListener("click", () => {
  imageInput.click();
});

imageInput.addEventListener("change", (event) => {
  const file = event.target.files?.[0];

  if (!file) return;

  uploadPhoto(file);
});

// Re-upload same photo is also possible
densityInput.addEventListener("change", () => {
  if (sourceImage) {
    createParticles();
  }
});

// Main animation
function animate() {
  requestAnimationFrame(animate);

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  if (!sourceImage) return;

  if (!animationRunning) {
    drawImageContain(
      ctx,
      sourceImage,
      0,
      0,
      canvasWidth,
      canvasHeight
    );
    return;
  }

  const elapsed = performance.now() - animationStart;

  // Particle animation
  for (const particle of particles) {
    const localTime = Math.max(
      0,
      elapsed - SCATTER_HOLD - particle.delay
    );

    const progress = Math.min(
      1,
      localTime / FLY_DURATION
    );

    const eased = easeInOutCubic(progress);

    const x = particle.x +
      (particle.targetX - particle.x) * eased;

    const y = particle.y +
      (particle.targetY - particle.y) * eased;

    const size = particle.size * (
      0.5 + eased * 0.5
    );

    const opacity = Math.min(
      1,
      0.15 + progress * 1.5
    );

    ctx.save();

    ctx.globalAlpha = opacity;

    if (glowInput.checked) {
      ctx.shadowColor = particle.color;
      ctx.shadowBlur = (1 - eased) * 14;
    }

    ctx.fillStyle = particle.color;

    ctx.fillRect(
      x - size / 2,
      y - size / 2,
      size,
      size
    );

    ctx.restore();
  }

  // Original photo appears at the end
  const revealStart = SCATTER_HOLD + STAGGER + FLY_DURATION;

  const revealProgress = Math.max(
    0,
    Math.min(
      1,
      (elapsed - revealStart) / REVEAL_DURATION
    )
  );

  if (revealProgress > 0) {
    ctx.save();

    ctx.globalAlpha = easeInOutCubic(revealProgress);

    drawImageContain(
      ctx,
      sourceImage,
      0,
      0,
      canvasWidth,
      canvasHeight
    );

    ctx.restore();
  }

  // Finish at 15 seconds
  if (elapsed >= TOTAL_DURATION) {
    animationRunning = false;

    ctx.clearRect(
      0,
      0,
      canvasWidth,
      canvasHeight
    );

    drawImageContain(
      ctx,
      sourceImage,
      0,
      0,
      canvasWidth,
      canvasHeight
    );
  }
}

window.addEventListener("resize", resizeCanvas);

resizeCanvas();
animate();
