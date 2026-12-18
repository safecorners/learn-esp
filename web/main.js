import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  createESP32WithShield,
  createFlowWire,
  createRGBLedModule,
  createServoSG90,
  createUltrasonicHCSR04,
} from "./models.js";
import { createTransport } from "./transport.js";

// =========================================================
// 1. Three.js 화이트 제도지 아이소메트릭 씬 구성
// =========================================================
const viewport = document.getElementById("viewport");
const tooltip = document.getElementById("tooltip");
const leaderSvg = document.getElementById("leader-svg");
const calloutLayer = document.getElementById("callout-layer");
const telemetryLayer = document.getElementById("telemetry-layer");

const PAPER_COLOR = 0xf8f6f1;
const scene = new THREE.Scene();
scene.background = new THREE.Color(PAPER_COLOR);
scene.fog = new THREE.Fog(PAPER_COLOR, 42, 86);

// 낮은 FOV로 정밀 테크니컬 일러스트레이션 비율 구현
const camera = new THREE.PerspectiveCamera(
  28,
  window.innerWidth / window.innerHeight,
  0.1,
  160
);
const defaultCamPos = new THREE.Vector3(16.8, 16.2, 22.8);
const defaultTarget = new THREE.Vector3(1.6, 0.5, 0.4); // 우측 패널 여백 감안한 중앙 정렬
camera.position.copy(defaultCamPos);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI / 2 - 0.05;
controls.minDistance = 8;
controls.maxDistance = 48;
controls.target.copy(defaultTarget);

// 밝고 균일한 테크니컬 스튜디오 조명
const hemiLight = new THREE.HemisphereLight(0xffffff, 0xeae4d8, 1.35);
hemiLight.position.set(0, 24, 0);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfffdf8, 1.25);
keyLight.position.set(14, 22, 12);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 2;
keyLight.shadow.camera.far = 60;
keyLight.shadow.camera.left = -16;
keyLight.shadow.camera.right = 16;
keyLight.shadow.camera.top = 16;
keyLight.shadow.camera.bottom = -16;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.025;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xeef6ff, 0.45);
fillLight.position.set(-14, 10, -10);
scene.add(fillLight);

// 제도지 순수 그림자 바닥 (종이 색상을 그대로 유지하면서 그림자만 부드럽게 투사!)
const shadowFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(160, 160),
  new THREE.ShadowMaterial({ opacity: 0.14, color: 0x1b263b })
);
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.position.y = 0.0;
shadowFloor.receiveShadow = true;
scene.add(shadowFloor);

// 제도 그리드
const grid = new THREE.GridHelper(64, 64, 0xddd6c8, 0xe8e2d6);
grid.position.y = 0.005;
scene.add(grid);

// =========================================================
// 2. 하드웨어 3D 모델 배치 + 전류 흐름 점퍼선
// =========================================================
const esp32 = createESP32WithShield();
esp32.group.position.set(-2.5, 0.01, -0.8);
scene.add(esp32.group);

const rgbLed = createRGBLedModule();
rgbLed.group.position.set(-2.1, 0.01, -5.6);
scene.add(rgbLed.group);

const servo = createServoSG90();
servo.group.position.set(-4.3, 0.01, 4.1);
scene.add(servo.group);

const sonar = createUltrasonicHCSR04();
sonar.group.position.set(2.9, 0.01, -2.0);
sonar.group.rotation.y = 0; // 전방(+Z) 개방 공간으로 배치해 장애물 전 구간 100% 가시화
scene.add(sonar.group);

scene.updateMatrixWorld(true);
const toWorld = (obj, localVec) => localVec.clone().applyMatrix4(obj.matrixWorld);

const flowWires = {};
const wiresGroup = new THREE.Group();

function addWire(key, start, end, colorHex, arcHeight, pulseCount = 2) {
  const w = createFlowWire(start, end, colorHex, arcHeight, pulseCount);
  flowWires[key] = w;
  wiresGroup.add(w.mesh);
  return w;
}

// RGB LED 배선
addWire("rgb_gnd", toWorld(esp32.group, esp32.anchors.gndTop), toWorld(rgbLed.group, rgbLed.pinOffsets.gnd), 0x262d3d, 1.15, 1);
addWire("rgb_r", toWorld(esp32.group, esp32.anchors.d26), toWorld(rgbLed.group, rgbLed.pinOffsets.r), 0xdc4437, 1.35, 2);
addWire("rgb_g", toWorld(esp32.group, esp32.anchors.d25), toWorld(rgbLed.group, rgbLed.pinOffsets.g), 0x16a34a, 1.48, 2);
addWire("rgb_b", toWorld(esp32.group, esp32.anchors.d33), toWorld(rgbLed.group, rgbLed.pinOffsets.b), 0x2563eb, 1.6, 2);

// SG90 서보 배선
const servoOriginW = toWorld(servo.group, servo.wireOrigin);
addWire("servo_gnd", toWorld(esp32.group, esp32.anchors.gndBot), servoOriginW.clone().add(new THREE.Vector3(0, 0, -0.1)), 0x78350f, 0.9, 1);
addWire("servo_vcc", toWorld(esp32.group, esp32.anchors.vccBot), servoOriginW.clone(), 0xdc4437, 1.05, 2);
addWire("servo_pwm", toWorld(esp32.group, esp32.anchors.d18), servoOriginW.clone().add(new THREE.Vector3(0, 0, 0.1)), 0xea8c1e, 1.25, 2);

