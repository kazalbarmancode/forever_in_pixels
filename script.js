
/* =========================================================
   FOREVER IN PIXELS
   3D SPHERE → EXPLOSION → IMAGE FORMATION → ORIGINAL PHOTO
========================================================= */

const canvas = document.getElementById("artCanvas");
const ctx = canvas.getContext("2d");

const canvasWrap = document.getElementById("canvasWrap");
const imageInput = document.getElementById("imageInput");
const placeholder = document.getElementById("placeholder");

let sourceImage = null;
let particles = [];
let stars = [];

let canvasWidth = 0;
let canvasHeight = 0;
let animationStart = 0;
let animationRunning = false;
let animationFrame = null;

// =========================================================
// ANIMATION SETTINGS
// =========================================================

const TOTAL_DURATION = 30000;

const SPHERE_FORM_DURATION = 4000;
const SPHERE_ROTATE_DURATION = 7000;
const EXPLOSION_DURATION = 3000;
const IMAGE_FORM_DURATION = 13000;
const FINAL_REVEAL_DURATION = 3000;

const SPHERE_ROTATE_START = SPHERE_FORM_DURATION;
const EXPLOSION_START =
  SPHERE_FORM_DURATION + SPHERE_ROTATE_DURATION;

const IMAGE_START =
  EXPLOSION_START + EXPLOSION_DURATION;

const REVEAL_START =
  IMAGE_START + IMAGE_FORM_DURATION;

// Image sizing
const IMAGE_PADDING = 24;

// Particle sampling
const PARTICLE_SPACING = 7;
const MAX_PARTICLES = 9000;

// =========================================================
// HELPERS
// =========================================================

