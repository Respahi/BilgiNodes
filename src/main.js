import './style.css';
import * as d3 from 'd3';
import { generateData } from './data.js';

// Setup DOM
const app = document.querySelector('#app');

app.innerHTML = `
  <div class="bg-orb"></div>
  <canvas id="viz"></canvas>
  
  <button id="btnNewHuman" class="new-human-btn">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
    Yeni İnsan
  </button>

  <div class="top-right-panel">
    <div class="counter-box">
      <div class="counter-label">İlimler Arası Bağlantı</div>
      <div class="counter-value" id="counter">0</div>
    </div>

    <!-- Hafızlık Toggle -->
    <label class="hafizlik-toggle" for="chkHafizlik">
      <input type="checkbox" id="chkHafizlik">
      <span class="hafizlik-icon">★</span>
      <span class="hafizlik-label">Hafızlık</span>
    </label>
  </div>

  <!-- Mutluluk Başlığı (animasyonun dışında, sabit konumda) -->
  <div class="mutluluk-title">MUTLULUK ÖLÇEĞİ</div>

  <!-- Akıl Barem Meter -->
  <div class="akil-meter-container">
    <div class="akil-meter-track">
      <div class="akil-meter-fill" id="akilMeterFill"></div>
    </div>
    <div class="akil-meter-labels" id="akilMeterLabels">
      <div class="akil-label" style="bottom: 100%">Mûtmain</div>
      <div class="akil-label" style="bottom: 90%">90</div>
      <div class="akil-label" style="bottom: 80%">80</div>
      <div class="akil-label" style="bottom: 70%">70</div>
      <div class="akil-label" style="bottom: 60%">60</div>
      <div class="akil-label" style="bottom: 50%">50</div>
      <div class="akil-label" style="bottom: 40%">40</div>
      <div class="akil-label" style="bottom: 30%">30</div>
      <div class="akil-label" style="bottom: 20%">20</div>
      <div class="akil-label" style="bottom: 10%">10</div>
      <div class="akil-label" style="bottom: 0%">Bedbahtlık</div>
    </div>
  </div>

  <div class="ui-container">
    <button id="btnAddMain">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>
      İlim Ekle
    </button>
    <button id="btnAddSub">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-8m0 0V4m0 8h8m-8 0H4"></path></svg>
      Seviye Ekle
    </button>
    <button id="btnCompleteLevel10">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 11 12 6 7 11"></polyline><polyline points="17 18 12 13 7 18"></polyline></svg>
      Tam Seviye
    </button>
    <button id="btnCompleteAll">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"></polygon><polygon points="2 19 11 12 2 5 2 19"></polygon></svg>
      Hepsi Tam Seviye
    </button>
  </div>

  <div id="tooltip" class="tooltip"></div>
  <div id="click-tooltip" class="click-tooltip"></div>
`;

// Global State
let currentMaxLevel = 10;
const fullData = generateData(currentMaxLevel);
let availableMains = Object.keys(fullData);

function triggerButtonError(buttonId) {
  const btn = document.getElementById(buttonId);
  if (!btn) return;
  btn.classList.remove('btn-error');
  // Force a reflow to restart the animation if clicked rapidly
  void btn.offsetWidth;
  btn.classList.add('btn-error');
  setTimeout(() => {
    btn.classList.remove('btn-error');
  }, 400);
}

const nodes = [];
const links = [];

let maxLinksCapacity = 0;
let selectedNode = null;
let baseIntelligenceCapacity = 5;
let intelligenceCapacity = 5;
let intelligenceRadius = 250;
let targetIntelligenceRadius = 250;
let isHafiz = false;
let interScienceLinks = []; // Links between level-10 main sciences (rainbow)
let intraSubLinks = []; // Visual-only links between sub-levels within a science (not in force sim)
let currentScale = 1.0;
let targetScale = 1.0;

let userScale = 1.0;
let targetUserScale = 1.0;

let panX = 0;
let panY = 0;
let isPanning = false;
let startPanX = 0;
let startPanY = 0;



function updateCameraScaleBase() {
  let minDim = Math.min(width, height);
  let maxAllowedRadius = (minDim / 2) * 0.85;
  if (targetIntelligenceRadius > maxAllowedRadius) {
    targetScale = maxAllowedRadius / targetIntelligenceRadius;
  } else {
    targetScale = 1.0;
  }
}

