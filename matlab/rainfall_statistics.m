function stats = rainfall_statistics(monthly)
%RAINFALL_STATISTICS Descriptive statistics and monthly/annual/seasonal aggregation.
%   Annual figures use complete calendar years only (12 months), so partial
%   first/last years do not distort averages.

r = monthly.Rainfall;
monthNames = {'Jan';'Feb';'Mar';'Apr';'May';'Jun';'Jul';'Aug';'Sep';'Oct';'Nov';'Dec'};

% ---- Annual aggregation ----
years = (min(monthly.Year):max(monthly.Year))';
yIdx = monthly.Year - years(1) + 1;
annualTotal = accumarray(yIdx, r, [numel(years) 1]);
monthsInYear = accumarray(yIdx, 1, [numel(years) 1]);
complete = (monthsInYear == 12);
if ~any(complete)
    complete = true(size(complete));
end
annualMaxMonth = accumarray(yIdx, r, [numel(years) 1], @max);

tmp = annualTotal;  tmp(~complete) = -Inf;  [maxA, iMaxA] = max(tmp);
tmp = annualTotal;  tmp(~complete) = Inf;   [minA, iMinA] = min(tmp);

% ---- Monthly extremes ----
[maxM, iMaxM] = max(r);
[minM, iMinM] = min(r);

stats.totalRainfall = sum(r);
stats.analysisPeriod = sprintf('%s to %s', monthly.Labels{1}, monthly.Labels{end});
stats.location = monthly.Location;
stats.monthsAnalysed = numel(r);
stats.monthsFilled = sum(monthly.WasFilled);

stats.monthly.mean = mean(r);
stats.monthly.median = median(r);
stats.monthly.std = std(r);
stats.monthly.max = maxM;
stats.monthly.maxLabel = monthly.Labels{iMaxM};
stats.monthly.min = minM;
stats.monthly.minLabel = monthly.Labels{iMinM};

stats.annual.years = years;
stats.annual.total = annualTotal;
stats.annual.complete = complete;
stats.annual.monthsCovered = monthsInYear;
stats.annual.peakMonthly = annualMaxMonth;
stats.annual.mean = mean(annualTotal(complete));
stats.annual.std = std(annualTotal(complete));
stats.annual.max = maxA;
stats.annual.maxYear = years(iMaxA);
stats.annual.min = minA;
stats.annual.minYear = years(iMinA);

% ---- Long-term average for each calendar month ----
stats.climatology.names = monthNames;
stats.climatology.mean = accumarray(monthly.Month, r, [12 1], @mean);
stats.climatology.std = accumarray(monthly.Month, r, [12 1], @std);
stats.climatology.max = accumarray(monthly.Month, r, [12 1], @max);
stats.climatology.min = accumarray(monthly.Month, r, [12 1], @min);

% ---- Seasons (meteorological, northern-hemisphere naming) ----
seasonOfMonth = [1; 1; 2; 2; 2; 3; 3; 3; 4; 4; 4; 1];
seasonMean = accumarray(seasonOfMonth, stats.climatology.mean, [4 1]);
stats.seasons.names = {'Winter (Dec-Feb)'; 'Spring (Mar-May)'; 'Summer (Jun-Aug)'; 'Autumn (Sep-Nov)'};
stats.seasons.mean = seasonMean;
stats.seasons.share = seasonMean / sum(seasonMean) * 100;

% ---- Distribution of monthly rainfall (10 equal-width bins) ----
[counts, edges] = histcounts(r, 10);
binLabels = cell(numel(counts), 1);
for k = 1:numel(counts)
    binLabels{k} = sprintf('%.0f-%.0f', edges(k), edges(k + 1));
end
stats.distribution.labels = binLabels;
stats.distribution.counts = counts(:);
end