function random(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function easeInOutCubic(t) {
  t = clamp(t, 0, 1);

  return t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// =========================================================
// CANVAS RESIZE
// =========================================================

function resizeCanvas() {
  const rect = canvasWrap.getBoundingClientRect();

  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvasWidth = rect.width;
  canvasHeight = rect.height;

  canvas.width = Math.round(canvasWidth * dpr);
  canvas.height = Math.round(canvasHeight * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  createStars();

  if (sourceImage) {
    createParticles();

    if (animationRunning) {
      animationStart = performance.now();
    } else {
      drawOriginalPhoto();
    }
  } else {
    drawBackground();
  }
}

window.addEventListener("resize", resizeCanvas);

// =========================================================
// BACKGROUND
// =========================================================

function createStars() {
  stars = [];

  const totalStars = 100;

  for (let i = 0; i < totalStars; i++) {
    stars.push({
      x: random(0, canvasWidth),
      y: random(0, canvasHeight),
      radius: random(0.3, 1.3),
      alpha: random(0.15, 0.7),
      speed: random(0.5, 2)
    });
  }
}

function drawBackground(time = 0) {
  ctx.fillStyle = "#030208";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Background glow
  const gradient = ctx.createRadialGradient(
    canvasWidth / 2,
    canvasHeight / 2,
    10,
    canvasWidth / 2,
    canvasHeight / 2,
    canvasWidth * 0.65
  );

  gradient.addColorStop(0, "rgba(55, 25, 80, 0.18)");
  gradient.addColorStop(0.6, "rgba(20, 10, 35, 0.08)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Stars
  stars.forEach((star, index) => {
    const twinkle =
      0.45 + Math.sin(time * 0.002 * star.speed + index) * 0.3;

    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);

    ctx.fillStyle = `rgba(220, 190, 255, ${star.alpha * twinkle})`;
    ctx.fill();
  });

  // Small ambient fireworks
  drawFireworks(time);
}

// =========================================================
// FIREWORKS
// =========================================================

function drawFireworks(time) {
  const positions = [
    { x: canvasWidth * 0.16, y: canvasHeight * 0.25 },
    { x: canvasWidth * 0.84, y: canvasHeight * 0.22 },
    { x: canvasWidth * 0.78, y: canvasHeight * 0.76 },
    { x: canvasWidth * 0.2, y: canvasHeight * 0.75 }
  ];

  positions.forEach((position, index) => {
    const cycle = (time / 2400 + index * 0.27) % 1;

    if (cycle > 0.65) return;

    const progress = cycle / 0.65;
    const radius = progress * 24;
    const alpha = 1 - progress;

    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12;

      const x = position.x + Math.cos(angle) * radius;
      const y = position.y + Math.sin(angle) * radius;

      ctx.beginPath();
      ctx.arc(x, y, 1.1, 0, Math.PI * 2);

      ctx.fillStyle = `rgba(195, 145, 255, ${alpha * 0.65})`;
      ctx.fill();
    }
  });
}

// =========================================================
// IMAGE FIT CALCULATION
// =========================================================

function getImageDimensions() {
  const availableWidth = canvasWidth - IMAGE_PADDING * 2;
  const availableHeight = canvasHeight - IMAGE_PADDING * 2;

  const scale = Math.min(
    availableWidth / sourceImage.width,
    availableHeight / sourceImage.height
  );

  const width = sourceImage.width * scale;
  const height = sourceImage.height * scale;

  return {
    width,
    height,
    x: (canvasWidth - width) / 2,
    y: (canvasHeight - height) / 2
  };
}

// =========================================================
// CREATE IMAGE PARTICLES
// =========================================================

function createParticles() {
  if (!sourceImage || !canvasWidth || !canvasHeight) return;

  particles = [];

  const imageSize = getImageDimensions();

  const columns = Math.max(
    1,
    Math.floor(imageSize.width / PARTICLE_SPACING)
  );

  const rows = Math.max(
    1,
    Math.floor(imageSize.height / PARTICLE_SPACING)
  );

  const offCanvas = document.createElement("canvas");
  const offCtx = offCanvas.getContext("2d", {
    willReadFrequently: true
  });

  offCanvas.width = columns;
  offCanvas.height = rows;

  offCtx.drawImage(
    sourceImage,
    0,
    0,
    sourceImage.width,
    sourceImage.height,
    0,
    0,
    columns,
    rows
  );

  const imageData = offCtx.getImageData(
    0,
    0,
    columns,
    rows
  ).data;

  const stepX = imageSize.width / columns;
  const stepY = imageSize.height / rows;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const index = (y * columns + x) * 4;

      const red = imageData[index];
      const green = imageData[index + 1];
      const blue = imageData[index + 2];
      const alpha = imageData[index + 3];

      if (alpha < 90) continue;

      const brightness = (red + green + blue) / 3;

      // Keep even dark image details visible
      if (brightness < 12 && alpha < 180) continue;

      const targetX = imageSize.x + (x + 0.5) * stepX;
      const targetY = imageSize.y + (y + 0.5) * stepY;

      // Fibonacci sphere distribution
      const total = columns * rows;
      const particleIndex = y * columns + x;

      const phi = Math.acos(
        1 - 2 * (particleIndex + 0.5) / total
      );

      const theta = Math.PI * (1 + Math.sqrt(5)) * particleIndex;

      const sphereX = Math.cos(theta) * Math.sin(phi);
      const sphereY = Math.sin(theta) * Math.sin(phi);
      const sphereZ = Math.cos(phi);

      // Explosion direction
      const randomX = random(-0.25, 0.25);
      const randomY = random(-0.25, 0.25);
      const randomZ = random(-0.25, 0.25);

      let directionX = sphereX + randomX;
      let directionY = sphereY + randomY;
      let directionZ = sphereZ + randomZ;

      const length = Math.sqrt(
        directionX * directionX +
        directionY * directionY +
        directionZ * directionZ
      ) || 1;

      directionX /= length;
      directionY /= length;
      directionZ /= length;

      particles.push({
        targetX,
        targetY,

        sphereX,
        sphereY,
        sphereZ,

        directionX,
        directionY,
        directionZ,

        red,
        green,
        blue,
        alpha: alpha / 255,

        radius: random(1.1, 1.9),
        twinkle: random(0, Math.PI * 2)
      });

      if (particles.length >= MAX_PARTICLES) break;
    }

    if (particles.length >= MAX_PARTICLES) break;
  }
}

// =========================================================
// 3D SPHERE POSITION
// =========================================================

