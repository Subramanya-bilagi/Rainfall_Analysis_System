function main_analysis(inputFile, outputFolder, horizon, lowLimit, heavyLimit, excessiveLimit, zLimit)
%MAIN_ANALYSIS Run the full rainfall workflow and write the files used by the website.
%   main_analysis(inputFile, outputFolder, horizon, lowLimit, heavyLimit, excessiveLimit, zLimit)
%   Writes results.json, analysis.csv and forecast.csv into outputFolder.
%   Needs base MATLAB only (R2019a or newer recommended); no toolboxes.

if nargin < 3, horizon = 12; end
if nargin < 4, lowLimit = 50; end
if nargin < 5, heavyLimit = 150; end
if nargin < 6, excessiveLimit = 300; end
if nargin < 7, zLimit = 1.5; end
if ~isfolder(outputFolder)
    mkdir(outputFolder);
end

data = load_data(inputFile);
monthly = preprocess_data(data);
stats = rainfall_statistics(monthly);
trend = rainfall_trends(stats, monthly);
forecast = rainfall_prediction(monthly, horizon);
risk = rainfall_classification(monthly, lowLimit, heavyLimit, excessiveLimit, zLimit);

% ---- Small preview of the uploaded rows (first 30) ----
m = min(30, height(data));
d = data.Date(1:m);
result.preview.date = arrayfun(@(a, b, c) sprintf('%04d-%02d-%02d', a, b, c), ...
    year(d), month(d), day(d), 'UniformOutput', false);
result.preview.rainfall = data.Rainfall(1:m);
result.preview.location = cellstr(data.Location(1:m));

% ---- Cleaned monthly series with fitted value, class and z-score ----
result.monthly.labels = monthly.Labels;
result.monthly.year = monthly.Year;
result.monthly.month = monthly.Month;
result.monthly.rainfall = monthly.Rainfall;
result.monthly.filled = monthly.WasFilled;
result.monthly.fitted = forecast.fitted;
result.monthly.category = risk.category;
result.monthly.z = risk.zScore;

result.meta.generated = datestr(now, 'yyyy-mm-dd HH:MM');
result.meta.source = inputFile;
result.meta.rawRows = monthly.RawRows;
result.meta.locationCount = monthly.LocationCount;
result.meta.disclaimer = ['Forecasts are statistical estimates, not guarantees. Risk categories ' ...
    'are illustrative unless calibrated with official local standards.'];
result.summary = stats;
result.trend = trend;
result.forecast = forecast;
result.risk = risk;

% ---- JSON for the website ----
fid = fopen(fullfile(outputFolder, 'results.json'), 'w');
if fid < 0
    error('rainfall:writeFailed', 'Cannot write results.json in %s', outputFolder);
end
fprintf(fid, '%s', jsonencode(result));
fclose(fid);

% ---- CSV downloads ----
analysis = table(monthly.Labels, monthly.Year, monthly.Month, round(monthly.Rainfall, 2), ...
    double(monthly.WasFilled), round(forecast.fitted, 2), risk.category, round(risk.zScore, 2), ...
    'VariableNames', {'Period', 'Year', 'Month', 'Rainfall_mm', 'Estimated_Value', ...
    'Model_Fit_mm', 'Category', 'Z_Score'});
writetable(analysis, fullfile(outputFolder, 'analysis.csv'));

future = table(forecast.labels, round(forecast.values, 2), round(forecast.lower, 2), ...
    round(forecast.upper, 2), 'VariableNames', {'Period', 'Predicted_mm', 'Lower_mm', 'Upper_mm'});
writetable(future, fullfile(outputFolder, 'forecast.csv'));
end