// HC-SR04 초음파 배선
addWire("sonar_vcc", toWorld(esp32.group, esp32.anchors.vccBot), toWorld(sonar.group, sonar.pinOffsets.vcc), 0xdc4437, 1.1, 2);
addWire("sonar_trig", toWorld(esp32.group, esp32.anchors.d19), toWorld(sonar.group, sonar.pinOffsets.trig), 0x0f8b8d, 1.28, 2);
addWire("sonar_echo", toWorld(esp32.group, esp32.anchors.d21), toWorld(sonar.group, sonar.pinOffsets.echo), 0x7c3aed, 1.42, 2);
addWire("sonar_gnd", toWorld(esp32.group, esp32.anchors.gndBot), toWorld(sonar.group, sonar.pinOffsets.gnd), 0x262d3d, 0.95, 1);

scene.add(wiresGroup);

// =========================================================
// 3. 2D 프로젝션 콜아웃 카드 & 실시간 와이어 텔레메트리 배지
// =========================================================
const displayOpts = {
  callouts: true,
  telemetry: true,
  flow: true,
  grid: true,
};

const calloutSpecs = [
  {
    id: "rgb",
    icon: "RGB",
    title: "RGB LED",
    desc: "클릭해서 ON/OFF 토글",
    offsetX: -12,
    offsetY: -56,
    getAnchor: () => toWorld(rgbLed.group, rgbLed.calloutAnchor),
    onClick: () => ui.btnRgbToggle.click(),
  },
  {
    id: "sonar",
    icon: "US",
    title: "DISTANCE SENSOR",
    desc: "초음파로 전방 거리 측정",
    offsetX: 12,
    offsetY: -78,
    getAnchor: () => toWorld(sonar.group, sonar.calloutAnchor),
    onClick: () => focusComponent("sonar"),
  },
  {
    id: "obstacle",
    icon: "CAR",
    title: "OBSTACLE",
    desc: "앞뒤로 드래그해서 거리 변경",
    offsetX: 116,
    offsetY: 114,
    getAnchor: () => toWorld(sonar.group, sonar.getObstacleAnchor()),
    onClick: () => focusComponent("sonar"),
  },
  {
    id: "servo",
    icon: "9g",
    title: "SG90 SERVO",
    desc: "클릭해서 0°/90°/180° 회전",
    offsetX: -88,
    offsetY: -62,
    getAnchor: () => toWorld(servo.group, servo.calloutAnchor),
    onClick: () => cycleServo(),
  },
];

const calloutNodes = calloutSpecs.map((spec) => {
  const el = document.createElement("div");
  el.className = "callout-card";
  el.innerHTML = `
    <span class="callout-icon">${spec.icon}</span>
    <div>
      <h4>${spec.title}</h4>
      <p>${spec.desc}</p>
    </div>
  `;
  el.addEventListener("click", spec.onClick);
  calloutLayer.appendChild(el);
  return { spec, el };
});

const telemetrySpecs = [
  {
    id: "vcc",
    dotColor: "#dc4437",
    getPos: () => flowWires.servo_vcc.curve.getPointAt(0.55),
    getText: () => "5 V",
  },
  {
    id: "echo",
    dotColor: "#7c3aed",
    getPos: () => flowWires.sonar_echo.curve.getPointAt(0.55),
    getText: () => `ECHO ${((appState.distance * 58.2) / 1000).toFixed(1)} ms`,
  },
  {
    id: "pwm",
    dotColor: "#d99b26",
    getPos: () => flowWires.servo_pwm.curve.getPointAt(0.35),
    getText: () => `PWM ${Math.round(appState.servo)}°`,
  },
  {
    id: "rgb",
    dotColor: "#0f8b8d",
    getPos: () => flowWires.rgb_g.curve.getPointAt(0.5),
    getText: () => `RGB ${appState.rgb.join("·")}`,
  },
  {
    id: "dist",
    isDist: true,
    getPos: () => toWorld(sonar.group, sonar.getMidMeasureAnchor()),
    getText: () => `${appState.distance.toFixed(1)} cm`,
  },
];

const telemetryNodes = telemetrySpecs.map((spec) => {
  const el = document.createElement("div");
  el.className = spec.isDist ? "wire-pill dist-pill" : "wire-pill";
  if (spec.isDist) {
    el.innerHTML = `<span class="wtext">28.0 cm</span>`;
  } else {
    el.innerHTML = `<span class="wdot" style="background:${spec.dotColor}"></span><span class="wtext"></span>`;
  }
  telemetryLayer.appendChild(el);
  return { spec, el, dot: el.querySelector(".wdot"), text: el.querySelector(".wtext") };
});

