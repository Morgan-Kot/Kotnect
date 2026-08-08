// Kotnect Mobile Script - Precise percentage calculations and wake lock

const socket = io();
const V_WIDTH = 1950;
const V_HEIGHT = 900;

const activeToggles = {};
let wakeLock = null;

async function requestWakeLock() {
    try {
        if ('wakeLock' in navigator) {
            wakeLock = await navigator.wakeLock.request('screen');
        }
    } catch (err) {
        console.log('Wake Lock Error: ' + err.message);
    }
}

document.addEventListener('visibilitychange', async () => {
    if (wakeLock !== null && document.visibilityState === 'visible') {
        await requestWakeLock();
    }
});

async function connectWithPin() {
    const pin = document.getElementById('pinInput').value;
    const response = await fetch('/api/verify-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin })
    });

    if (response.ok) {
        document.getElementById('pinScreen').style.display = 'none';
        document.getElementById('deckScreen').style.display = 'flex';
        await requestWakeLock();
        socket.emit('get_layout');
    } else {
        alert('Invalid PIN Code');
    }
}

socket.on('layout_update', (config) => {
    const canvas = document.getElementById('mobileCanvas');
    canvas.innerHTML = '';

    const elements = Array.isArray(config.elements) ? config.elements : [];

    elements.forEach((elem) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'canvas-element';
        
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
            s.oninput = (e) => {
                socket.emit('slider_action', { sliderFunc: elem.sliderFunc, value: e.target.value });
            };
            sBox.appendChild(s);
            wrapper.appendChild(sBox);
        } else {
            const btn = document.createElement('div');
            btn.className = 'element-btn';
            btn.innerText = elem.label;
            if (elem.image) {
                btn.style.backgroundImage = `url('${elem.image}')`;
            }

            btn.onclick = () => {
                if (elem.mode === 'toggle') {
                    activeToggles[elem.id] = !activeToggles[elem.id];
                    if (activeToggles[elem.id]) {
                        btn.classList.add('active');
                    } else {
                        btn.classList.remove('active');
                    }
                    socket.emit('trigger_action', {
                        actionType: elem.actionType,
                        target: elem.target,
                        mode: 'toggle',
                        active: activeToggles[elem.id]
                    });
                } else {
                    socket.emit('trigger_action', {
                        actionType: elem.actionType,
                        target: elem.target,
                        mode: 'click'
                    });
                }
            };
            wrapper.appendChild(btn);
        }

        canvas.appendChild(wrapper);
    });
});

// End of Mobile Script