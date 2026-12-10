function trend = rainfall_trends(stats, monthly)
%RAINFALL_TRENDS Linear trend of annual rainfall plus a 12-month moving average.
%   Uses base MATLAB only (polyfit/polyval). The t-statistic is a simple
%   approximate significance check: |t| >= 2 is reported as a clear trend.

yrs = stats.annual.years;
tot = stats.annual.total;
use = stats.annual.complete;
x = yrs(use);
y = tot(use);
n = numel(x);

if n >= 3
    p = polyfit(x - x(1), y, 1);          % centred years for numerical stability
    slope = p(1);
    intercept = p(2);
    fitted = polyval(p, x - x(1));
    ssRes = sum((y - fitted).^2);
    ssTot = sum((y - mean(y)).^2);
    r2 = 1 - ssRes / max(ssTot, eps);
    se = sqrt(ssRes / (n - 2) / sum((x - mean(x)).^2));
    if se > 0
        tStat = slope / se;
    else
        tStat = 0;
    end
else
    slope = 0;  intercept = mean(y);  r2 = 0;  tStat = 0;
end

notable = abs(tStat) >= 2;
if ~notable
    direction = 'No statistically clear trend';
elseif slope > 0
    direction = 'Increasing';
else
    direction = 'Decreasing';
end

avgAnnual = max(mean(y), eps);
trend.slope = slope;
trend.intercept = intercept;
trend.r2 = r2;
trend.tStat = tStat;
trend.pctPerYear = slope / avgAnnual * 100;
trend.notable = notable;
trend.direction = direction;
trend.nYears = n;
trend.line = intercept + slope * (yrs - x(1));            % trend value for every year
trend.movingAvg12 = movmean(monthly.Rainfall, 12);        % smooths seasonality
trend.deviationPct = (tot - mean(y)) / avgAnnual * 100;   % each year vs the average
end