function initHuman() {
  // Clear entirely
  nodes.length = 0;
  links.length = 0;
  interScienceLinks.length = 0;
  intraSubLinks.length = 0;
  maxLinksCapacity = 0;
  selectedNode = null;
  currentMaxLevel = 10;
  document.getElementById('counter').innerText = '0';
  document.getElementById('click-tooltip').classList.remove('active');
  document.getElementById('tooltip').classList.remove('active');

  // Refill possible domains with base 10 levels
  const freshData = generateData(currentMaxLevel);
  Object.keys(fullData).forEach(k => delete fullData[k]);
  Object.assign(fullData, freshData);
  availableMains = Object.keys(fullData);

  // Setup new random mindset
  isHafiz = false;
  document.body.classList.remove('hafiz-mode');
  document.querySelector('.akil-meter-container').classList.remove('hafiz-expanded');
  let hafizBox = document.getElementById('chkHafizlik');
  hafizBox.checked = false;
  hafizBox.disabled = false;

  baseIntelligenceCapacity = Math.floor(Math.random() * 8) + 3; // 3 to 10
  intelligenceCapacity = baseIntelligenceCapacity;
  targetIntelligenceRadius = 100 + (intelligenceCapacity * 35); // Base radius
  intelligenceRadius = targetIntelligenceRadius; // start instantly at setup
  updateCameraScaleBase();
  currentScale = targetScale;

  updateSimulation();
  updateCounterDisplay();
}

// Setup Canvas size
const canvas = document.getElementById('viz');
const ctx = canvas.getContext('2d');
let width = window.innerWidth;
let height = window.innerHeight;

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  
  // MacOS Trackpad Pinch or Ctrl + Scroll
  if (e.ctrlKey) {
    targetUserScale += e.deltaY * -0.01;
  } else {
    // Normal touchpad scroll in any direction pans the canvas (Figma/Miro style)
    panX -= e.deltaX * 1.5;
    panY -= e.deltaY * 1.5;
    document.getElementById('tooltip').classList.remove('active');
  }

  // Constrain the zoom factor between 0.1 and 5
  targetUserScale = Math.min(Math.max(0.1, targetUserScale), 5);
}, { passive: false });

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
  if (typeof simulation !== 'undefined') {
    simulation.force('center', d3.forceCenter(width / 2, height / 2));
    simulation.alpha(0.3).restart();
  }
};
window.addEventListener('resize', resize);

// Helpers
const colors = d3.scaleOrdinal(d3.schemeCategory10.concat(d3.schemeSet3));

// Setup
function boundingForce() {
  const cx = width / 2;
  const cy = height / 2;
  for (let i = 0; i < nodes.length; ++i) {
    const node = nodes[i];
    let dx = node.x - cx;
    let dy = node.y - cy;
    let dist = Math.sqrt(dx * dx + dy * dy);
    let maxDist = intelligenceRadius - node.r;
    if (dist > maxDist && dist > 0) {
      // Soft push force towards inside to keep organic bouncy feeling
      const angle = Math.atan2(dy, dx);
      node.vx -= Math.cos(angle) * (dist - maxDist) * 0.2;
      node.vy -= Math.sin(angle) * (dist - maxDist) * 0.2;

      // Force clamp strictly to radius visual bounds
      node.x = cx + Math.cos(angle) * maxDist;
      node.y = cy + Math.sin(angle) * maxDist;
    }
  }
}

// Simulation setup
const simulation = d3.forceSimulation(nodes)
  .force('charge', d3.forceManyBody().strength(-30)) // Repulsive force
  .force('link', d3.forceLink(links).id(d => d.id).distance(45))
  .force('collide', d3.forceCollide().radius(d => d.r + 2).iterations(2))
  // A gentle force pulling towards center
  .force('x', d3.forceX(width / 2).strength(0.015))
  .force('y', d3.forceY(height / 2).strength(0.015))
  .force('boundary', boundingForce) // Custom bounds
  // Make particles drift slightly
  .velocityDecay(0.3) // lower decay makes them more slippery and jittery
  .alphaTarget(0.1) // Keeps simulation hot forever
  .on('tick', draw);

