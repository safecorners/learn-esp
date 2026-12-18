import * as THREE from "three";

const INK_HEX = 0x1b263b;
const inkLineMat = new THREE.LineBasicMaterial({ color: INK_HEX });
const inkShellMat = new THREE.MeshBasicMaterial({
  color: INK_HEX,
  side: THREE.BackSide,
});

function makeCanvasTexture(width, height, drawFn) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 직선형 파츠에 깔끔한 잉크 외곽선 추가 */
function addInkEdges(mesh, threshold = 24) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const lines = new THREE.LineSegments(edges, inkLineMat);
  lines.renderOrder = 2;
  mesh.add(lines);
  return mesh;
}

/** 원통/구/곡면 파츠에 툰 스타일 실루엣 외곽선 추가 */
function addInkShell(mesh, scale = 1.055) {
  const shell = new THREE.Mesh(mesh.geometry, inkShellMat);
  shell.scale.setScalar(scale);
  mesh.add(shell);
  return mesh;
}

function tagInteractive(root, id, label) {
  root.traverse((obj) => {
    if (obj.isMesh && obj.material !== inkShellMat) {
      obj.userData.interactive = id;
      obj.userData.label = label;
    }
  });
}

function celMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.62,
    metalness: opts.metalness ?? 0.06,
    ...opts,
  });
}

function createDuPontSleeve(pos) {
  const sleeve = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.42, 0.17), celMat(0x232936, { roughness: 0.7 })),
    35
  );
  sleeve.position.copy(pos);
  sleeve.castShadow = true;
  return sleeve;
}

/**
 * 1) ESP32-WROOM-32 (30핀 USB-C) + 30핀 확장 쉴드 (테크니컬 일러스트 스타일)
 */
