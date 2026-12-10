function forecast = rainfall_prediction(monthly, horizon)
%RAINFALL_PREDICTION Forecast monthly rainfall with a seasonal regression model.
%   Model: rainfall(t) = seasonal level of its calendar month + slope * time
%   (12 month indicator columns + 1 time column, fitted by least squares with \).
%   Prediction ranges use each calendar month's residual spread (about 95%).
%   A hold-out test (train on all but the last 12 months, predict those 12)
%   gives MAE and RMSE, compared against a "same month last year" baseline.

r = monthly.Rainfall;
n = numel(r);
t = (0:n-1)' / 12;                        % time in years
X = build_design(t, monthly.Month);

% ---- Hold-out evaluation ----
testIdx = (n - 11):n;
trainIdx = 1:(n - 12);
betaTrain = X(trainIdx, :) \ r(trainIdx);
predTest = max(X(testIdx, :) * betaTrain, 0);
err = r(testIdx) - predTest;
baseline = r(testIdx - 12);
forecast.evaluation.mae = mean(abs(err));
forecast.evaluation.rmse = sqrt(mean(err.^2));
forecast.evaluation.baselineRmse = sqrt(mean((r(testIdx) - baseline).^2));
forecast.evaluation.testMonths = 12;

% ---- Final model on all data ----
beta = X \ r;
fitted = max(X * beta, 0);
res = r - fitted;
sigmaMonth = accumarray(monthly.Month, res, [12 1], @(v) sqrt(sum(v.^2) / max(numel(v) - 1, 1)));

% ---- Future months ----
h = min(max(round(horizon), 1), 60);
lastAbs = monthly.Year(end) * 12 + (monthly.Month(end) - 1);
futAbs = lastAbs + (1:h)';
futYear = floor(futAbs / 12);
futMonth = mod(futAbs, 12) + 1;
tf = (n - 1 + (1:h)') / 12;
values = max(build_design(tf, futMonth) * beta, 0);
band = 1.96 * sigmaMonth(futMonth);

forecast.horizon = h;
forecast.labels = month_labels(futYear, futMonth);
forecast.values = values;
forecast.lower = max(values - band, 0);
forecast.upper = values + band;
forecast.horizonTotal = sum(values);
forecast.fitted = fitted;
forecast.method = ['Seasonal regression: each calendar month has its own average level and ' ...
    'a common linear trend is added. Fitted with least squares. This is a simple statistical ' ...
    'estimate, not a physical weather model.'];
end

function X = build_design(t, month)
% 12 month indicator columns (seasonality) + 1 time column (trend)
X = zeros(numel(t), 13);
for k = 1:12
    X(:, k) = double(month(:) == k);
end
X(:, 13) = t(:);
end