// Simulation variables are handled properly now. Wait! Need to animate intelligenceRadius!
function draw() {
  ctx.clearRect(0, 0, width, height);

  // Smooth animation to target radius and target camera scale
  intelligenceRadius += (targetIntelligenceRadius - intelligenceRadius) * 0.05;
  currentScale += (targetScale - currentScale) * 0.05;
  userScale += (targetUserScale - userScale) * 0.1;

  const combinedScale = currentScale * userScale;

  // Apply visual zoom out if intelligence exceeds screen
  ctx.save();
  ctx.translate(width / 2 + panX, height / 2 + panY);
  ctx.scale(combinedScale, combinedScale);
  ctx.translate(-width / 2, -height / 2);

  const mainNodes = nodes.filter(n => n.isMain);
  const subNodes = nodes.filter(n => !n.isMain);
  let currentMainCount = mainNodes.length;
  let isFull = currentMainCount >= intelligenceCapacity;

  let fillStyle = 'rgba(100, 100, 100, 0.1)';
  let strokeStyle = 'rgba(150, 150, 150, 0.3)';

  if (isHafiz) {
    fillStyle = 'rgba(255, 215, 0, 0.12)'; // Soft gold interior
    strokeStyle = 'rgba(255, 215, 0, 0.8)'; // Bright gold edge
    ctx.shadowBlur = 20;
    ctx.shadowColor = 'rgba(255, 215, 0, 0.5)';
  } else if (isFull) {
    strokeStyle = 'rgba(255, 50, 50, 0.8)'; // Red edge when full
    ctx.shadowBlur = 15;
    ctx.shadowColor = 'rgba(255, 50, 50, 0.4)';
  }

  // Draw Intelligence Circle (Zeka Dairesi)
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, intelligenceRadius, 0, 2 * Math.PI);
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.lineWidth = isHafiz || isFull ? 2 : 1;
  ctx.strokeStyle = strokeStyle;
  ctx.stroke();

  // Zeka Kapasitesi Text
  ctx.font = '600 20px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  if (isHafiz) {
    ctx.fillStyle = 'rgba(218, 165, 32, 1)'; // Goldenrod for better contrast on white
    ctx.shadowColor = 'rgba(218, 165, 32, 0.4)';
    ctx.shadowBlur = 10;
  } else {
    ctx.fillStyle = 'rgba(245, 245, 245, 0.85)'; // Silvery sheen
    ctx.shadowColor = 'rgba(214, 211, 211, 0.5)';
    ctx.shadowBlur = 8;
  }

  // Position slightly above the circle
  ctx.fillText(`Zeka Kapasitesi: ${intelligenceCapacity}`, width / 2, (height / 2) - intelligenceRadius - 15);

  // Reset shadow for elements inside
  ctx.shadowBlur = 0;

  // Render intra-sub links (visual only, between sub-levels within a science)
  if (intraSubLinks.length > 0) {
    ctx.strokeStyle = 'rgba(200, 200, 200, 0.08)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    intraSubLinks.forEach(isl => {
      const sA = nodes.find(n => n.id === isl.source);
      const sB = nodes.find(n => n.id === isl.target);
      if (sA && sB) {
        ctx.moveTo(sA.x, sA.y);
        ctx.lineTo(sB.x, sB.y);
      }
    });
    ctx.stroke();
  }

  // Render Inter-Science Links (Rainbow gradient between level-10 sciences)
  if (interScienceLinks.length > 0) {
    let gradX1 = width / 2 - intelligenceRadius;
    let gradY1 = height / 2 - intelligenceRadius;
    let gradX2 = width / 2 + intelligenceRadius;
    let gradY2 = height / 2 + intelligenceRadius;

    let grad = ctx.createLinearGradient(gradX1, gradY1, gradX2, gradY2);
    grad.addColorStop(0, "rgba(255, 0, 0, 0.8)");
    grad.addColorStop(0.2, "rgba(255, 165, 0, 0.8)");
    grad.addColorStop(0.4, "rgba(255, 255, 0, 0.8)");
    grad.addColorStop(0.6, "rgba(0, 128, 0, 0.8)");
    grad.addColorStop(0.8, "rgba(0, 0, 255, 0.8)");
    grad.addColorStop(1, "rgba(238, 130, 238, 0.8)");

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.5;
    ctx.shadowBlur = 15;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.7)';

    ctx.beginPath();
    interScienceLinks.forEach(isl => {
      const sA = nodes.find(n => n.id === isl.source);
      const sB = nodes.find(n => n.id === isl.target);
      if (sA && sB) {
        ctx.moveTo(sA.x, sA.y);
        ctx.lineTo(sB.x, sB.y);
      }
    });
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Draw Physical Links

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;

  ctx.beginPath();
  links.forEach(link => {
    ctx.moveTo(link.source.x, link.source.y);
    ctx.lineTo(link.target.x, link.target.y);
  });
  ctx.stroke();

  // Draw Nodes
  nodes.forEach(node => {

    // Brownian motion for permanent natural shivering
    node.vx += (Math.random() - 0.5) * 0.5;
    node.vy += (Math.random() - 0.5) * 0.5;

    ctx.beginPath();
    ctx.arc(node.x, node.y, node.r, 0, 2 * Math.PI);

    if (node.isMain) {
      let progress = Math.min(node.subNodesCount / currentMaxLevel, 1);
      let baseHSL = d3.hsl(node.color || '#ffffff');

      // Interpolate from Matte (desaturated, darker) to Bright (saturated, lighter)
      baseHSL.s = 0.2 + (progress * 0.8);
      baseHSL.l = 0.3 + (progress * 0.4);
      let finalColor = baseHSL.formatHex();

      ctx.shadowBlur = 5 + (progress * 25); // Glow increases
      ctx.shadowColor = finalColor;
      ctx.fillStyle = finalColor;
    } else {
      ctx.shadowBlur = 5;
      ctx.shadowColor = node.color || '#ffffff';
      ctx.fillStyle = node.color || '#ffffff';
      ctx.globalAlpha = 0.8;
    }

    ctx.fill();

    // Highlight if selected
    if (node === selectedNode) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#ffffff';
      ctx.stroke();
    }

    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0; // reset
  });

  // Restore scale wrapper
  ctx.restore();
}