const projVec = new THREE.Vector3();
function projectToScreen(worldPos) {
  projVec.copy(worldPos).project(camera);
  if (projVec.z > 1) return null;
  const x = (projVec.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
  return { x, y };
}

function updateOverlays() {
  const maxRightX = window.innerWidth - 392; // 우측 패널과 겹치지 않게 숨김
  const svgParts = [];

  calloutNodes.forEach(({ spec, el }) => {
    if (!displayOpts.callouts) {
      el.style.display = "none";
      return;
    }
    const anchor = projectToScreen(spec.getAnchor());
    if (!anchor || anchor.x < 64 || anchor.x > maxRightX || anchor.y < 60 || anchor.y > window.innerHeight - 60) {
      el.style.display = "none";
      return;
    }
    const cardX = Math.max(150, Math.min(maxRightX - 95, anchor.x + spec.offsetX));
    const cardY = Math.max(92, Math.min(window.innerHeight - 86, anchor.y + spec.offsetY));
    el.style.display = "flex";
    el.style.left = `${cardX}px`;
    el.style.top = `${cardY}px`;

    // 점선 지시선 + 빈 틸 앵커 원
    const lineEndY = spec.offsetY < 0 ? cardY : cardY - 46;
    svgParts.push(
      `<line x1="${anchor.x.toFixed(1)}" y1="${anchor.y.toFixed(1)}" x2="${cardX.toFixed(1)}" y2="${lineEndY.toFixed(1)}" stroke="#1b263b" stroke-width="1.25" stroke-dasharray="3 3" opacity="0.65" />`,
      `<circle cx="${anchor.x.toFixed(1)}" cy="${anchor.y.toFixed(1)}" r="4" fill="#f8f6f1" stroke="#0f8b8d" stroke-width="2" />`
    );
  });

  leaderSvg.innerHTML = svgParts.join("");

  telemetryNodes.forEach(({ spec, el, dot, text }) => {
    if (!displayOpts.telemetry && !spec.isDist) {
      el.style.display = "none";
      return;
    }
    const pt = projectToScreen(spec.getPos());
    if (!pt || pt.x < 68 || pt.x > maxRightX || pt.y < 64 || pt.y > window.innerHeight - 64) {
      el.style.display = "none";
      return;
    }
    el.style.display = "inline-flex";
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y}px`;
    text.textContent = spec.getText();
    if (spec.id === "rgb" && dot) {
      dot.style.background = rgbToHex(...appState.rgb);
    }
  });
}

// =========================================================
// 4. UI 요소 & 앱 상태
// =========================================================
const ui = {
  statusDot: document.getElementById("status-dot"),
  statusModeLabel: document.getElementById("status-mode-label"),
  statusRate: document.getElementById("status-rate"),
  statusSub: document.getElementById("status-sub"),
  drawerBleState: document.getElementById("drawer-ble-state"),
  clockDate: document.getElementById("clock-date"),
  clockTime: document.getElementById("clock-time"),

  btnModeMock: document.getElementById("btn-mode-mock"),
  btnModeBle: document.getElementById("btn-mode-ble"),
  drawerModeMock: document.getElementById("drawer-mode-mock"),
  drawerModeBle: document.getElementById("drawer-mode-ble"),
  bleDrawerDesc: document.getElementById("ble-drawer-desc"),
  btnBleScan: document.getElementById("btn-ble-scan"),
  bleSelect: document.getElementById("ble-select"),
  btnBleConnect: document.getElementById("btn-ble-connect"),
  btnBleDisconnect: document.getElementById("btn-ble-disconnect"),
  bleSupportNote: document.getElementById("ble-support-note"),

  valDistance: document.getElementById("val-distance"),
  valEcho: document.getElementById("val-echo"),
  distanceBar: document.getElementById("distance-bar"),
  sonarChart: document.getElementById("sonar-chart"),
  mockSonarBox: document.getElementById("mock-sonar-box"),
  chkSimWave: document.getElementById("chk-sim-wave"),
  sldSimDistance: document.getElementById("sld-sim-distance"),

  pinRgb: document.getElementById("pin-rgb"),
  pinServo: document.getElementById("pin-servo"),
  pinSonar: document.getElementById("pin-sonar"),

  rgbLiveDot: document.getElementById("rgb-live-dot"),
  rgbPicker: document.getElementById("rgb-picker"),
  btnRgbToggle: document.getElementById("btn-rgb-toggle"),
  sldR: document.getElementById("sld-r"),
  sldG: document.getElementById("sld-g"),
  sldB: document.getElementById("sld-b"),
  valR: document.getElementById("val-r"),
  valG: document.getElementById("val-g"),
  valB: document.getElementById("val-b"),

  valServo: document.getElementById("val-servo"),
  valServoMs: document.getElementById("val-servo-ms"),
  sldServo: document.getElementById("sld-servo"),
  btnServoSweep: document.getElementById("btn-servo-sweep"),

  btnAutoRun: document.getElementById("btn-auto-run"),
  iconPlay: document.getElementById("icon-play"),
  iconStop: document.getElementById("icon-stop"),
  autoBadge: document.getElementById("auto-badge"),
  btnCopyCode: document.getElementById("btn-copy-code"),

  codeDist: document.getElementById("code-dist"),
  codeRgb: document.getElementById("code-rgb"),
  codeServo: document.getElementById("code-servo"),
  codeAuto: document.getElementById("code-auto"),
  codeLineRgb: document.getElementById("code-line-rgb"),
  codeLineServo: document.getElementById("code-line-servo"),
  codeLineAuto: document.getElementById("code-line-auto"),

  monDot: document.getElementById("mon-dot"),
  monLabel: document.getElementById("mon-label"),
  monState: document.getElementById("mon-state"),
  packetLog: document.getElementById("packet-log"),
  btnClearLog: document.getElementById("btn-clear-log"),

  optCallouts: document.getElementById("opt-callouts"),
  optTelemetry: document.getElementById("opt-telemetry"),
  optFlow: document.getElementById("opt-flow"),
  optGrid: document.getElementById("opt-grid"),
  optResetCam: document.getElementById("opt-reset-cam"),

  dockRotLeft: document.getElementById("dock-rot-left"),
  dockRotRight: document.getElementById("dock-rot-right"),
  dockZoomOut: document.getElementById("dock-zoom-out"),
  dockZoomIn: document.getElementById("dock-zoom-in"),
  dockReset: document.getElementById("dock-reset"),
  dockFlow: document.getElementById("dock-flow"),
  dockLabels: document.getElementById("dock-labels"),
};

const appState = {
  mode: "mock",
  bleConnected: false,
  rgb: [0, 210, 255],
  lastNonZeroRgb: [15, 139, 141],
  servo: 90,
  distance: 28.0,
  autoLink: false,
  sweepTimer: null,
  sweepDir: 1,
  history: [],
};

// 실시간 시계 (DEC 18, 2026 / HH:MM:SS)
function updateClock() {
  const now = new Date();
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  ui.clockDate.textContent = `${months[now.getMonth()]} ${String(now.getDate()).padStart(2, "0")}, ${now.getFullYear()}`;
  ui.clockTime.textContent = now.toTimeString().slice(0, 8);
}
updateClock();
setInterval(updateClock, 1000);

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function flashCodeLine(el) {
  el.classList.add("active-line");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("active-line"), 420);
}

function addLog(dir, payload) {
  const text = typeof payload === "string" ? payload : JSON.stringify(payload);
  const el = document.createElement("div");
  el.className = `log-line log-${dir}`;
  const now = new Date().toTimeString().slice(0, 8);
  el.textContent = `${now} · ${dir.toUpperCase()} · ${text}`;
  ui.packetLog.appendChild(el);
  while (ui.packetLog.children.length > 40) {
    ui.packetLog.removeChild(ui.packetLog.firstChild);
  }
  ui.packetLog.scrollTop = ui.packetLog.scrollHeight;
}

function drawSonarChart() {
  const ctx = ui.sonarChart.getContext("2d");
  const w = ui.sonarChart.width;
  const h = ui.sonarChart.height;
  ctx.clearRect(0, 0, w, h);

  const hist = appState.history;
  if (hist.length < 2) return;

  ctx.strokeStyle = "#e6e0d3";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w, h * 0.5);
  ctx.stroke();

  const pts = hist.map((cm, i) => {
    const x = (i / (60 - 1)) * w;
    const norm = Math.max(0, Math.min(1, cm / 90));
    const y = h - 5 - norm * (h - 10);
    return [x, y];
  });

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "rgba(15, 139, 141, 0.22)");
  grad.addColorStop(1, "rgba(15, 139, 141, 0.0)");

  ctx.beginPath();
  ctx.moveTo(pts[0][0], h);
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(pts[pts.length - 1][0], h);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = "#0f8b8d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function applyState(state) {
  if (Array.isArray(state.rgb) && state.rgb.length === 3) {
    const changed = state.rgb.some((v, i) => Number(v) !== appState.rgb[i]);
    appState.rgb = state.rgb.map(Number);
    if (appState.rgb.some((v) => v > 0)) {
      appState.lastNonZeroRgb = [...appState.rgb];
    }
    const [r, g, b] = appState.rgb;
    const hex = rgbToHex(r, g, b);
    ui.sldR.value = r;
    ui.sldG.value = g;
    ui.sldB.value = b;
    ui.valR.textContent = r;
    ui.valG.textContent = g;
    ui.valB.textContent = b;
    ui.rgbPicker.value = hex;
    ui.rgbLiveDot.style.background = r + g + b > 0 ? hex : "#cbd5e1";
    ui.btnRgbToggle.textContent = r + g + b > 0 ? "OFF" : "ON";
    ui.codeRgb.textContent = `${r}, ${g}, ${b}`;
    if (changed) flashCodeLine(ui.codeLineRgb);
    rgbLed.setRGB(r, g, b);
  }

  if (typeof state.servo === "number") {
    const changed = Math.round(state.servo) !== Math.round(appState.servo);
    appState.servo = state.servo;
    ui.sldServo.value = state.servo;
    ui.valServo.textContent = `${Math.round(state.servo)}°`;
    const pulseMs = 0.5 + (state.servo / 180) * 1.9;
    ui.valServoMs.textContent = `${pulseMs.toFixed(2)} ms`;
    ui.codeServo.textContent = `${Math.round(state.servo)}`;
    if (changed) flashCodeLine(ui.codeLineServo);
    servo.setTargetAngle(state.servo);
  }

  if (typeof state.d === "number") {
    appState.distance = state.d;
    ui.valDistance.textContent = `${state.d.toFixed(1)} cm`;
    const echoMs = (state.d * 58.2) / 1000;
    ui.valEcho.textContent = `${echoMs.toFixed(2)} ms`;
    ui.codeDist.textContent = state.d.toFixed(1);

    const pct = Math.max(2, Math.min(100, (state.d / 85) * 100));
    ui.distanceBar.style.width = `${pct}%`;
    ui.distanceBar.style.backgroundColor =
      state.d < 20 ? "#c94a38" : state.d < 42 ? "#d99b26" : "#0f8b8d";

    if (!ui.chkSimWave.checked && !draggingObstacle) {
      ui.sldSimDistance.value = state.d;
    }
    sonar.setDistance(state.d);
    appState.history.push(state.d);
    if (appState.history.length > 60) appState.history.shift();
    drawSonarChart();
  }

  if (typeof state.auto === "boolean") {
    appState.autoLink = state.auto;
    ui.codeAuto.textContent = state.auto ? "True" : "False";
    ui.codeLineAuto.classList.toggle("active-line", state.auto);
    ui.autoBadge.textContent = state.auto ? "AUTO-LINK ON" : "MANUAL";
    ui.autoBadge.classList.toggle("active", state.auto);
    ui.btnAutoRun.classList.toggle("running", state.auto);
    ui.iconPlay.classList.toggle("hidden", state.auto);
    ui.iconStop.classList.toggle("hidden", !state.auto);
  }

  if (state.pins) {
    if (Array.isArray(state.pins.rgb)) {
      const [r, g, b] = state.pins.rgb;
      ui.pinRgb.textContent = `R D${r} · G D${g} · B D${b}`;
    }
    if (state.pins.servo !== undefined) {
      ui.pinServo.textContent = `PWM D${state.pins.servo} · 50Hz`;
    }
    if (state.pins.trig !== undefined && state.pins.echo !== undefined) {
      ui.pinSonar.textContent = `TRIG D${state.pins.trig} · ECHO D${state.pins.echo}`;
    }
  }
}

function applyStatus(status) {
  appState.mode = status.mode;
  appState.bleConnected = Boolean(status.ble_connected);

  const isMock = status.mode === "mock";
  ui.btnModeMock.classList.toggle("active", isMock);
  ui.btnModeBle.classList.toggle("active", !isMock);
  ui.drawerModeMock.classList.toggle("active", isMock);
  ui.drawerModeBle.classList.toggle("active", !isMock);

  ui.mockSonarBox.classList.toggle("hidden", !isMock);
  ui.chkSimWave.checked = Boolean(status.sim_wave);
  ui.btnBleConnect.classList.toggle("hidden", appState.bleConnected);
  ui.btnBleDisconnect.classList.toggle("hidden", !appState.bleConnected);

  if (isMock) {
    ui.statusDot.className = "status-dot ok";
    ui.monDot.className = "status-dot ok";
    ui.statusModeLabel.textContent = "MOCK MODE";
    ui.statusRate.textContent = "10 Hz";
    ui.statusSub.textContent = "가상 ESP32 연결됨";
    ui.drawerBleState.textContent = "MOCK";
    ui.monState.textContent = "MOCK RUNNING";
  } else if (appState.bleConnected) {
    ui.statusDot.className = "status-dot ok";
    ui.monDot.className = "status-dot ok";
    ui.statusModeLabel.textContent = "BLE LIVE";
    ui.statusRate.textContent = "NUS";
    const devName = status.ble_device?.name || "ESP32";
    ui.statusSub.textContent = devName;
    ui.drawerBleState.textContent = "CONNECTED";
    ui.monState.textContent = "BLE LIVE";
  } else {
    ui.statusDot.className = "status-dot";
    ui.monDot.className = "status-dot";
    ui.statusModeLabel.textContent = "BLE READY";
    ui.statusRate.textContent = "IDLE";
    ui.statusSub.textContent = "좌측 BLE 아이콘에서 연결";
    ui.drawerBleState.textContent = "WAITING";
    ui.monState.textContent = "WAITING";
  }
}

// =========================================================
// 5. 양방향 통신 (FastAPI WebSocket 또는 정적 Mock + Web Bluetooth)
// =========================================================
let transport = null;
let rxCounter = 0;

function sendWS(payload) {
  if (transport) {
    transport.send(payload);
  }
}

let cmdThrottleTimer = null;
let pendingCmd = null;
function sendCommandThrottled(cmd) {
  pendingCmd = { ...(pendingCmd || { t: "cmd" }), ...cmd };
  if (cmdThrottleTimer) return;
  sendWS(pendingCmd);
  pendingCmd = null;
  cmdThrottleTimer = setTimeout(() => {
    cmdThrottleTimer = null;
    if (pendingCmd) {
      sendWS(pendingCmd);
      pendingCmd = null;
    }
  }, 45);
}

function handleTransportMessage(msg) {
  if (msg.t === "state") {
    applyState(msg);
    rxCounter++;
    if (rxCounter % 10 === 1) {
      addLog("rx", `d=${msg.d}cm · rgb=[${msg.rgb}] · servo=${msg.servo}°`);
    }
  } else if (msg.t === "status") {
    applyStatus(msg);
  } else if (msg.t === "ble_devices") {
    ui.btnBleScan.disabled = false;
    ui.btnBleScan.textContent = "주변 BLE 기기 스캔";
    ui.bleSelect.innerHTML = "";
    if (!msg.devices.length) {
      ui.bleSelect.innerHTML = `<option value="">주변 기기 없음</option>`;
      addLog("sys", "No BLE devices found");
      return;
    }
    msg.devices.forEach((d) => {
      const opt = document.createElement("option");
      opt.value = d.address;
      opt.dataset.name = d.name;
      const star = d.is_target ? "★ " : "";
      opt.textContent = `${star}${d.name} (${d.rssi ?? "?"} dBm)`;
      ui.bleSelect.appendChild(opt);
    });
    addLog("sys", `Found ${msg.devices.length} BLE device(s)`);
  } else if (msg.t === "log") {
    addLog(msg.dir || "sys", msg.payload);
  } else if (msg.t === "error") {
    ui.btnBleScan.disabled = false;
    ui.btnBleScan.textContent = "주변 BLE 기기 스캔";
    addLog("err", msg.message);
  }
}

function configureTransportUI(activeTransport) {
  if (activeTransport.kind === "local") {
    ui.monLabel.textContent = "WEB BLE / LOCAL";
    ui.bleDrawerDesc.textContent =
      "브라우저 Web Bluetooth로 ESP32(NUS)에 직접 연결합니다. 서버 없이 정적 페이지로 동작합니다.";
    ui.btnBleScan.classList.add("hidden");
    ui.bleSelect.classList.add("hidden");
    ui.btnBleConnect.textContent = "BLE 기기 선택 및 연결";
    ui.bleSupportNote.classList.remove("hidden");
    if (activeTransport.bleSupported) {
      ui.bleSupportNote.classList.remove("warn");
      ui.bleSupportNote.textContent =
        "Chrome / Edge에서 버튼을 누르면 브라우저 BLE 기기 선택 창이 열립니다.";
    } else {
      ui.bleSupportNote.classList.add("warn");
      ui.bleSupportNote.textContent =
        "현재 브라우저는 Web Bluetooth를 지원하지 않습니다. Mock 시뮬레이션은 그대로 사용할 수 있으며, 실물 BLE 연결은 Chrome 또는 Edge를 사용해 주세요.";
      ui.btnBleConnect.disabled = true;
    }
  } else {
    ui.monLabel.textContent = "BLE / WS MONITOR";
    ui.bleSupportNote.classList.add("hidden");
  }
}

async function initTransport() {
  transport = await createTransport({
    onMessage: handleTransportMessage,
    onDisconnect: () => {
      ui.statusDot.className = "status-dot err";
      ui.monDot.className = "status-dot err";
      ui.monState.textContent = "RECONNECTING";
    },
  });
  configureTransportUI(transport);
  transport.start();
}

initTransport();

// =========================================================
// 6. 레일 드로어, 탭, 컨트롤, 독 이벤트
// =========================================================
const railButtons = document.querySelectorAll(".rail-btn");
const drawers = {
  parts: document.getElementById("drawer-parts"),
  ble: document.getElementById("drawer-ble"),
  settings: document.getElementById("drawer-settings"),
};

function openDrawer(name) {
  Object.entries(drawers).forEach(([k, el]) => {
    el.classList.toggle("hidden", k !== name);
  });
  railButtons.forEach((b) => {
    const target = b.dataset.drawer;
    b.classList.toggle("active", name ? target === name : target === "none");
  });
}

railButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.drawer;
    if (target === "none") {
      openDrawer(null);
      return;
    }
    const isOpen = !drawers[target].classList.contains("hidden");
    openDrawer(isOpen ? null : target);
  });
});

// 탭 전환 (CONTROL / PINOUT / SPECS)
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${tab}`));
  });
});

