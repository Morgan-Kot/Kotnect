// Kotnect Admin Canvas Script - Absolute scaling for Samsung A25 5G frame matching

const socket = io();
const V_WIDTH = 1950;
const V_HEIGHT = 900;

let currentConfig = { aspect_ratio: "19.5/9", elements: [] };
let selectedElementId = null;

let isDragging = false;
let isResizing = false;
let isRotating = false;
let startX, startY, startW, startH, startLeft, startTop;

socket.on('connect', () => {
    socket.emit('get_layout');
});

socket.on('layout_update', (config) => {
    currentConfig = config || {};
    if (!Array.isArray(currentConfig.elements)) {
        currentConfig.elements = [];
    }
    renderCanvas();
    if (selectedElementId !== null) {
        populateInspector();
    }
});

function addElement(type) {
    if (!Array.isArray(currentConfig.elements)) {
        currentConfig.elements = [];
    }
    const id = 'elem_' + Date.now();
    const newElem = {
        id: id,
        type: type,
        x: 875,
        y: 350,
        w: type === 'slider' ? 500 : (type === 'text' ? 400 : 200),
        h: type === 'text' ? 100 : (type === 'slider' ? 120 : 200),
        rotation: 0,
        label: type === 'text' ? 'BOLD TITLE' : 'New Tile',
        actionType: 'key',
        target: 'a',
        mode: 'click',
        sliderFunc: 'volume',
        image: ''
    };
    currentConfig.elements.push(newElem);
    selectedElementId = id;
    socket.emit('update_layout', currentConfig);
}

function renderCanvas() {
    const canvas = document.getElementById('phoneCanvas');
    canvas.innerHTML = '';

    const elements = Array.isArray(currentConfig.elements) ? currentConfig.elements : [];

    elements.forEach((elem) => {
        const wrapper = document.createElement('div');
        wrapper.className = `canvas-element ${elem.id === selectedElementId ? 'selected' : ''}`;
        
        wrapper.style.left = (elem.x / V_WIDTH * 100) + '%';
        wrapper.style.top = (elem.y / V_HEIGHT * 100) + '%';
        wrapper.style.width = (elem.w / V_WIDTH * 100) + '%';
        wrapper.style.height = (elem.h / V_HEIGHT * 100) + '%';
        wrapper.style.transform = `rotate(${elem.rotation}deg)`;

        if (elem.type === 'text') {
            const txt = document.createElement('div');
            txt.className = 'element-title';
            txt.innerText = elem.label;
            wrapper.appendChild(txt);
        } else if (elem.type === 'slider') {
            const sBox = document.createElement('div');
            sBox.className = 'element-slider-container';
            const s = document.createElement('input');
            s.type = 'range';
            s.className = 'element-slider';
            sBox.appendChild(s);
            wrapper.appendChild(sBox);
        } else {
            const btn = document.createElement('div');
            btn.className = 'element-btn';
            btn.innerText = elem.label;
            if (elem.image) {
                btn.style.backgroundImage = `url('${elem.image}')`;
            }
            wrapper.appendChild(btn);
        }

        if (elem.id === selectedElementId) {
            const rHandle = document.createElement('div');
            rHandle.className = 'handle-resize';
            rHandle.onmousedown = (e) => initResize(e, elem);
            wrapper.appendChild(rHandle);

            const rotHandle = document.createElement('div');
            rotHandle.className = 'handle-rotate';
            rotHandle.onmousedown = (e) => initRotate(e, elem);
            wrapper.appendChild(rotHandle);
        }

        wrapper.onmousedown = (e) => {
            if (e.target.classList.contains('handle-resize') || e.target.classList.contains('handle-rotate')) return;
            selectedElementId = elem.id;
            renderCanvas();
            populateInspector();
            initDrag(e, elem);
        };

        canvas.appendChild(wrapper);
    });
}