function updateSimulation() {
  simulation.nodes(nodes);
  simulation.force('link').links(links);
  simulation.alpha(0.3).restart();

  // Update counter
  updateCounterDisplay();
}

function updateCounterDisplay() {
  // Counter shows total connections
  let totalConnections = interScienceLinks.length + intraSubLinks.length;
  document.getElementById('counter').innerText = totalConnections;

  // Mutluluk Ölçeği: Each level = 1 point, proportional to absolute max
  // Score = total levels across all sciences
  let score = nodes.filter(n => !n.isMain).length;

  let progressPercentage;
  if (!isHafiz) {
    // Half-bar: absolute max = 10 sciences × 10 levels = 100
    // Cap 10 → 100%, Cap 7 → 70%
    progressPercentage = (score / 100) * 100;
  } else {
    // Full-bar: absolute max = 20 sciences × 20 levels = 400
    // Cap 20 → 100%, Cap 14 → 70%
    progressPercentage = (score / 400) * 100;
  }
  progressPercentage = Math.max(0, Math.min(100, progressPercentage));

  document.getElementById('akilMeterFill').style.height = progressPercentage + '%';

  const labels = Array.from(document.querySelectorAll('.akil-label'))
    .sort((a, b) => parseFloat(b.style.bottom) - parseFloat(a.style.bottom));

  let foundActive = false;
  for (let i = 0; i < labels.length; i++) {
    const requiredPerc = parseFloat(labels[i].style.bottom);
    labels[i].classList.remove('active', 'passed');
    if (!foundActive && progressPercentage >= requiredPerc) {
      labels[i].classList.add('active');
      foundActive = true;
    } else if (foundActive) {
      labels[i].classList.add('passed');
    }
  }
}

function addMainNode() {
  if (availableMains.length === 0) return;
  const idx = Math.floor(Math.random() * availableMains.length);
  const areaName = availableMains[idx];
  availableMains.splice(idx, 1);

  const mainNode = {
    id: areaName,
    name: areaName,
    isMain: true,
    r: 20,
    color: colors(areaName),
    subNodesAvailable: [...fullData[areaName]],
    subNodesCount: 0,
    x: width / 2 + (Math.random() - 0.5) * 100,
    y: height / 2 + (Math.random() - 0.5) * 100,
  };
  nodes.push(mainNode);
  updateSimulation();
}