// 모드 전환 (Mock / BLE)
function switchMode(mode) {
  sendWS({ t: "set_mode", mode });
  if (mode === "ble" && !appState.bleConnected) {
    openDrawer("ble");
  }
}
ui.btnModeMock.onclick = () => switchMode("mock");
ui.btnModeBle.onclick = () => switchMode("ble");
ui.drawerModeMock.onclick = () => switchMode("mock");
ui.drawerModeBle.onclick = () => switchMode("ble");

ui.btnBleScan.onclick = () => {
  ui.btnBleScan.disabled = true;
  ui.btnBleScan.textContent = "스캔 중 (4초)...";
  sendWS({ t: "ble_scan" });
};

ui.btnBleConnect.onclick = () => {
  if (transport?.kind === "local") {
    sendWS({ t: "ble_connect" });
    return;
  }
  const address = ui.bleSelect.value;
  if (!address) {
    addLog("err", "먼저 BLE 스캔 후 기기를 선택하세요.");
    return;
  }
  const opt = ui.bleSelect.selectedOptions[0];
  sendWS({ t: "ble_connect", address, name: opt?.dataset?.name || address });
};

ui.btnBleDisconnect.onclick = () => sendWS({ t: "ble_disconnect" });

// 설정 토글 동기화
function syncDisplayToggles() {
  grid.visible = displayOpts.grid;
  ui.optCallouts.checked = displayOpts.callouts;
  ui.optTelemetry.checked = displayOpts.telemetry;
  ui.optFlow.checked = displayOpts.flow;
  ui.optGrid.checked = displayOpts.grid;
  ui.dockFlow.classList.toggle("active", displayOpts.flow);
  ui.dockLabels.classList.toggle("active", displayOpts.callouts);
}