function getSpherePosition(particle, angle) {
  const radius = Math.min(canvasWidth, canvasHeight) * 0.27;

  const x = particle.sphereX;
  const y = particle.sphereY;
  const z = particle.sphereZ;

  // Rotate around Y axis
  const rotatedX = x * Math.cos(angle) - z * Math.sin(angle);
  const rotatedZ = x * Math.sin(angle) + z * Math.cos(angle);

  // Slight X rotation
  const tilt = -0.22;

  const rotatedY =
    y * Math.cos(tilt) - rotatedZ * Math.sin(tilt);

  const finalZ =
    y * Math.sin(tilt) + rotatedZ * Math.cos(tilt);

  // Perspective
  const perspective = 1 / (1 + finalZ * 0.28);

  return {
    x: canvasWidth / 2 + rotatedX * radius * perspective,
    y: canvasHeight / 2 + rotatedY * radius * perspective,
    z: finalZ,
    scale: perspective
  };
}

// =========================================================
// DRAW ROUND GLOWING PARTICLE
// =========================================================

function drawParticle(x, y, particle, scale = 1, alpha = 1) {
  if (alpha <= 0) return;

  const radius = particle.radius * scale;

  const red = particle.red;
  const green = particle.green;
  const blue = particle.blue;

  // Soft outer glow
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.4, 0, Math.PI * 2);

  ctx.fillStyle =
    `rgba(${red}, ${green}, ${blue}, ${0.12 * alpha})`;

  ctx.fill();

  // Main round particle
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);

  ctx.fillStyle =
    `rgba(${red}, ${green}, ${blue}, ${particle.alpha * alpha})`;

  ctx.fill();

  // Tiny white highlight
  ctx.beginPath();
  ctx.arc(
    x - radius * 0.2,
    y - radius * 0.2,
    radius * 0.28,
    0,
    Math.PI * 2
  );

  ctx.fillStyle = `rgba(255, 255, 255, ${0.5 * alpha})`;
  ctx.fill();
}

// =========================================================
// DRAW SPHERE
// =========================================================

function drawSphere(time, formationProgress = 1) {
  const rotationProgress = clamp(
    (time - SPHERE_ROTATE_START) / SPHERE_ROTATE_DURATION,
    0,
    1
  );

  const angle = rotationProgress * Math.PI * 2 * 1.25;

  const formation = easeOutCubic(formationProgress);

  particles.forEach((particle) => {
    const point = getSpherePosition(particle, angle);

    const startX = randomPositionX(particle);
    const startY = randomPositionY(particle);

    const x = lerp(startX, point.x, formation);
    const y = lerp(startY, point.y, formation);

    const depthAlpha = clamp(
      0.35 + (point.z + 1) * 0.33,
      0.2,
      1
    );

    drawParticle(
      x,
      y,
      particle,
      point.scale,
      depthAlpha
    );
  });
}

// Deterministic starting positions for sphere formation
function randomPositionX(particle) {
  return canvasWidth / 2 + particle.sphereX * canvasWidth * 0.65;
}

function randomPositionY(particle) {
  return canvasHeight / 2 + particle.sphereY * canvasHeight * 0.65;
}

// =========================================================
// EXPLOSION START POSITION
// =========================================================

function getExplosionStart(particle) {
  const finalRotation = Math.PI * 2 * 1.25;

  return getSpherePosition(particle, finalRotation);
}

// =========================================================
// SPHERE EXPLOSION
// =========================================================

function drawExplosion(time) {
  const progress = clamp(
    (time - EXPLOSION_START) / EXPLOSION_DURATION,
    0,
    1
  );

  const explosionProgress = easeOutCubic(progress);

  const maxDistance = Math.min(canvasWidth, canvasHeight) * 0.48;

  particles.forEach((particle) => {
    const start = getExplosionStart(particle);

    const distance = maxDistance * explosionProgress;

    const x =
      start.x + particle.directionX * distance;

    const y =
      start.y + particle.directionY * distance;

    const scale = Math.max(0.35, 1 - explosionProgress * 0.35);

    drawParticle(
      x,
      y,
      particle,
      scale,
      1 - progress * 0.05
    );
  });
}

// =========================================================
// PARTICLES FORM THE IMAGE
// =========================================================

