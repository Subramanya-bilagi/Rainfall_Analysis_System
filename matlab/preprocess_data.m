function monthly = preprocess_data(data)
%PREPROCESS_DATA Convert raw rows (daily or monthly) into a complete monthly series.
%   - drops rows without a valid date
%   - keeps the most frequent location when the file has several
%   - treats negative rainfall as invalid (NaN)
%   - sums rainfall per calendar month and inserts months that are absent
%   - fills missing months with handle_missing_values
%   Output is a struct with column vectors: Year, Month, Rainfall, WasFilled, Labels.

data = data(~isnat(data.Date), :);
if isempty(data)
    error('rainfall:noRows', 'The dataset has no rows with a valid date.');
end

% Keep one location so totals from different stations are not added together
[locNames, ~, locIdx] = unique(data.Location);
topLoc = find(accumarray(locIdx, 1) == max(accumarray(locIdx, 1)), 1);
data = data(locIdx == topLoc, :);

rain = data.Rainfall;
rain(rain < 0) = NaN;

% Month number counted from year 0, used to build a gap-free monthly index
absMonth = year(data.Date) * 12 + (month(data.Date) - 1);
firstMonth = min(absMonth);
n = max(absMonth) - firstMonth + 1;
if n < 36
    error('rainfall:tooShort', 'At least 36 months (3 years) of data are required; found %d.', n);
end
idx = absMonth - firstMonth + 1;

valid = ~isnan(rain);
rain0 = rain;
rain0(~valid) = 0;
sums = accumarray(idx, rain0, [n 1]);
counts = accumarray(idx, double(valid), [n 1]);
sums(counts == 0) = NaN;          % month with no valid measurement

allMonths = firstMonth + (0:n-1)';
years = floor(allMonths / 12);
months = mod(allMonths, 12) + 1;
[filled, wasFilled] = handle_missing_values(sums, months);

monthly.Year = years;
monthly.Month = months;
monthly.Rainfall = filled;
monthly.WasFilled = wasFilled;
monthly.Labels = month_labels(years, months);
monthly.Location = char(locNames(topLoc));
monthly.LocationCount = numel(locNames);
monthly.RawRows = height(data);
end