export function createESP32WithShield() {
  const group = new THREE.Group();
  group.name = "esp32_shield_assembly";

  const pcbSideMat = celMat(0x252c3b, { roughness: 0.6 });
  const silverMat = celMat(0xdce3ec, { roughness: 0.32, metalness: 0.45 });
  const goldMat = celMat(0xeab83b, { roughness: 0.3, metalness: 0.55 });
  const darkMat = celMat(0x1f2430, { roughness: 0.72 });

  // --- A. 30핀 확장 쉴드 베이스 PCB ---
  const shieldW = 6.8;
  const shieldD = 5.8;
  const shieldH = 0.2;

  const shieldTex = makeCanvasTexture(1536, 1310, (ctx, w, h) => {
    ctx.fillStyle = "#262d3d";
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric PCB traces
    ctx.strokeStyle = "rgba(148, 163, 184, 0.26)";
    ctx.lineWidth = 5;
    for (let i = 0; i < 15; i++) {
      const x = 350 + i * 66;
      ctx.beginPath();
      ctx.moveTo(x, 125);
      ctx.lineTo(x, 420);
      ctx.moveTo(x, 890);
      ctx.lineTo(x, 1185);
      ctx.stroke();

      ctx.fillStyle = "#eab83b";
      [152, 222, 292, 1018, 1088, 1158].forEach((y) => {
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.strokeStyle = "rgba(241, 245, 249, 0.5)";
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 34px monospace";
    ctx.fillText("ESP32 30P EXPANSION SHIELD", 375, 72);

    ctx.font = "bold 28px monospace";
    ctx.fillText("JUMP", 174, 345);
    ctx.fillStyle = "#fde047";
    ctx.fillText("5V / 3.3V", 148, 382);
    ctx.fillStyle = "#f1f5f9";
    ctx.fillText("DC 6.5-12V", 68, 1190);

    const topPins = ["VIN", "GND", "13", "12", "14", "27", "26", "25", "33", "32", "35", "34", "VN", "VP", "EN"];
    const botPins = ["3V3", "GND", "15", "2", "4", "16", "17", "5", "18", "19", "21", "RX", "TX", "22", "23"];
    ctx.font = "bold 23px monospace";
    ctx.textAlign = "center";
    topPins.forEach((lbl, idx) => ctx.fillText(lbl, 350 + idx * 66, 118));
    botPins.forEach((lbl, idx) => ctx.fillText(lbl, 350 + idx * 66, 1238));
  });

  const shieldMesh = addInkEdges(
    new THREE.Mesh(
      new THREE.BoxGeometry(shieldW, shieldH, shieldD),
      [pcbSideMat, pcbSideMat, celMat(0xffffff, { map: shieldTex, roughness: 0.55 }), pcbSideMat, pcbSideMat, pcbSideMat]
    )
  );
  shieldMesh.position.y = shieldH / 2;
  shieldMesh.castShadow = true;
  shieldMesh.receiveShadow = true;
  group.add(shieldMesh);

  // 4개 금도금 마운팅 홀
  const holeRingGeo = new THREE.TorusGeometry(0.2, 0.052, 12, 24);
  [
    [-shieldW / 2 + 0.36, -shieldD / 2 + 0.36],
    [shieldW / 2 - 0.36, -shieldD / 2 + 0.36],
    [-shieldW / 2 + 0.36, shieldD / 2 - 0.36],
    [shieldW / 2 - 0.36, shieldD / 2 - 0.36],
  ].forEach(([x, z]) => {
    const ring = new THREE.Mesh(holeRingGeo, goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, shieldH + 0.01, z);
    group.add(ring);
  });

  // 좌측 포트들 (USB-C, Micro-USB, DC 배럴잭, 전해 커패시터)
  const shieldUsbC = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.74), silverMat));
  shieldUsbC.position.set(-shieldW / 2 + 0.25, shieldH + 0.14, -1.75);
  shieldUsbC.castShadow = true;
  group.add(shieldUsbC);

  const shieldMicroUsb = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.62), silverMat));
  shieldMicroUsb.position.set(-shieldW / 2 + 0.2, shieldH + 0.11, 0.55);
  shieldMicroUsb.castShadow = true;
  group.add(shieldMicroUsb);

  const dcJack = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.86, 0.84), darkMat));
  dcJack.position.set(-shieldW / 2 + 0.56, shieldH + 0.43, 1.85);
  dcJack.castShadow = true;
  group.add(dcJack);

  const capCan = addInkShell(
    new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.46, 20), silverMat),
    1.07
  );
  capCan.position.set(-2.35, shieldH + 0.23, 0.95);
  capCan.castShadow = true;
  group.add(capCan);

  // 노란색 5V / 3.3V 점퍼
  const jumperBase = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.74), darkMat));
  jumperBase.position.set(-2.35, shieldH + 0.09, -1.05);
  group.add(jumperBase);
  const jumperCap = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.48, 0.44), celMat(0xf4c430, { roughness: 0.45 })));
  jumperCap.position.set(-2.35, shieldH + 0.34, -0.94);
  jumperCap.castShadow = true;
  group.add(jumperCap);

  // 쉴드 빨간 전원 LED
  const shieldPwrLedMat = new THREE.MeshStandardMaterial({
    color: 0xe64833,
    emissive: 0xd93829,
    emissiveIntensity: 1.8,
  });
  const shieldPwrLed = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.14), shieldPwrLedMat));
  shieldPwrLed.position.set(-2.8, shieldH + 0.05, -2.28);
  group.add(shieldPwrLed);

  // 상/하단 3열 수컷 핀 헤더
  const pinStartX = -1.85;
  const pinStepX = 0.295;
  const topRowsZ = [-2.25, -1.96, -1.67];
  const botRowsZ = [1.67, 1.96, 2.25];

  const headerBaseGeo = new THREE.BoxGeometry(15 * pinStepX + 0.14, 0.19, 0.88);
  const topHeaderBase = addInkEdges(new THREE.Mesh(headerBaseGeo, darkMat));
  topHeaderBase.position.set(pinStartX + 7 * pinStepX, shieldH + 0.095, -1.96);
  group.add(topHeaderBase);

  const botHeaderBase = addInkEdges(new THREE.Mesh(headerBaseGeo, darkMat));
  botHeaderBase.position.set(pinStartX + 7 * pinStepX, shieldH + 0.095, 1.96);
  group.add(botHeaderBase);

  const instPins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.058, 0.44, 0.058), goldMat, 15 * 6);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let col = 0; col < 15; col++) {
    const x = pinStartX + col * pinStepX;
    for (const z of [...topRowsZ, ...botRowsZ]) {
      dummy.position.set(x, shieldH + 0.28, z);
      dummy.updateMatrix();
      instPins.setMatrixAt(idx++, dummy.matrix);
    }
  }
  instPins.instanceMatrix.needsUpdate = true;
  group.add(instPins);

  // 중앙 암컷 소켓 레일
  const socketGeo = new THREE.BoxGeometry(15 * pinStepX + 0.16, 0.48, 0.26);
  const topSocket = addInkEdges(new THREE.Mesh(socketGeo, darkMat));
  topSocket.position.set(pinStartX + 7 * pinStepX, shieldH + 0.24, -1.12);
  group.add(topSocket);
  const botSocket = addInkEdges(new THREE.Mesh(socketGeo, darkMat));
  botSocket.position.set(pinStartX + 7 * pinStepX, shieldH + 0.24, 1.12);
  group.add(botSocket);

  // --- B. ESP32-WROOM-32 DevKit 보드 (진한 코발트 네이비/다크 보드) ---
  const devGroup = new THREE.Group();
  devGroup.position.set(0.32, shieldH + 0.48, 0);

  const devW = 5.15;
  const devD = 2.62;
  const devH = 0.16;

  const devTex = makeCanvasTexture(1024, 520, (ctx, w, h) => {
    ctx.fillStyle = "#223456"; // Classic technical-manual cobalt-navy board
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = "#eab83b";
    for (let i = 0; i < 15; i++) {
      const x = 135 + i * 54;
      ctx.beginPath();
      ctx.arc(x, 34, 9, 0, Math.PI * 2);
      ctx.arc(x, h - 34, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 22px monospace";
    ctx.fillText("EN", 92, 130);
    ctx.fillText("BOOT", 76, 405);
    ctx.fillText("PWR", 402, 165);
    ctx.fillText("D2", 412, 238);
  });

  const devSideMat = celMat(0x1f3050, { roughness: 0.6 });
  const devPcb = addInkEdges(
    new THREE.Mesh(
      new THREE.BoxGeometry(devW, devH, devD),
      [devSideMat, devSideMat, celMat(0xffffff, { map: devTex, roughness: 0.55 }), devSideMat, devSideMat, devSideMat]
    )
  );
  devPcb.position.y = devH / 2;
  devPcb.castShadow = true;
  devPcb.receiveShadow = true;
  devGroup.add(devPcb);

  // ESP-WROOM-32 실버 RF 쉴드 캔
  const rfTex = makeCanvasTexture(768, 768, (ctx, w, h) => {
    ctx.fillStyle = "#e3e8ef";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#8a96a6";
    ctx.lineWidth = 14;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.fillStyle = "#1b263b";
    ctx.textAlign = "center";
    ctx.font = "bold 58px sans-serif";
    ctx.fillText("ESP-WROOM-32", w / 2, 285);
    ctx.fillStyle = "#0f8b8d";
    ctx.font = "bold 40px monospace";
    ctx.fillText("Wi-Fi + BLE", w / 2, 370);
    ctx.fillStyle = "#475569";
    ctx.font = "bold 50px sans-serif";
    ctx.fillText("CE  FC", w / 2, 505);
  });
  const rfCan = addInkEdges(
    new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.3, 1.72),
      [silverMat, silverMat, celMat(0xffffff, { map: rfTex, roughness: 0.38, metalness: 0.35 }), silverMat, silverMat, silverMat]
    )
  );
  rfCan.position.set(1.05, devH + 0.15, 0);
  rfCan.castShadow = true;
  devGroup.add(rfCan);

  // PCB 미앤더 안테나
  const antTex = makeCanvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = "#1d2b48";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#eab83b";
    ctx.lineWidth = 18;
    ctx.lineCap = "square";
    ctx.beginPath();
    ctx.moveTo(30, 75);
    ctx.lineTo(198, 75);
    ctx.lineTo(198, 165);
    ctx.lineTo(62, 165);
    ctx.lineTo(62, 255);
    ctx.lineTo(198, 255);
    ctx.lineTo(198, 345);
    ctx.lineTo(62, 345);
    ctx.lineTo(62, 435);
    ctx.stroke();
  });
  const antennaPad = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 1.68),
    celMat(0xffffff, { map: antTex, roughness: 0.5 })
  );
  antennaPad.rotation.x = -Math.PI / 2;
  antennaPad.position.set(2.22, devH + 0.008, 0);
  devGroup.add(antennaPad);

  // USB-C 포트 + EN/BOOT 버튼 + UART IC
  const devUsbC = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.76), silverMat));
  devUsbC.position.set(-devW / 2 + 0.26, devH + 0.14, 0);
  devUsbC.castShadow = true;
  devGroup.add(devUsbC);

  [-0.78, 0.78].forEach((z) => {
    const frame = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.24), silverMat));
    frame.position.set(-devW / 2 + 0.46, devH + 0.06, z);
    devGroup.add(frame);
    const cap = addInkEdges(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 14), darkMat), 40);
    cap.position.set(-devW / 2 + 0.46, devH + 0.14, z);
    devGroup.add(cap);
  });

  const uartChip = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.48), darkMat));
  uartChip.position.set(-0.95, devH + 0.07, 0.25);
  devGroup.add(uartChip);

  const devPwrLed = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.12), shieldPwrLedMat));
  devPwrLed.position.set(-0.4, devH + 0.045, -0.58);
  devGroup.add(devPwrLed);

  const statusLedMat = new THREE.MeshStandardMaterial({
    color: 0x0f8b8d,
    emissive: 0x0f8b8d,
    emissiveIntensity: 1.8,
  });
  const statusLed = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.12), statusLedMat));
  statusLed.position.set(-0.4, devH + 0.045, -0.25);
  devGroup.add(statusLed);

  group.add(devGroup);

  const pinAnchor = (side, colIndex, rowIndex = 0) => {
    const x = pinStartX + colIndex * pinStepX;
    const z = side === "top" ? topRowsZ[rowIndex] : botRowsZ[rowIndex];
    return new THREE.Vector3(x, shieldH + 0.56, z);
  };

  const anchors = {
    gndTop: pinAnchor("top", 1, 2),
    d26: pinAnchor("top", 6, 0),
    d25: pinAnchor("top", 7, 0),
    d33: pinAnchor("top", 8, 0),
    vccBot: pinAnchor("bot", 7, 1),
    gndBot: pinAnchor("bot", 1, 2),
    d18: pinAnchor("bot", 8, 0),
    d19: pinAnchor("bot", 9, 0),
    d21: pinAnchor("bot", 10, 0),
  };

  Object.values(anchors).forEach((pt) => {
    const sleevePos = pt.clone();
    sleevePos.y = shieldH + 0.36;
    group.add(createDuPontSleeve(sleevePos));
  });

  tagInteractive(group, "esp32", "ESP32-WROOM-32 + 30핀 확장 쉴드");

  return {
    group,
    statusLedMat,
    anchors,
    calloutAnchor: new THREE.Vector3(0.4, 1.35, -0.2),
  };
}

