// Before/After Image Comparison Viewer
// Reads config from window.__COMPARE_DATA__ injected by the server

interface CompareData {
  before: string;
  after: string;
  labelBefore: string;
  labelAfter: string;
}

const data: CompareData = (window as any).__COMPARE_DATA__ ?? {
  before: '',
  after: '',
  labelBefore: 'Before',
  labelAfter: 'After',
};

// Elements
const viewport = document.getElementById('viewport')!;
const canvas = document.getElementById('canvas')!;
const imgBefore = document.getElementById('img-before') as HTMLImageElement;
const imgAfter = document.getElementById('img-after') as HTMLImageElement;
const clipBefore = document.getElementById('clip-before')!;
const slider = document.getElementById('slider')!;
const labelBefore = document.getElementById('label-before')!;
const labelAfter = document.getElementById('label-after')!;
const metaBefore = document.getElementById('meta-before')!;
const metaAfter = document.getElementById('meta-after')!;
const zoomLevel = document.getElementById('zoom-level')!;
const btnBefore = document.getElementById('btn-before')!;
const btnSplit = document.getElementById('btn-split')!;
const btnAfter = document.getElementById('btn-after')!;
const btnZoomIn = document.getElementById('btn-zoom-in')!;
const btnZoomOut = document.getElementById('btn-zoom-out')!;
const btnZoomFit = document.getElementById('btn-zoom-fit')!;

// State
let imgW = 0, imgH = 0;
let zoom = 1;
let panX = 0, panY = 0;
let splitRatio = 0.5;
let mode: 'split' | 'before' | 'after' = 'split';
const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];

// Labels
labelBefore.textContent = data.labelBefore;
labelAfter.textContent = data.labelAfter;

// Load images
let loadedCount = 0;
function onImgLoad(which: 'before' | 'after', img: HTMLImageElement) {
  const meta = which === 'before' ? metaBefore : metaAfter;
  meta.textContent = `${data[`label${which === 'before' ? 'Before' : 'After'}` as keyof CompareData]}: ${img.naturalWidth}×${img.naturalHeight}`;
  loadedCount++;
  if (loadedCount >= 2) init();
}

imgBefore.onload = () => onImgLoad('before', imgBefore);
imgAfter.onload = () => onImgLoad('after', imgAfter);
imgBefore.onerror = () => { metaBefore.textContent = 'Failed to load before image'; };
imgAfter.onerror = () => { metaAfter.textContent = 'Failed to load after image'; };

imgBefore.src = data.before;
imgAfter.src = data.after;

function init() {
  imgW = Math.max(imgBefore.naturalWidth, imgAfter.naturalWidth);
  imgH = Math.max(imgBefore.naturalHeight, imgAfter.naturalHeight);
  fitToViewport();
}

function fitToViewport() {
  const vw = viewport.clientWidth;
  const vh = viewport.clientHeight;
  if (!imgW || !imgH || !vw || !vh) return;
  zoom = Math.min(vw / imgW, vh / imgH, 1);
  panX = (vw - imgW * zoom) / 2;
  panY = (vh - imgH * zoom) / 2;
  applyTransform();
}

function applyTransform() {
  canvas.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  canvas.style.width = `${imgW}px`;
  canvas.style.height = `${imgH}px`;
  imgBefore.style.width = imgAfter.style.width = `${imgW}px`;
  imgBefore.style.height = imgAfter.style.height = `${imgH}px`;
  updateSlider();
  zoomLevel.textContent = `${Math.round(zoom * 100)}%`;
  viewport.classList.toggle('can-pan', zoom > Math.min(viewport.clientWidth / imgW, viewport.clientHeight / imgH, 1) + 0.01);
}

function updateSlider() {
  const px = splitRatio * imgW;
  clipBefore.style.width = `${px}px`;
  slider.style.left = `${px}px`;
}

// Mode buttons
function setMode(m: 'split' | 'before' | 'after') {
  mode = m;
  viewport.classList.remove('mode-before', 'mode-after');
  if (m !== 'split') viewport.classList.add(`mode-${m}`);
  btnBefore.classList.toggle('active', m === 'before');
  btnSplit.classList.toggle('active', m === 'split');
  btnAfter.classList.toggle('active', m === 'after');
}