ui.optCallouts.onchange = () => { displayOpts.callouts = ui.optCallouts.checked; syncDisplayToggles(); };
ui.optTelemetry.onchange = () => { displayOpts.telemetry = ui.optTelemetry.checked; syncDisplayToggles(); };
ui.optFlow.onchange = () => { displayOpts.flow = ui.optFlow.checked; syncDisplayToggles(); };
ui.optGrid.onchange = () => { displayOpts.grid = ui.optGrid.checked; syncDisplayToggles(); };

ui.dockFlow.onclick = () => { displayOpts.flow = !displayOpts.flow; syncDisplayToggles(); };
ui.dockLabels.onclick = () => { displayOpts.callouts = !displayOpts.callouts; syncDisplayToggles(); };

// 카메라 포커스 / 회전 / 줌
function resetCamera() {
  camera.position.copy(defaultCamPos);
  controls.target.copy(defaultTarget);
  smoothVelocity.set(0, 0, 0);
  controls.update();
}

function focusComponent(id) {
  const map = {
    esp32: new THREE.Vector3(-2.2, 0.8, -0.8),
    rgb: new THREE.Vector3(-2.1, 0.5, -5.6),
    servo: new THREE.Vector3(-4.2, 1.4, 4.1),
    sonar: new THREE.Vector3(2.9, 0.9, 0.6),
  };
  const target = map[id];
  if (!target) return;
  const offset = camera.position.clone().sub(controls.target).normalize().multiplyScalar(14);
  controls.target.copy(target);
  camera.position.copy(target).add(offset);
  controls.update();
}