function addSubNodeToMain(mainNode) {
  const subAreaName = mainNode.subNodesAvailable.pop();
  mainNode.subNodesCount++;
  mainNode.r += 1.5;
  maxLinksCapacity++;

  // Position sub-node in a circle around parent
  const angle = ((mainNode.subNodesCount - 1) / currentMaxLevel) * 2 * Math.PI - Math.PI / 2;
  const orbitRadius = mainNode.r + 15;

  const subNode = {
    id: mainNode.id + '_' + subAreaName,
    name: subAreaName,
    parentName: mainNode.name,
    isMain: false,
    r: 5,
    color: mainNode.color,
    x: mainNode.x + Math.cos(angle) * orbitRadius,
    y: mainNode.y + Math.sin(angle) * orbitRadius
  };
  nodes.push(subNode);
  links.push({ source: subNode.id, target: mainNode.id });

  // Auto-connect sub-levels within this science at level 5 (visual only)
  if (mainNode.subNodesCount >= 5) {
    const mySubs = nodes.filter(n => !n.isMain && n.parentName === mainNode.name);
    for (let i = 0; i < mySubs.length; i++) {
      for (let j = i + 1; j < mySubs.length; j++) {
        const exists = intraSubLinks.some(l =>
          (l.source === mySubs[i].id && l.target === mySubs[j].id) ||
          (l.source === mySubs[j].id && l.target === mySubs[i].id)
        );
        if (!exists) {
          intraSubLinks.push({ source: mySubs[i].id, target: mySubs[j].id });
        }
      }
    }
  }

  // Auto-connect with other level-10+ main sciences (threshold always 10)
  if (mainNode.subNodesCount >= 10) {
    const otherFullMains = nodes.filter(n => n.isMain && n.id !== mainNode.id && n.subNodesCount >= 10);
    otherFullMains.forEach(other => {
      const exists = interScienceLinks.some(isl =>
        (isl.source === mainNode.id && isl.target === other.id) ||
        (isl.source === other.id && isl.target === mainNode.id)
      );
      if (!exists) {
        interScienceLinks.push({ source: mainNode.id, target: other.id });
      }
    });
  }

  // Update tooltip live if selected
  if (selectedNode === mainNode) {
    document.getElementById('click-tooltip').innerHTML = `<strong>(SEÇİLİ ANA İLİM) ${mainNode.name}</strong><br><small>Seviye: ${mainNode.subNodesCount} / ${currentMaxLevel}</small>`;
  }

  updateSimulation();
  updateCounterDisplay();
}

document.getElementById('btnAddMain').addEventListener('click', () => {
  if (nodes.filter(n => n.isMain).length >= intelligenceCapacity) {
    triggerButtonError('btnAddMain');
    return;
  }
  if (availableMains.length === 0) {
    triggerButtonError('btnAddMain');
    return;
  }
  addMainNode();
});

document.getElementById('btnNewHuman').addEventListener('click', () => {
  initHuman();
});

document.getElementById('chkHafizlik').addEventListener('change', (e) => {
  if (e.target.checked) {
    isHafiz = true;
    document.body.classList.add('hafiz-mode');
    e.target.disabled = true;
    intelligenceCapacity = baseIntelligenceCapacity * 2;
    targetIntelligenceRadius = 100 + (intelligenceCapacity * 35);

    // Extend levels from 10 to 20
    currentMaxLevel = 20;
    nodes.filter(n => n.isMain).forEach(mNode => {
      // Add levels 11-20 to available pool for existing sciences
      for (let i = 20; i >= 11; i--) {
        mNode.subNodesAvailable.unshift(`${i}. Seviye`);
      }
    });

    // Update fullData so NEW sciences added after hafiz also get 20 levels
    const extendedData = generateData(20);
    Object.keys(extendedData).forEach(k => {
      fullData[k] = extendedData[k];
    });

    // Expand the meter
    document.querySelector('.akil-meter-container').classList.add('hafiz-expanded');

    updateCameraScaleBase();
    simulation.alpha(1).restart();
    updateCounterDisplay();
  }
});

document.getElementById('btnAddSub').addEventListener('click', () => {
  if (!selectedNode || !selectedNode.isMain) {
    triggerButtonError('btnAddSub');
    return;
  }
  if (selectedNode.subNodesAvailable.length === 0) {
    triggerButtonError('btnAddSub');
    return;
  }
  addSubNodeToMain(selectedNode);
});

document.getElementById('btnCompleteLevel10').addEventListener('click', () => {
  if (!selectedNode || !selectedNode.isMain) {
    triggerButtonError('btnCompleteLevel10');
    return;
  }
  if (selectedNode.subNodesAvailable.length === 0) {
    triggerButtonError('btnCompleteLevel10');
    return;
  }

  let limit = selectedNode.subNodesAvailable.length;
  for (let i = 0; i < limit; i++) {
    addSubNodeToMain(selectedNode);
  }
});