/**
 * 2) RGB LED 모듈 (- R G B 공통 음극 + 잉크 실루엣 + 발광 글로우)
 */
export function createRGBLedModule() {
  const group = new THREE.Group();
  group.name = "rgb_led_module";

  const tex = makeCanvasTexture(512, 640, (ctx, w, h) => {
    ctx.fillStyle = "#252c3b";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(248,250,252,0.5)";
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 46px monospace";
    ctx.fillText("R1", 390, 260);
    ctx.fillText("R2", 225, 425);
    ctx.fillText("R3", 45, 260);
    ctx.font = "bold 62px monospace";
    ctx.fillText("-  R  G  B", 46, 565);
  });

  const pcbSide = celMat(0x252c3b);
  const pcb = addInkEdges(
    new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.16, 1.9),
      [pcbSide, pcbSide, celMat(0xffffff, { map: tex }), pcbSide, pcbSide, pcbSide]
    )
  );
  pcb.position.y = 0.08;
  pcb.castShadow = true;
  pcb.receiveShadow = true;
  group.add(pcb);

  // SMD 저항 3개
  [
    [-0.48, -0.05],
    [0.0, 0.32],
    [0.48, -0.05],
  ].forEach(([x, z]) => {
    const r = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.07, 0.11), celMat(0x141821)));
    r.position.set(x, 0.19, z);
    group.add(r);
  });

  // 4핀 커넥터 블록
  const headerBlock = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.28, 0.44), celMat(0x1f2430)));
  headerBlock.position.set(0, 0.16, 1.1);
  headerBlock.castShadow = true;
  group.add(headerBlock);

  // 5mm RGB LED 캡슐 (잉크 외곽선 + 발광 바디 + 바닥 라디얼 글로우)
  const ledFlange = addInkShell(
    new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.12, 24), celMat(0xf1f5f9)),
    1.07
  );
  ledFlange.position.set(0, 0.22, -0.15);
  group.add(ledFlange);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x0f8b8d,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    transparent: true,
    opacity: 0.92,
  });

  const ledCyl = addInkShell(
    new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.44, 24), ledMat),
    1.07
  );
  ledCyl.position.set(0, 0.5, -0.15);
  ledCyl.castShadow = true;
  group.add(ledCyl);

  const ledDome = addInkShell(
    new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), ledMat),
    1.07
  );
  ledDome.position.set(0, 0.72, -0.15);
  group.add(ledDome);

  // 부드러운 방사형 바닥 글로우 텍스처
  const glowTex = makeCanvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,0.65)");
    g.addColorStop(0.45, "rgba(255,255,255,0.22)");
    g.addColorStop(1, "rgba(255,255,255,0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const glowDiscMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0x0f8b8d,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const glowDisc = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), glowDiscMat);
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.set(0, 0.025, -0.15);
  group.add(glowDisc);

  const pointLight = new THREE.PointLight(0x0f8b8d, 3.2, 6.5, 1.8);
  pointLight.position.set(0, 1.0, -0.15);
  group.add(pointLight);

  tagInteractive(group, "rgb", "RGB LED 모듈 (클릭: ON/OFF 토글)");

  function setRGB(r, g, b) {
    const color = new THREE.Color(r / 255, g / 255, b / 255);
    const brightness = Math.max(r, g, b) / 255;
    ledMat.emissive.copy(color);
    ledMat.emissiveIntensity = brightness > 0.01 ? 0.45 + brightness * 1.65 : 0.0;
    ledMat.color.setRGB(
      0.78 + (r / 255) * 0.22,
      0.78 + (g / 255) * 0.22,
      0.78 + (b / 255) * 0.22
    );
    glowDiscMat.color.copy(color);
    glowDiscMat.opacity = brightness * 0.65;
    pointLight.color.copy(color);
    pointLight.intensity = brightness * 3.8;
  }

  return {
    group,
    setRGB,
    calloutAnchor: new THREE.Vector3(0, 1.05, -0.15),
    pinOffsets: {
      gnd: new THREE.Vector3(-0.36, 0.16, 1.3),
      r: new THREE.Vector3(-0.12, 0.16, 1.3),
      g: new THREE.Vector3(0.12, 0.16, 1.3),
      b: new THREE.Vector3(0.36, 0.16, 1.3),
    },
  };
}

