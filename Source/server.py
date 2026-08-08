# Kotnect Local Server - Standard Source Code (Direct Python Execution)

import os
import json
import random
import socket
import subprocess
import qrcode
from flask import Flask, render_template, request, jsonify
from flask_socketio import SocketIO, emit
import pydirectinput
import pyautogui

# Standard Flask initialization
app = Flask(__name__)
app.config['SECRET_KEY'] = 'kotnect_secret_key'

UPLOAD_FOLDER = os.path.join('static', 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# Standard threading mode (requires no eventlet or gevent)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

CONFIG_FILE = 'config.json'
PIN_CODE = str(random.randint(1000, 9999))

DEFAULT_CONFIG = {
    "aspect_ratio": "19.5/9",
    "elements": []
}

def load_config():
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, 'r') as f:
                return json.load(f)
        except (json.JSONDecodeError, ValueError):
            save_config(DEFAULT_CONFIG)
            return DEFAULT_CONFIG
    save_config(DEFAULT_CONFIG)
    return DEFAULT_CONFIG

def save_config(data):
    with open(CONFIG_FILE, 'w') as f:
        json.dump(data, f, indent=4)

def get_local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('10.255.255.255', 1))
        ip = s.getsockname()[0]
    except Exception:
        ip = '127.0.0.1'
    finally:
        s.close()
    return ip

def generate_qr(url):
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=10,
        border=2,
    )
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    qr_path = os.path.join('static', 'qr_connect.png')
    img.save(qr_path)

@app.route('/')
def index():
    return render_template('mobile.html')

@app.route('/admin')
def admin():
    return render_template('admin.html', pin=PIN_CODE)

@app.route('/api/verify-pin', methods=['POST'])
def verify_pin():
    data = request.json
    if data.get('pin') == PIN_CODE:
        return jsonify({"success": True})
    return jsonify({"success": False, "message": "Invalid PIN"}), 401

@app.route('/api/upload-image', methods=['POST'])
def upload_image():
    if 'file' not in request.files:
        return jsonify({"success": False}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({"success": False}), 400
    filename = str(random.randint(10000, 99999)) + "_" + file.filename
    filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
    file.save(filepath)
    return jsonify({"success": True, "url": f"/static/uploads/{filename}"})

@socketio.on('get_layout')
def handle_get_layout():
    config = load_config()
    emit('layout_update', config, broadcast=True)

@socketio.on('update_layout')
def handle_update_layout(data):
    save_config(data)
    emit('layout_update', data, broadcast=True)

@socketio.on('trigger_action')
def handle_trigger_action(data):
    action_type = data.get('actionType')
    target = data.get('target', '')
    mode = data.get('mode', 'click')
    active = data.get('active', False)

    if action_type == 'key':
        if mode == 'toggle':
            if active:
                pydirectinput.keyDown(target.lower())
            else:
                pydirectinput.keyUp(target.lower())
        else:
            pydirectinput.press(target.lower())
    elif action_type == 'app':
        if target and os.path.exists(target):
            subprocess.Popen(target)

@socketio.on('slider_action')
def handle_slider_action(data):
    slider_type = data.get('sliderFunc')
    val = float(data.get('value', 50))

    if slider_type == 'volume':
        if val > 50:
            pyautogui.press('volumeup')
        else:
            pyautogui.press('volumedown')

if __name__ == '__main__':
    local_ip = get_local_ip()
    mobile_url = f"http://{local_ip}:5000"
    generate_qr(mobile_url)

    print("=" * 50)
    print("      KOTNECT STREAM DECK SERVER")
    print("=" * 50)
    print(f" Connection PIN: {PIN_CODE}")
    print(f" PC Admin Dashboard: http://localhost:5000/admin")
    print(f" Mobile Connection URL: {mobile_url}")
    print("=" * 50)
    socketio.run(app, host='0.0.0.0', port=5000)