let charTime = 0;
let isStrum = false;

function drawCharacter(ctx, delta, canvas) {
  charTime += delta;

  const x = canvas.width / 2;
  const y = 210;
  const bob = Math.sin(charTime * 4) * 6;

  // body
  ctx.fillStyle = "#222";
  ctx.fillRect(x - 18, y + bob, 36, 70);

  // head
  ctx.beginPath();
  ctx.arc(x, y - 20 + bob, 20, 0, Math.PI * 2);
  ctx.fillStyle = "#444";
  ctx.fill();

  // guitar
  ctx.fillStyle = "#8b0000";
  ctx.fillRect(x - 70, y + 30 + bob, 90, 14);

  // arm
  ctx.save();
  ctx.translate(x - 20, y + 35 + bob);
  ctx.rotate(isStrum ? -0.9 : Math.sin(charTime * 6) * 0.1);
  ctx.fillStyle = "#555";
  ctx.fillRect(0, 0, 45, 8);
  ctx.restore();
}