/**
 * 3) Tower Pro SG90 서보모터 (코발트 블루 셀셰이딩 + 잉크 외곽선 + 회전 흰색 혼)
 */
export function createServoSG90() {
  const group = new THREE.Group();
  group.name = "servo_sg90";

  const blueBodyMat = new THREE.MeshStandardMaterial({
    color: 0x266be0,
    roughness: 0.4,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
  });

  const body = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(2.26, 2.12, 1.2), blueBodyMat));
  body.position.y = 1.06;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 내부 기어 실루엣
  const motorCan = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 16), celMat(0x64748b));
  motorCan.position.set(-0.48, 0.82, 0);
  group.add(motorCan);

  const wing = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.2), blueBodyMat));
  wing.position.y = 1.6;
  wing.castShadow = true;
  group.add(wing);

  const gearTopBig = addInkShell(
    new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.44, 24), blueBodyMat),
    1.055
  );
  gearTopBig.position.set(0.55, 2.34, 0);
  gearTopBig.castShadow = true;
  group.add(gearTopBig);

  const gearTopSmall = addInkShell(
    new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 18), blueBodyMat),
    1.07
  );
  gearTopSmall.position.set(-0.08, 2.3, 0);
  group.add(gearTopSmall);

  // Tower Pro SG90 앞면 라벨
  const labelTex = makeCanvasTexture(512, 420, (ctx, w, h) => {
    ctx.fillStyle = "#161c28";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#e0bc55";
    ctx.lineWidth = 12;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = "#f0d37b";
    ctx.textAlign = "center";
    ctx.font = "bold 58px Georgia, serif";
    ctx.fillText("Tower Pro", w / 2, 118);
    ctx.font = "600 40px sans-serif";
    ctx.fillText("Micro Servo", w / 2, 214);
    ctx.fillText("9g", w / 2, 272);
    ctx.font = "bold 62px monospace";
    ctx.fillText("SG90", w / 2, 362);
  });
  const sticker = new THREE.Mesh(
    new THREE.PlaneGeometry(1.76, 1.34),
    celMat(0xffffff, { map: labelTex, roughness: 0.5 })
  );
  sticker.position.set(0, 0.86, 0.61);
  group.add(sticker);

  // 회전하는 흰색 서보 혼
  const hornPivot = new THREE.Group();
  hornPivot.position.set(0.55, 2.6, 0);

  const whiteMat = celMat(0xfdfcf9, { roughness: 0.45 });
  const hub = addInkShell(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.26, 20), whiteMat), 1.07);
  hub.castShadow = true;
  hornPivot.add(hub);

  const arm = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.15, 0.36), whiteMat));
  arm.position.y = 0.08;
  arm.castShadow = true;
  hornPivot.add(arm);

  const pointerDot = addInkShell(
    new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 14), celMat(0x0f8b8d)),
    1.15
  );
  pointerDot.position.set(1.12, 0.09, 0);
  hornPivot.add(pointerDot);

  const screw = addInkShell(
    new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 14), celMat(0xcbd5e1, { metalness: 0.6 })),
    1.12
  );
  screw.position.y = 0.17;
  hornPivot.add(screw);

  // 0~180° 점선 반원 각도 가이드
  const arcPoints = [];
  for (let deg = 0; deg <= 180; deg += 5) {
    const rad = THREE.MathUtils.degToRad(deg - 90);
    arcPoints.push(new THREE.Vector3(Math.cos(rad) * 1.75, 0.03, -Math.sin(rad) * 1.75));
  }
  const arcLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(arcPoints),
    new THREE.LineDashedMaterial({ color: 0x0f8b8d, dashSize: 0.16, gapSize: 0.12 })
  );
  arcLine.computeLineDistances();
  arcLine.position.set(0.55, 2.55, 0);
  group.add(arcLine);

  group.add(hornPivot);
  tagInteractive(group, "servo", "SG90 서보모터 (클릭: 0° / 90° / 180° 전환)");

  let currentAngle = 90;
  let targetAngle = 90;

  function setTargetAngle(deg) {
    targetAngle = Math.max(0, Math.min(180, Number(deg)));
  }

  function update(dt) {
    currentAngle += (targetAngle - currentAngle) * Math.min(1, dt * 12);
    hornPivot.rotation.y = THREE.MathUtils.degToRad(currentAngle - 90);
  }

  return {
    group,
    setTargetAngle,
    update,
    calloutAnchor: new THREE.Vector3(0.55, 2.85, 0),
    wireOrigin: new THREE.Vector3(-1.13, 0.3, 0),
  };
}