document.querySelectorAll(".part-item").forEach((btn) => {
  btn.addEventListener("click", () => focusComponent(btn.dataset.focus));
});

function orbitStep(angleRad) {
  const offset = camera.position.clone().sub(controls.target);
  offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angleRad);
  camera.position.copy(controls.target).add(offset);
  controls.update();
}

function zoomStep(factor) {
  const offset = camera.position.clone().sub(controls.target);
  const nextLen = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
  offset.setLength(nextLen);
  camera.position.copy(controls.target).add(offset);
  controls.update();
}

ui.dockRotLeft.onclick = () => orbitStep(Math.PI / 8);
ui.dockRotRight.onclick = () => orbitStep(-Math.PI / 8);
ui.dockZoomIn.onclick = () => zoomStep(0.84);
ui.dockZoomOut.onclick = () => zoomStep(1.18);
ui.dockReset.onclick = resetCamera;
ui.optResetCam.onclick = resetCamera;

// Auto-Link (하단 Run/Stop 버튼)
ui.btnAutoRun.onclick = () => {
  stopSweep();
  sendWS({ t: "cmd", auto: !appState.autoLink });
};

ui.btnCopyCode.onclick = async () => {
  const payload = JSON.stringify({ t: "cmd", rgb: appState.rgb, servo: Math.round(appState.servo), auto: appState.autoLink });
  try {
    await navigator.clipboard.writeText(payload);
    addLog("sys", `Copied JSON: ${payload}`);
  } catch {
    addLog("sys", payload);
  }
};