function drawImageFormation(time) {
  const progress = clamp(
    (time - IMAGE_START) / IMAGE_FORM_DURATION,
    0,
    1
  );

  const formation = easeInOutCubic(progress);

  const maxDistance = Math.min(canvasWidth, canvasHeight) * 0.48;

  particles.forEach((particle) => {
    const start = getExplosionStart(particle);

    // Same particles continue from their explosion positions
    const startX =
      start.x + particle.directionX * maxDistance;

    const startY =
      start.y + particle.directionY * maxDistance;

    // Smoothly move towards image pixel positions
    const x = lerp(
      startX,
      particle.targetX,
      formation
    );

    const y = lerp(
      startY,
      particle.targetY,
      formation
    );

    const alpha = clamp(0.3 + progress * 0.7, 0, 1);

    const scale = lerp(0.8, 1, formation);

    drawParticle(
      x,
      y,
      particle,
      scale,
      alpha
    );
  });
}

// =========================================================
// FINAL PARTICLE PORTRAIT
// =========================================================

function drawFinalPortrait() {
  particles.forEach((particle) => {
    drawParticle(
      particle.targetX,
      particle.targetY,
      particle,
      1,
      1
    );
  });
}

// =========================================================
// DRAW ORIGINAL UPLOADED PHOTO
// =========================================================

function drawOriginalPhoto(alpha = 1) {
  if (!sourceImage) return;

  const imageSize = getImageDimensions();

  ctx.save();

  ctx.globalAlpha = alpha;

  ctx.drawImage(
    sourceImage,
    imageSize.x,
    imageSize.y,
    imageSize.width,
    imageSize.height
  );

  ctx.restore();
}

// =========================================================
// MAIN ANIMATION
// =========================================================

function animate(now) {
  if (!sourceImage) {
    drawBackground(now);
    return;
  }

  if (!animationRunning) {
    drawBackground(now);
    drawOriginalPhoto(1);

    animationFrame = requestAnimationFrame(animate);
    return;
  }

  const elapsed = now - animationStart;

  drawBackground(elapsed);

  // -----------------------------------------
  // PHASE 1: SPHERE FORMATION
  // -----------------------------------------

  if (elapsed < SPHERE_FORM_DURATION) {
    const progress = elapsed / SPHERE_FORM_DURATION;

    drawSphere(elapsed, progress);
  }

  // -----------------------------------------
  // PHASE 2: ROTATING 3D SPHERE
  // -----------------------------------------

  else if (elapsed < EXPLOSION_START) {
    drawSphere(elapsed, 1);
  }

  // -----------------------------------------
  // PHASE 3: SPHERE EXPLOSION
  // -----------------------------------------

  else if (elapsed < IMAGE_START) {
    drawExplosion(elapsed);
  }

  // -----------------------------------------
  // PHASE 4: PARTICLES FORM THE PHOTO
  // -----------------------------------------

  else if (elapsed < REVEAL_START) {
    drawImageFormation(elapsed);
  }

  // -----------------------------------------
  // PHASE 5: ORIGINAL PHOTO REVEAL
  // -----------------------------------------

  else if (elapsed < TOTAL_DURATION) {
    const revealProgress =
      (elapsed - REVEAL_START) / FINAL_REVEAL_DURATION;

    const reveal = easeInOutCubic(revealProgress);

    drawFinalPortrait();

    // Original image gradually appears over the particles
    drawOriginalPhoto(reveal);
  }

  // -----------------------------------------
  // ANIMATION COMPLETE
  // -----------------------------------------

  else {
    animationRunning = false;

    drawBackground(now);
    drawOriginalPhoto(1);
  }

  animationFrame = requestAnimationFrame(animate);
}

// =========================================================
// IMAGE UPLOAD
// =========================================================

imageInput.addEventListener("change", (event) => {
  const file = event.target.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Please select a valid image.");
    return;
  }

  const imageURL = URL.createObjectURL(file);
  const image = new Image();

  image.onload = () => {
    sourceImage = image;

    placeholder.style.display = "none";

    createParticles();

    animationStart = performance.now();
    animationRunning = true;

    if (animationFrame) {
      cancelAnimationFrame(animationFrame);
    }

    animationFrame = requestAnimationFrame(animate);

    URL.revokeObjectURL(imageURL);
  };

  image.onerror = () => {
    alert("Could not load this image. Please try another one.");
    URL.revokeObjectURL(imageURL);
  };

  image.src = imageURL;
});

// =========================================================
// CLICK TO UPLOAD / CHANGE PHOTO
// =========================================================

canvasWrap.addEventListener("click", () => {
  imageInput.click();
});

// =========================================================
// INITIALIZE
// =========================================================

resizeCanvas();

animationFrame = requestAnimationFrame(animate);