/**
 * 4) HC-SR04 초음파 센서 + 드래그 가능한 3D 장애물 블록 + 바닥 점선 거리 표시
 */
export function createUltrasonicHCSR04() {
  const group = new THREE.Group();
  group.name = "ultrasonic_hcsr04";

  const pcbTex = makeCanvasTexture(768, 384, (ctx, w, h) => {
    ctx.fillStyle = "#2b569e";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 7;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 54px monospace";
    ctx.textAlign = "center";
    ctx.fillText("HC-SR04", w / 2, 192);
    ctx.font = "bold 40px monospace";
    ctx.fillText("T", 54, 332);
    ctx.fillText("R", w - 54, 332);
    ctx.font = "bold 28px monospace";
    ctx.fillText("Vcc Trig Echo Gnd", w / 2, 344);
  });

  const blueSide = celMat(0x254b8a);
  const pcb = addInkEdges(
    new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 1.95, 0.18),
      [blueSide, blueSide, blueSide, blueSide, celMat(0xffffff, { map: pcbTex }), blueSide]
    )
  );
  pcb.position.y = 1.15;
  pcb.castShadow = true;
  pcb.receiveShadow = true;
  group.add(pcb);

  // 후면 IC 칩 3개
  [-1.0, 0.0, 1.0].forEach((x) => {
    const ic = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.11), celMat(0x202632)));
    ic.position.set(x, 1.15, -0.14);
    group.add(ic);
  });

  // 미니 브레드보드 느낌의 아이보리 스탠드
  const stand = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.24, 0.85), celMat(0xf4f0e6)));
  stand.position.y = 0.12;
  stand.castShadow = true;
  stand.receiveShadow = true;
  group.add(stand);

  // 트윈 알루미늄 초음파 송수신기 + 잉크 실루엣 + 메쉬 그릴
  const aluMat = celMat(0xd6dee8, { roughness: 0.32, metalness: 0.42 });
  const meshTex = makeCanvasTexture(384, 384, (ctx, w, h) => {
    ctx.fillStyle = "#2b3340";
    ctx.fillRect(0, 0, w, h);
    const rad = ctx.createRadialGradient(w / 2, h / 2, 14, w / 2, h / 2, w / 2);
    rad.addColorStop(0, "#758296");
    rad.addColorStop(0.55, "#333d4f");
    rad.addColorStop(1, "#1b263b");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
    ctx.lineWidth = 4;
    for (let i = 0; i <= w; i += 20) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });

  [-1.22, 1.22].forEach((x) => {
    const can = addInkShell(
      new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.73, 1.06, 30), aluMat),
      1.055
    );
    can.rotation.x = Math.PI / 2;
    can.position.set(x, 1.2, 0.58);
    can.castShadow = true;
    group.add(can);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 10, 30), aluMat);
    rim.position.set(x, 1.2, 1.11);
    group.add(rim);

    const grille = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28), celMat(0xffffff, { map: meshTex, roughness: 0.6 }));
    grille.position.set(x, 1.2, 1.12);
    group.add(grille);
  });

  // 4MHz 크리스탈 + 4핀 커넥터
  const crystal = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 0.3), aluMat));
  crystal.position.set(0, 1.72, 0.22);
  group.add(crystal);

  const sonarConn = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.24, 0.38), celMat(0x1f2430)));
  sonarConn.position.set(0, 0.34, -0.24);
  group.add(sonarConn);

  // 바닥 위 틸(Teal) 점선 거리 측정선
  const measureLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.06, 1.15),
    new THREE.Vector3(0, 0.06, 4.0),
  ]);
  const measureLineMat = new THREE.LineDashedMaterial({
    color: 0x0f8b8d,
    dashSize: 0.22,
    gapSize: 0.14,
  });
  const measureLine = new THREE.Line(measureLineGeo, measureLineMat);
  measureLine.computeLineDistances();
  group.add(measureLine);

  // 초음파 파동 아크 링 3개
  const rings = [];
  const ringGeo = new THREE.RingGeometry(0.28, 0.35, 32);
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0x0f8b8d,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, rMat);
    ring.position.set(0, 1.15, 1.2);
    group.add(ring);
    rings.push({ mesh: ring, mat: rMat, offset: i / 3 });
  }

  // --- 드래그 가능한 3D 테라코타 장애물 블록 (Learn-Arduino 자동차/블록 감성!) ---
  const obstacleGroup = new THREE.Group();
  obstacleGroup.position.set(0, 0, 4.0);

  const obsMat = celMat(0xd9614b, { roughness: 0.52 });
  const obsBase = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 1.25), obsMat));
  obsBase.position.y = 0.52;
  obsBase.castShadow = true;
  obsBase.receiveShadow = true;
  obstacleGroup.add(obsBase);

  const obsTop = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.46, 0.95), celMat(0xe57a65, { roughness: 0.5 })));
  obsTop.position.set(0, 1.12, 0.04);
  obsTop.castShadow = true;
  obstacleGroup.add(obsTop);

  // 바퀴 4개 (귀여운 테스트 카 디테일)
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16);
  const wheelMat = celMat(0x232936);
  [
    [-0.72, 0.24, -0.62],
    [0.72, 0.24, -0.62],
    [-0.72, 0.24, 0.62],
    [0.72, 0.24, 0.62],
  ].forEach(([x, y, z]) => {
    const w = addInkShell(new THREE.Mesh(wheelGeo, wheelMat), 1.1);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, y, z);
    w.castShadow = true;
    obstacleGroup.add(w);
  });

  // 바닥 틸 선택 링
  const ringHalo = new THREE.Mesh(
    new THREE.RingGeometry(1.22, 1.32, 32),
    new THREE.MeshBasicMaterial({ color: 0x0f8b8d, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  ringHalo.rotation.x = -Math.PI / 2;
  ringHalo.position.y = 0.03;
  obstacleGroup.add(ringHalo);

  group.add(obstacleGroup);

  tagInteractive(group, "sonar", "HC-SR04 초음파 거리 센서");
  tagInteractive(obstacleGroup, "obstacle", "장애물 (마우스로 앞뒤 드래그!)");

  let currentCm = 28;
  let targetCm = 28;
  let pulsePhase = 0;

  function cmToLocalZ(cm) {
    const clamped = Math.max(4, Math.min(85, Number(cm)));
    return 1.75 + ((clamped - 4) / 81) * 5.0;
  }

  function localZToCm(z) {
    const ratio = (z - 1.75) / 5.0;
    return Math.max(4, Math.min(85, 4 + ratio * 81));
  }

  function setDistance(cm) {
    if (cm === null || cm === undefined || Number.isNaN(Number(cm))) return;
    targetCm = Math.max(4, Math.min(85, Number(cm)));
  }

  function update(dt) {
    currentCm += (targetCm - currentCm) * Math.min(1, dt * 11);
    const obsZ = cmToLocalZ(currentCm);
    obstacleGroup.position.z = obsZ;

    // 바닥 점선 길이 갱신
    const posAttr = measureLine.geometry.attributes.position;
    posAttr.setXYZ(1, 0, 0.06, obsZ - 0.62);
    posAttr.needsUpdate = true;
    measureLine.computeLineDistances();

    const colorHex =
      currentCm < 20 ? 0xc94a38 : currentCm < 42 ? 0xd99b26 : 0x0f8b8d;
    measureLineMat.color.setHex(colorHex);

    const beamLen = Math.max(0.4, obsZ - 1.75);
    pulsePhase = (pulsePhase + dt * 1.1) % 1;
    rings.forEach(({ mesh, mat, offset }) => {
      const p = (pulsePhase + offset) % 1;
      mesh.position.z = 1.18 + p * beamLen;
      const s = 0.65 + p * (0.65 + beamLen * 0.22);
      mesh.scale.set(s, s, 1);
      mat.color.setHex(colorHex);
      mat.opacity = (1 - p) * 0.58;
    });
  }

  return {
    group,
    obstacleGroup,
    setDistance,
    localZToCm,
    update,
    calloutAnchor: new THREE.Vector3(0, 2.2, 0.4),
    getObstacleAnchor: () => new THREE.Vector3(0, 1.4, obstacleGroup.position.z),
    getMidMeasureAnchor: () => new THREE.Vector3(0, 0.25, (1.15 + obstacleGroup.position.z - 0.6) * 0.5),
    pinOffsets: {
      vcc: new THREE.Vector3(-0.4, 0.34, -0.38),
      trig: new THREE.Vector3(-0.14, 0.34, -0.38),
      echo: new THREE.Vector3(0.14, 0.34, -0.38),
      gnd: new THREE.Vector3(0.4, 0.34, -0.38),
    },
  };
}

/**
 * 5) 잉크 외곽선 점퍼 와이어 + 애니메이션 전류 흐름 펄스
 */
export function createFlowWire(start, end, colorHex, arcHeight = 1.15, pulseCount = 2) {
  const mid1 = start.clone().lerp(end, 0.28);
  mid1.y = Math.max(start.y, end.y) + arcHeight;
  const mid2 = start.clone().lerp(end, 0.72);
  mid2.y = Math.max(start.y, end.y) + arcHeight * 0.85;

  const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end]);
  const geo = new THREE.TubeGeometry(curve, 36, 0.048, 10, false);
  const mesh = new THREE.Mesh(geo, celMat(colorHex, { roughness: 0.48 }));
  mesh.castShadow = true;

  // 은은한 잉크 아웃라인 튜브
  const shellGeo = new THREE.TubeGeometry(curve, 36, 0.064, 10, false);
  const shell = new THREE.Mesh(shellGeo, inkShellMat);
  mesh.add(shell);

  // 전류 흐름 펄스 구체들
  const pulses = [];
  const pulseGeo = new THREE.SphereGeometry(0.088, 12, 10);
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < pulseCount; i++) {
    const dot = new THREE.Mesh(pulseGeo, pulseMat);
    mesh.add(dot);
    pulses.push({ dot, offset: i / pulseCount });
  }

  let phase = 0;

  function update(dt, active, speed = 0.55) {
    phase = (phase + dt * speed) % 1;
    pulses.forEach(({ dot, offset }) => {
      dot.visible = active;
      if (active) {
        curve.getPointAt((phase + offset) % 1, dot.position);
      }
    });
  }

  return {
    mesh,
    curve,
    midPoint: curve.getPointAt(0.5),
    update,
  };
}