ui.chkSimWave.onchange = () => sendWS({ t: "sim", wave: ui.chkSimWave.checked });
ui.sldSimDistance.oninput = () => {
  ui.chkSimWave.checked = false;
  sendWS({ t: "sim", distance: Number(ui.sldSimDistance.value) });
};

function sendRGBFromSliders() {
  const rgb = [Number(ui.sldR.value), Number(ui.sldG.value), Number(ui.sldB.value)];
  applyState({ rgb, auto: false });
  sendCommandThrottled({ rgb });
}

ui.sldR.oninput = sendRGBFromSliders;
ui.sldG.oninput = sendRGBFromSliders;
ui.sldB.oninput = sendRGBFromSliders;

ui.rgbPicker.oninput = () => {
  const rgb = hexToRgb(ui.rgbPicker.value);
  applyState({ rgb, auto: false });
  sendCommandThrottled({ rgb });
};

ui.btnRgbToggle.onclick = () => {
  const isOn = appState.rgb.some((v) => v > 0);
  const next = isOn ? [0, 0, 0] : [...appState.lastNonZeroRgb];
  applyState({ rgb: next, auto: false });
  sendWS({ t: "cmd", rgb: next });
};

document.querySelectorAll(".swatch").forEach((btn) => {
  btn.onclick = () => {
    const rgb = btn.dataset.rgb.split(",").map(Number);
    applyState({ rgb, auto: false });
    sendWS({ t: "cmd", rgb });
  };
});

function stopSweep() {
  if (appState.sweepTimer) {
    clearInterval(appState.sweepTimer);
    appState.sweepTimer = null;
    ui.btnServoSweep.classList.remove("active");
  }
}

function cycleServo() {
  stopSweep();
  const next = appState.servo < 45 ? 90 : appState.servo < 135 ? 180 : 0;
  applyState({ servo: next, auto: false });
  sendWS({ t: "cmd", servo: next });
}

ui.sldServo.oninput = () => {
  stopSweep();
  const angle = Number(ui.sldServo.value);
  applyState({ servo: angle, auto: false });
  sendCommandThrottled({ servo: angle });
};

document.querySelectorAll("[data-angle]").forEach((btn) => {
  btn.onclick = () => {
    stopSweep();
    const angle = Number(btn.dataset.angle);
    applyState({ servo: angle, auto: false });
    sendWS({ t: "cmd", servo: angle });
  };
});

ui.btnServoSweep.onclick = () => {
  if (appState.sweepTimer) {
    stopSweep();
    return;
  }
  ui.btnServoSweep.classList.add("active");
  appState.sweepTimer = setInterval(() => {
    let next = appState.servo + appState.sweepDir * 15;
    if (next >= 180) {
      next = 180;
      appState.sweepDir = -1;
    } else if (next <= 0) {
      next = 0;
      appState.sweepDir = 1;
    }
    applyState({ servo: next, auto: false });
    sendWS({ t: "cmd", servo: next });
  }, 150);
};

ui.btnClearLog.onclick = () => {
  ui.packetLog.innerHTML = "";
};

// =========================================================
// 7. 3D Raycasting + 3D 장애물 직접 드래그
// =========================================================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
const dragHitPoint = new THREE.Vector3();
const interactiveRoots = [esp32.group, rgbLed.group, servo.group, sonar.group];

let pointerDownPos = null;
let draggingObstacle = false;
let dragSendTimer = null;

function setPointerFromEvent(ev) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
}

function getHit(ev) {
  setPointerFromEvent(ev);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveRoots, true);
  return hits.find((h) => h.object.userData?.interactive) || null;
}

renderer.domElement.addEventListener("pointerdown", (ev) => {
  pointerDownPos = { x: ev.clientX, y: ev.clientY };
  const hit = getHit(ev);
  if (hit && hit.object.userData.interactive === "obstacle" && appState.mode === "mock") {
    draggingObstacle = true;
    controls.enabled = false;
    renderer.domElement.style.cursor = "ew-resize";
    ui.chkSimWave.checked = false;
  }
});

renderer.domElement.addEventListener("pointermove", (ev) => {
  if (draggingObstacle) {
    setPointerFromEvent(ev);
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(dragPlane, dragHitPoint)) {
      const localPt = sonar.group.worldToLocal(dragHitPoint.clone());
      const cm = sonar.localZToCm(localPt.z);
      sonar.setDistance(cm);
      ui.sldSimDistance.value = cm;
      if (!dragSendTimer) {
        sendWS({ t: "sim", distance: Number(cm.toFixed(1)) });
        dragSendTimer = setTimeout(() => {
          dragSendTimer = null;
        }, 45);
      }
    }
    tooltip.classList.add("hidden");
    return;
  }

  const hit = getHit(ev);
  if (hit) {
    renderer.domElement.style.cursor = hit.object.userData.interactive === "obstacle" ? "ew-resize" : "pointer";
    tooltip.textContent = hit.object.userData.label;
    tooltip.style.left = `${ev.clientX + 14}px`;
    tooltip.style.top = `${ev.clientY + 14}px`;
    tooltip.classList.remove("hidden");
  } else {
    renderer.domElement.style.cursor = "grab";
    tooltip.classList.add("hidden");
  }
});

