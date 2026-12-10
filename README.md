# Rainfall Analysis and Prediction System Using MATLAB ("RainLens")

A college-level web project. **MATLAB performs all rainfall calculations** (cleaning, statistics, trends, prediction, risk classification). Python (Flask) only passes files and results between the website and MATLAB. The website (HTML, CSS, JavaScript, Chart.js) shows the results.

> **Important:** `dataset/sample_rainfall.csv` is **synthetic**. It was generated for demonstration and is **not** real meteorological observation data.

## 1. Architecture

```
Browser (frontend/)  --HTTP-->  Flask (backend/server.py)  --MATLAB Engine or "matlab -batch"-->  matlab/main_analysis.m
   charts, tables                uploads, validation                                             writes results.json, analysis.csv, forecast.csv
```

1. You upload a CSV/Excel file (or use the sample).
2. Flask saves it and calls `main_analysis` in MATLAB.
3. MATLAB writes `results.json` plus two CSV files into `backend/outputs/`.
4. The website loads the JSON and draws every table and chart.

## 2. Folder structure

```
Rainfall_Analysis_System/
  README.md
  dataset/sample_rainfall.csv        Synthetic sample (2014-2025, two months deliberately blank)
  matlab/
    main_analysis.m                  Entry point: runs everything and writes the result files
    load_data.m                      Reads CSV/Excel, finds Date/Rainfall/Location columns
    preprocess_data.m                Monthly aggregation, gap-free month index, picks one location
    handle_missing_values.m          Fills missing months (same-month average, then interpolation)
    rainfall_statistics.m            Mean, median, std, max, min; annual, monthly and seasonal figures; distribution
    rainfall_trends.m                Linear annual trend (polyfit), R squared, t-statistic, 12-month moving average
    rainfall_prediction.m            Seasonal regression forecast, prediction range, 12-month hold-out test
    rainfall_classification.m        Low/Normal/Heavy/Excessive classes and z-score anomaly detection
    month_labels.m                   Small helper that creates "yyyy-mm" labels
  backend/
    server.py                        Flask bridge (also serves the website)
    requirements.txt                 Flask
  frontend/
    index.html (dashboard), analysis.html, visualization.html,
    prediction.html, risk.html, reports.html (dashboard.html = copy of index.html)
    css/style.css   js/app.js (shell, API, charts)   js/pages.js (one renderer per page)   assets/favicon.svg
```

## 3. What you need

| Item | Notes |
|---|---|
| MATLAB **R2019a or newer** | Base MATLAB only. **No toolboxes required.** (`readtable`, `accumarray`, `histcounts`, `movmean`, `polyfit`, `jsonencode` are all base functions.) |
| Python 3.9+ | Must be a version your MATLAB release supports if you use the Engine (check MathWorks "Versions of Python Compatible with MATLAB"). |
| Flask | `pip install -r backend/requirements.txt` |
| Internet | The browser loads Chart.js and a Google font from CDNs. Charts do not draw offline. |
| Excel files | `.xlsx` reading by `readtable` works best with Excel installed on Windows; CSV works everywhere. |

## 4. Setup and run (step by step)

**Step 1 - Install Flask**
```
cd Rainfall_Analysis_System/backend
pip install -r requirements.txt
```

**Step 2 - Connect Python to MATLAB (choose ONE)**

*Option A: MATLAB Engine for Python (fastest, MATLAB stays open in the background)*
1. In MATLAB, run `matlabroot` and note the folder.
2. In a terminal: `cd "<matlabroot>/extern/engines/python"` then `python -m pip install .`
   (Windows: run the terminal as Administrator if you get a permission error.)

*Option B: Command line (no extra install, slower per analysis, needs R2019a+)*
Make sure typing `matlab -batch "disp(1)"` in a terminal works. If not, add MATLAB's `bin` folder to your PATH.

**Step 3 - Start the server**
```
cd Rainfall_Analysis_System/backend
python server.py
```
Wait for `MATLAB connection: ...`. With the Engine this can take up to a minute. You can force a mode with the environment variable `RAINFALL_MODE=engine` or `RAINFALL_MODE=cli`.

**Step 4 - Open the website**: go to **http://127.0.0.1:5000**. On first visit MATLAB analyses the sample dataset automatically.

## 5. Using the website

- **Upload data:** Data analysis page, choose a file (or drop it), click **Analyze with MATLAB**. Required columns: `Date` (yyyy-mm-dd) **or** numeric `Year` and `Month`, plus `Rainfall_mm`. `Location` is optional. Daily or monthly rows both work. At least 36 months are needed.
- **Analysis:** statistics table, trend card, two-year comparison, annual summary, uploaded rows and the cleaned monthly series.
- **Visualization:** monthly bars (pick a year), annual line/bars, seasonal comparison, distribution, long-term trend.
- **Prediction:** pick 6 to 60 months and click **Run prediction**. The chart separates actual (blue), model fit (green) and predicted (orange dashed, shaded range).
- **Risk analysis:** change the thresholds and click **Apply and re-run MATLAB**.
- **Reports:** written summary, CSV/JSON downloads, PNG export of charts (PNG button on any chart), Print or save as PDF.

## 6. Method notes and limits

- **Missing values:** a month with no valid reading gets the average of that calendar month in other years; leftovers are interpolated. Negative values are treated as invalid. Filled months are marked "Estimated".
- **Daily data with missing days** produces lower monthly totals (days are not scaled up).
- **Several locations in one file:** only the most frequent location is analysed.
- **Prediction:** 12 month-indicator variables + one linear time term, fitted by least squares. The shaded range uses each month's residual spread (about 95%, assumes roughly normal errors). It was checked with a hold-out test (last 12 months) against "same as last year". This is a basic model: it cannot foresee extreme events or climate shifts and **is not guaranteed or scientifically validated** for your region.
- **Trend:** straight-line fit to complete years; "clear" means |t| >= 2 (approximate).
- **Risk classes:** default thresholds (50 / 150 / 300 mm per month) are **illustrative only**; calibrate them with official local standards.
- **Seasons** use northern-hemisphere meteorological names (Dec-Feb winter, etc.).

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| `MATLAB is not connected` on the website | Install the Engine (Option A) or put `matlab` on your PATH (Option B), then restart `python server.py`. Read the note printed in the terminal. |
| `ModuleNotFoundError: matlab` | Engine not installed for this Python. Repeat Option A with the same `python` you use to run the server. |
| Engine install fails | Your Python version is not supported by your MATLAB release. Install a supported version or use Option B. |
| `Undefined function ... ` / path errors | Do not move files out of `matlab/`; the server adds that folder to the MATLAB path itself. |
| `No rainfall column found` | Rename the column to `Rainfall_mm`. |
| `At least 36 months ... required` | Provide 3 or more years of data. |
| Charts are empty / `Chart is not defined` | You are offline or the CDN is blocked. Connect to the internet. |
| Port 5000 busy | Change `port=5000` at the bottom of `server.py`. |
| Upload fails for `.xlsx` | Save the sheet as CSV and upload that. |
| Results look old | Click **Analyze** again; files are stored in `backend/outputs/`. |

## 8. Testing status

The author could not run MATLAB while building this project. The MATLAB files were written with base functions only and checked by reading, but **have not been executed**. If MATLAB reports an error, send the message and the file name for a quick fix. The Flask routes and the JavaScript syntax were checked with a stand-in `matlab` command, which does not test the MATLAB code itself.
