"""RainLens backend: a thin Flask bridge between the website and MATLAB.

Python does NOT analyse rainfall. It only receives uploads, calls the MATLAB
function main_analysis (matlab/main_analysis.m) and returns the files MATLAB wrote.

MATLAB connection (first one that works is used):
  1. MATLAB Engine for Python   (set RAINFALL_MODE=engine to force)
  2. MATLAB command line        ("matlab -batch ..."; set RAINFALL_MODE=cli to force)
"""
import os
import shutil
import subprocess
import threading
import time
from pathlib import Path

from flask import Flask, jsonify, request, send_file, send_from_directory

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent
MATLAB_DIR = ROOT / "matlab"
FRONTEND = ROOT / "frontend"
SAMPLE = ROOT / "dataset" / "sample_rainfall.csv"
UPLOADS = BASE / "uploads"
OUTPUT = BASE / "outputs"
ALLOWED = {".csv", ".xlsx", ".xls"}
DOWNLOADS = {"analysis.csv": "rainfall_analysis.csv",
             "forecast.csv": "rainfall_forecast.csv",
             "results.json": "rainfall_results.json"}

app = Flask(__name__, static_folder=str(FRONTEND), static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 20 * 1024 * 1024
lock = threading.Lock()                       # MATLAB runs one job at a time
state = {"engine": None, "mode": None, "note": "", "dataset": SAMPLE}


def init_matlab():
    """Connect to MATLAB once, when the server starts."""
    preferred = os.environ.get("RAINFALL_MODE", "auto").lower()
    if preferred in ("auto", "engine"):
        try:
            import matlab.engine  # installed from MATLAB's extern/engines/python folder
            print("Starting MATLAB Engine (this can take up to a minute)...")
            engine = matlab.engine.start_matlab()
            engine.addpath(str(MATLAB_DIR), nargout=0)
            state.update(engine=engine, mode="MATLAB Engine for Python")
            return
        except Exception as exc:  # engine package missing or MATLAB failed to start
            state["note"] = f"Engine unavailable: {exc}"
    if preferred in ("auto", "cli") and shutil.which("matlab"):
        state["mode"] = "MATLAB command line"
        return
    state["mode"] = None


def parse_params(form):
    """Read and validate the settings sent by the website."""
    try:
        horizon = int(float(form.get("horizon", 12)))
        low = float(form.get("low", 50))
        heavy = float(form.get("heavy", 150))
        excessive = float(form.get("excessive", 300))
        z = float(form.get("z", 1.5))
    except ValueError:
        raise ValueError("Settings must be numbers.")
    if not 1 <= horizon <= 60:
        raise ValueError("Prediction period must be between 1 and 60 months.")
    if not 0 <= low < heavy < excessive:
        raise ValueError("Thresholds must satisfy low < heavy < excessive.")
    if z <= 0:
        raise ValueError("The anomaly z-score limit must be positive.")
    return horizon, low, heavy, excessive, z


def run_matlab(dataset, params):
    """Run main_analysis into a temp folder, then publish the files on success."""
    run_dir = OUTPUT / "_run"
    shutil.rmtree(run_dir, ignore_errors=True)
    run_dir.mkdir(parents=True, exist_ok=True)
    horizon, low, heavy, excessive, z = params

    if state["mode"] == "MATLAB Engine for Python":
        state["engine"].main_analysis(str(dataset), str(run_dir), float(horizon), float(low),
                                      float(heavy), float(excessive), float(z), nargout=0)
    else:
        q = lambda p: str(p).replace("'", "''")   # escape for a MATLAB string
        cmd = (f"addpath('{q(MATLAB_DIR)}'); main_analysis('{q(dataset)}','{q(run_dir)}',"
               f"{horizon},{low},{heavy},{excessive},{z});")
        done = subprocess.run(["matlab", "-batch", cmd], capture_output=True, text=True, timeout=600)
        if done.returncode != 0:
            raise RuntimeError((done.stderr or done.stdout).strip()[-800:] or "MATLAB failed.")

    if not (run_dir / "results.json").exists():
        raise RuntimeError("MATLAB finished but did not create results.json.")
    for name in DOWNLOADS:
        if (run_dir / name).exists():
            shutil.copy(run_dir / name, OUTPUT / name)


@app.route("/")
def home():
    return send_from_directory(FRONTEND, "index.html")


@app.get("/api/health")
def health():
    return jsonify(ready=state["mode"] is not None, mode=state["mode"], note=state["note"])


@app.post("/api/analyze")
def analyze():
    if state["mode"] is None:
        return jsonify(error="MATLAB is not connected. See the README, section Troubleshooting. "
                             + state["note"]), 503
    try:
        params = parse_params(request.form)
    except ValueError as exc:
        return jsonify(error=str(exc)), 400

    dataset = state["dataset"]
    upload = request.files.get("file")
    if upload and upload.filename:
        ext = Path(upload.filename).suffix.lower()
        if ext not in ALLOWED:
            return jsonify(error="Only .csv, .xlsx and .xls files are supported."), 400
        UPLOADS.mkdir(exist_ok=True)
        dataset = UPLOADS / f"dataset_{int(time.time())}{ext}"
        upload.save(dataset)
    elif request.form.get("sample") == "1":
        dataset = SAMPLE

    with lock:
        try:
            run_matlab(dataset, params)
        except Exception as exc:
            return jsonify(error=f"MATLAB analysis failed: {str(exc)[-800:]}"), 500
    state["dataset"] = dataset
    return send_file(OUTPUT / "results.json", mimetype="application/json", max_age=0)


@app.get("/api/results")
def results():
    path = OUTPUT / "results.json"
    if not path.exists():
        return jsonify(error="No results yet."), 404
    return send_file(path, mimetype="application/json", max_age=0)


@app.get("/api/dataset/sample")
def sample():
    return send_file(SAMPLE, as_attachment=True, download_name="sample_rainfall.csv")


@app.get("/api/download/<name>")
def download(name):
    if name not in DOWNLOADS or not (OUTPUT / name).exists():
        return jsonify(error="File not available. Run an analysis first."), 404
    return send_file(OUTPUT / name, as_attachment=True, download_name=DOWNLOADS[name])


if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True)
    init_matlab()
    print(f"MATLAB connection: {state['mode'] or 'NOT CONNECTED - ' + state['note']}")
    print("Open http://127.0.0.1:5000 in your browser")
    app.run(host="127.0.0.1", port=5000, threaded=True)