window.addEventListener("pointerup", (ev) => {
  if (draggingObstacle) {
    draggingObstacle = false;
    controls.enabled = true;
    renderer.domElement.style.cursor = "grab";
    return;
  }
  if (!pointerDownPos) return;
  const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
  pointerDownPos = null;
  if (dist > 6) return;

  const hit = getHit(ev);
  if (!hit) return;
  const target = hit.object.userData.interactive;
  if (target === "rgb") ui.btnRgbToggle.click();
  else if (target === "servo") cycleServo();
});

// =========================================================
// 8. 키보드 카메라 이동 (WASD / 방향키 / Q·E / Shift / R)
// =========================================================
const pressedKeys = new Set();
const moveForward = new THREE.Vector3();
const moveRight = new THREE.Vector3();
const moveDelta = new THREE.Vector3();
const smoothVelocity = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || el.isContentEditable;
}

window.addEventListener("keydown", (ev) => {
  if (isTypingTarget(ev.target)) return;
  const code = ev.code;
  if (
    code === "KeyW" || code === "KeyA" || code === "KeyS" || code === "KeyD" ||
    code === "KeyQ" || code === "KeyE" ||
    code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight" ||
    code === "ShiftLeft" || code === "ShiftRight"
  ) {
    ev.preventDefault();
    pressedKeys.add(code);
  } else if (code === "KeyR") {
    ev.preventDefault();
    resetCamera();
  }
});

window.addEventListener("keyup", (ev) => pressedKeys.delete(ev.code));
window.addEventListener("blur", () => {
  pressedKeys.clear();
  smoothVelocity.set(0, 0, 0);
});

function updateKeyboardMove(dt) {
  const fwdInput =
    (pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp") ? 1 : 0) -
    (pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown") ? 1 : 0);
  const rightInput =
    (pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight") ? 1 : 0) -
    (pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft") ? 1 : 0);
  const upInput =
    (pressedKeys.has("KeyE") ? 1 : 0) -
    (pressedKeys.has("KeyQ") ? 1 : 0);

  const speed = (pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight")) ? 18.0 : 8.5;

  camera.getWorldDirection(moveForward);
  moveForward.y = 0;
  if (moveForward.lengthSq() > 1e-6) moveForward.normalize();
  moveRight.crossVectors(moveForward, worldUp).normalize();

  moveDelta.set(0, 0, 0);
  if (fwdInput !== 0) moveDelta.addScaledVector(moveForward, fwdInput);
  if (rightInput !== 0) moveDelta.addScaledVector(moveRight, rightInput);
  if (upInput !== 0) moveDelta.y += upInput;

  if (moveDelta.lengthSq() > 0) {
    moveDelta.normalize().multiplyScalar(speed);
  }

  smoothVelocity.lerp(moveDelta, Math.min(1, dt * 12));

  if (smoothVelocity.lengthSq() > 1e-5) {
    const stepX = smoothVelocity.x * dt;
    const stepY = smoothVelocity.y * dt;
    const stepZ = smoothVelocity.z * dt;

    camera.position.x += stepX;
    camera.position.z += stepZ;
    controls.target.x += stepX;
    controls.target.z += stepZ;

    const nextCamY = camera.position.y + stepY;
    const nextTargetY = controls.target.y + stepY;
    if (nextCamY >= 1.2 && nextCamY <= 34 && nextTargetY >= 0.0 && nextTargetY <= 18) {
      camera.position.y = nextCamY;
      controls.target.y = nextTargetY;
    }
  }
}

// =========================================================
// 9. 렌더 루프 (60fps + 전류 펄스 + 2D 오버레이 프로젝션)
// =========================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;

  updateKeyboardMove(dt);
  controls.update();
  servo.update(dt);
  sonar.update(dt);

  // 와이어 전류 흐름 펄스 업데이트
  const showFlow = displayOpts.flow;
  const [r, g, b] = appState.rgb;
  flowWires.rgb_gnd.update(dt, showFlow && (r + g + b > 0), 0.35);
  flowWires.rgb_r.update(dt, showFlow && r > 5, 0.35 + (r / 255) * 0.7);
  flowWires.rgb_g.update(dt, showFlow && g > 5, 0.35 + (g / 255) * 0.7);
  flowWires.rgb_b.update(dt, showFlow && b > 5, 0.35 + (b / 255) * 0.7);
  flowWires.servo_vcc.update(dt, showFlow, 0.45);
  flowWires.servo_gnd.update(dt, showFlow, 0.35);
  flowWires.servo_pwm.update(dt, showFlow, 0.65);
  flowWires.sonar_vcc.update(dt, showFlow, 0.45);
  flowWires.sonar_gnd.update(dt, showFlow, 0.35);
  flowWires.sonar_trig.update(dt, showFlow, 0.75);
  flowWires.sonar_echo.update(dt, showFlow, 0.85);

  if (appState.mode === "ble" && appState.bleConnected) {
    esp32.statusLedMat.emissiveIntensity = 2.4;
  } else {
    esp32.statusLedMat.emissiveIntensity = 0.6 + 1.4 * (0.5 + 0.5 * Math.sin(t * 4));
  }

  renderer.render(scene, camera);
  updateOverlays();
}

animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
