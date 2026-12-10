function data = load_data(filePath)
%LOAD_DATA Read a rainfall CSV or Excel file and return a clean table.
%   Output table columns: Date (datetime), Rainfall (double, mm), Location (string).
%   Accepted layouts: a Date column, or separate numeric Year and Month columns.
%   The rainfall column may be called Rainfall_mm, Rainfall, Precipitation, etc.

if ~isfile(filePath)
    error('rainfall:fileNotFound', 'Dataset file not found: %s', filePath);
end

raw = readtable(filePath);
% Normalise column names (lower case, letters and digits only) for matching
names = regexprep(lower(raw.Properties.VariableNames), '[^a-z0-9]', '');

% ---- Rainfall column ----
rainCol = find(ismember(names, {'rainfallmm','rainfall','precipitation','precipitationmm','rain','rainmm'}), 1);
if isempty(rainCol)
    rainCol = find(contains(names, 'rain') | contains(names, 'precip'), 1);
end
if isempty(rainCol)
    error('rainfall:noRainfallColumn', 'No rainfall column found. Name the column Rainfall_mm.');
end
rain = raw{:, rainCol};
if ~isnumeric(rain)
    rain = str2double(string(rain));   % text values become NaN if not numeric
end
rain = double(rain(:));

% ---- Date column (or Year + Month) ----
dateCol = find(contains(names, 'date'), 1);
if ~isempty(dateCol)
    d = raw{:, dateCol};
    if ~isdatetime(d)
        try
            d = datetime(string(d));
        catch
            error('rainfall:badDate', 'Could not read the Date column. Use the format yyyy-mm-dd.');
        end
    end
else
    yCol = find(strcmp(names, 'year'), 1);
    mCol = find(strcmp(names, 'month'), 1);
    if isempty(yCol) || isempty(mCol) || ~isnumeric(raw{:, yCol}) || ~isnumeric(raw{:, mCol})
        error('rainfall:noDate', 'Provide a Date column, or numeric Year and Month columns.');
    end
    d = datetime(double(raw{:, yCol}), double(raw{:, mCol}), 1);
end

% ---- Location (optional) ----
locCol = find(contains(names, 'location') | contains(names, 'station') | contains(names, 'city'), 1);
if isempty(locCol)
    loc = repmat("Unknown", numel(rain), 1);
else
    loc = string(raw{:, locCol});
    loc(ismissing(loc)) = "Unknown";
end

data = table(d(:), rain, loc(:), 'VariableNames', {'Date', 'Rainfall', 'Location'});
end