document.getElementById('btnCompleteAll').addEventListener('click', () => {
  let mainNodesList = nodes.filter(n => n.isMain);
  if (mainNodesList.length === 0) {
    triggerButtonError('btnCompleteAll');
    return;
  }

  let addedAny = false;
  mainNodesList.forEach(mNode => {
    let limit = mNode.subNodesAvailable.length;
    for (let i = 0; i < limit; i++) {
      addSubNodeToMain(mNode);
      addedAny = true;
    }
  });

  if (!addedAny) {
    triggerButtonError('btnCompleteAll');
  }
});

// Initialize first human naturally
initHuman();

setTimeout(() => {
  addMainNode();
  setTimeout(() => addMainNode(), 800);
}, 500);


// Tooltip logic
const tooltip = document.getElementById('tooltip');
const clickTooltip = document.getElementById('click-tooltip');

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 1) { // Middle mouse button
    isPanning = true;
    startPanX = e.clientX - panX;
    startPanY = e.clientY - panY;
    document.body.style.cursor = 'grabbing';
    e.preventDefault(); // prevent auto-scroll behavior
  }
});

canvas.addEventListener('mousemove', (e) => {
  if (isPanning) {
    panX = e.clientX - startPanX;
    panY = e.clientY - startPanY;
    tooltip.classList.remove('active');
    return;
  }

  if (selectedNode) return; // if a node is selected, rely on click-tooltip

  const rect = canvas.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;

  const combinedScale = currentScale * userScale;
  const unscaledX = (mouseX - (width / 2 + panX)) / combinedScale + width / 2;
  const unscaledY = (mouseY - (height / 2 + panY)) / combinedScale + height / 2;

  let hoveredNode = null;
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    const dx = unscaledX - node.x;
    const dy = unscaledY - node.y;
    if (dx * dx + dy * dy < (node.r + 3) * (node.r + 3)) {
      hoveredNode = node;
      break;
    }
  }

  if (hoveredNode) {
    tooltip.classList.add('active');
    tooltip.style.left = (e.clientX + 15) + 'px';
    tooltip.style.top = (e.clientY + 15) + 'px';

    if (hoveredNode.isMain) {
      tooltip.innerHTML = `<strong>${hoveredNode.name}</strong><br><small>Mevcut Seviye: ${hoveredNode.subNodesCount}</small>`;
    } else {
      tooltip.innerHTML = `<strong>${hoveredNode.name}</strong><br><small>Bağlı Olduğu İlim: ${hoveredNode.parentName}</small>`;
    }
    document.body.style.cursor = 'pointer';
  } else {
    tooltip.classList.remove('active');
    document.body.style.cursor = 'default';
  }
});

canvas.addEventListener('mouseup', (e) => {
  if (e.button === 1) {
    isPanning = false;
    document.body.style.cursor = 'default';
  }
});

canvas.addEventListener('click', (e) => {
  if (e.button !== 0) return; // Only allow left clicks

  const rect = canvas.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;

  const combinedScale = currentScale * userScale;
  const unscaledX = (mouseX - (width / 2 + panX)) / combinedScale + width / 2;
  const unscaledY = (mouseY - (height / 2 + panY)) / combinedScale + height / 2;

  let clickedNode = null;
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    const dx = unscaledX - node.x;
    const dy = unscaledY - node.y;
    if (dx * dx + dy * dy < (node.r + 3) * (node.r + 3)) {
      clickedNode = node;
      break;
    }
  }

  if (clickedNode) {
    selectedNode = clickedNode;

    // Hide hover tooltip since click one is taking over
    tooltip.classList.remove('active');

    // Show permanent click tooltip
    clickTooltip.classList.add('active');
    clickTooltip.style.left = (e.clientX + 15) + 'px';
    clickTooltip.style.top = (e.clientY + 15) + 'px';

    if (clickedNode.isMain) {
      clickTooltip.innerHTML = `<strong>(SEÇİLİ ANA İLİM) ${clickedNode.name}</strong><br><small>Mevcut Seviye: ${clickedNode.subNodesCount}</small>`;
    } else {
      clickTooltip.innerHTML = `<strong>(SEVİYE) ${clickedNode.name}</strong><br><small>Bağlı Olduğu İlim: ${clickedNode.parentName}</small>`;
    }
  } else {
    selectedNode = null;
    clickTooltip.classList.remove('active');
  }
});

canvas.addEventListener('mouseleave', () => {
  isPanning = false;
  tooltip.classList.remove('active');
  document.body.style.cursor = 'default';
});

// Initial resize to set up the canvas
resize();