function initDrag(e, elem) {
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    startLeft = elem.x;
    startTop = elem.y;

    const canvas = document.getElementById('phoneCanvas');
    const rect = canvas.getBoundingClientRect();

    const onMouseMove = (moveEvent) => {
        if (!isDragging) return;
        const dx = ((moveEvent.clientX - startX) / rect.width) * V_WIDTH;
        const dy = ((moveEvent.clientY - startY) / rect.height) * V_HEIGHT;
        elem.x = Math.max(0, Math.min(V_WIDTH - elem.w, startLeft + dx));
        elem.y = Math.max(0, Math.min(V_HEIGHT - elem.h, startTop + dy));
        renderCanvas();
    };

    const onMouseUp = () => {
        isDragging = false;
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        socket.emit('update_layout', currentConfig);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
}

function initResize(e, elem) {
    e.stopPropagation();
    isResizing = true;
    startX = e.clientX;
    startY = e.clientY;
    startW = elem.w;
    startH = elem.h;

    const canvas = document.getElementById('phoneCanvas');
    const rect = canvas.getBoundingClientRect();

    const onMouseMove = (moveEvent) => {
        if (!isResizing) return;
        const dx = ((moveEvent.clientX - startX) / rect.width) * V_WIDTH;
        const dy = ((moveEvent.clientY - startY) / rect.height) * V_HEIGHT;
        elem.w = Math.max(50, startW + dx);
        elem.h = Math.max(50, startH + dy);
        renderCanvas();
    };

    const onMouseUp = () => {
        isResizing = false;
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        socket.emit('update_layout', currentConfig);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
}

function initRotate(e, elem) {
    e.stopPropagation();
    isRotating = true;

    const canvas = document.getElementById('phoneCanvas');
    const rect = canvas.getBoundingClientRect();
    const elemX = rect.left + (elem.x / V_WIDTH) * rect.width + ((elem.w / V_WIDTH) * rect.width) / 2;
    const elemY = rect.top + (elem.y / V_HEIGHT) * rect.height + ((elem.h / V_HEIGHT) * rect.height) / 2;

    const onMouseMove = (moveEvent) => {
        if (!isRotating) return;
        const rad = Math.atan2(moveEvent.clientY - elemY, moveEvent.clientX - elemX);
        let deg = Math.round(rad * (180 / Math.PI)) + 90;
        elem.rotation = deg;
        renderCanvas();
    };

    const onMouseUp = () => {
        isRotating = false;
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        socket.emit('update_layout', currentConfig);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
}

function populateInspector() {
    const elements = Array.isArray(currentConfig.elements) ? currentConfig.elements : [];
    const elem = elements.find(e => e.id === selectedElementId);
    const panel = document.getElementById('inspectorPanel');
    if (!elem) {
        panel.style.display = 'none';
        return;
    }
    panel.style.display = 'flex';

    document.getElementById('inspLabel').value = elem.label || '';
    document.getElementById('inspTarget').value = elem.target || '';
    document.getElementById('inspActionType').value = elem.actionType || 'key';
    document.getElementById('inspMode').value = elem.mode || 'click';
    document.getElementById('inspSliderFunc').value = elem.sliderFunc || 'volume';

    document.getElementById('tileOptions').style.display = elem.type === 'tile' ? 'inline-flex' : 'none';
    document.getElementById('sliderOptions').style.display = elem.type === 'slider' ? 'inline-flex' : 'none';
}

function updateSelectedElement() {
    const elements = Array.isArray(currentConfig.elements) ? currentConfig.elements : [];
    const elem = elements.find(e => e.id === selectedElementId);
    if (!elem) return;

    elem.label = document.getElementById('inspLabel').value;
    elem.target = document.getElementById('inspTarget').value;
    elem.actionType = document.getElementById('inspActionType').value;
    elem.mode = document.getElementById('inspMode').value;
    elem.sliderFunc = document.getElementById('inspSliderFunc').value;

    socket.emit('update_layout', currentConfig);
}

async function uploadImageForSelected() {
    const fileInput = document.getElementById('inspImage');
    if (fileInput.files.length === 0) return;

    const formData = new FormData();
    formData.append('file', fileInput.files[0]);
    const res = await fetch('/api/upload-image', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.success) {
        const elements = Array.isArray(currentConfig.elements) ? currentConfig.elements : [];
        const elem = elements.find(e => e.id === selectedElementId);
        if (elem) {
            elem.image = data.url;
            socket.emit('update_layout', currentConfig);
        }
    }
}

function deleteSelectedElement() {
    if (Array.isArray(currentConfig.elements)) {
        currentConfig.elements = currentConfig.elements.filter(e => e.id !== selectedElementId);
    }
    selectedElementId = null;
    socket.emit('update_layout', currentConfig);
}

// End of Kotnect Admin Script