btnBefore.addEventListener('click', () => setMode('before'));
btnSplit.addEventListener('click', () => setMode('split'));
btnAfter.addEventListener('click', () => setMode('after'));

// Zoom
function setZoom(newZoom: number, cx?: number, cy?: number) {
  const cxv = cx ?? viewport.clientWidth / 2;
  const cyv = cy ?? viewport.clientHeight / 2;
  const imgX = (cxv - panX) / zoom;
  const imgY = (cyv - panY) / zoom;
  zoom = Math.max(0.1, Math.min(8, newZoom));
  panX = cxv - imgX * zoom;
  panY = cyv - imgY * zoom;
  applyTransform();
}

function zoomStep(dir: 1 | -1, cx?: number, cy?: number) {
  const cur = zoom;
  let next = cur;
  if (dir === 1) {
    next = ZOOM_STEPS.find(z => z > cur + 0.01) ?? cur * 1.5;
  } else {
    for (let i = ZOOM_STEPS.length - 1; i >= 0; i--) {
      if (ZOOM_STEPS[i] < cur - 0.01) { next = ZOOM_STEPS[i]; break; }
    }
    if (next === cur) next = cur / 1.5;
  }
  setZoom(next, cx, cy);
}

btnZoomIn.addEventListener('click', () => zoomStep(1));
btnZoomOut.addEventListener('click', () => zoomStep(-1));
btnZoomFit.addEventListener('click', fitToViewport);

// Mouse wheel zoom
viewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  const dir = e.deltaY < 0 ? 1 : -1;
  zoomStep(dir as 1 | -1, e.clientX, e.clientY - viewport.getBoundingClientRect().top);
}, { passive: false });

// Pointer interactions
let dragging: 'slider' | 'pan' | null = null;
let pointerStartX = 0, pointerStartY = 0;
let panStartX = 0, panStartY = 0;

function getSliderHitbox(e: PointerEvent): boolean {
  if (mode !== 'split') return false;
  const rect = viewport.getBoundingClientRect();
  const sliderScreenX = panX + splitRatio * imgW * zoom;
  return Math.abs(e.clientX - rect.left - sliderScreenX) < 20;
}

viewport.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  viewport.setPointerCapture(e.pointerId);

  if (getSliderHitbox(e)) {
    dragging = 'slider';
    viewport.classList.add('dragging-slider');
  } else {
    dragging = 'pan';
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    panStartX = panX;
    panStartY = panY;
    viewport.classList.add('panning');
  }
});

viewport.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const rect = viewport.getBoundingClientRect();

  if (dragging === 'slider') {
    const x = e.clientX - rect.left;
    splitRatio = Math.max(0, Math.min(1, (x - panX) / (imgW * zoom)));
    updateSlider();
  } else if (dragging === 'pan') {
    panX = panStartX + (e.clientX - pointerStartX);
    panY = panStartY + (e.clientY - pointerStartY);
    applyTransform();
  }
});

viewport.addEventListener('pointerup', () => {
  dragging = null;
  viewport.classList.remove('dragging-slider', 'panning');
});

// Double-click to toggle zoom
viewport.addEventListener('dblclick', (e) => {
  const rect = viewport.getBoundingClientRect();
  const cy = e.clientY - rect.top;
  const fitZoom = Math.min(viewport.clientWidth / imgW, viewport.clientHeight / imgH, 1);
  if (Math.abs(zoom - fitZoom) < 0.05) {
    setZoom(2, e.clientX - rect.left, cy);
  } else {
    fitToViewport();
  }
});

// Resize observer
new ResizeObserver(() => {
  if (zoom <= Math.min(viewport.clientWidth / imgW, viewport.clientHeight / imgH, 1) + 0.05) {
    fitToViewport();
  }
}).observe(viewport);

// Keyboard
document.addEventListener('keydown', (e) => {
  if (e.key === '1') setMode('before');
  else if (e.key === '2') setMode('split');
  else if (e.key === '3') setMode('after');
  else if (e.key === '+' || e.key === '=') zoomStep(1);
  else if (e.key === '-') zoomStep(-1);
  else if (e.key === '0') fitToViewport();
});
