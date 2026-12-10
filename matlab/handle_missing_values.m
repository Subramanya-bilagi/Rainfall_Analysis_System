function [filled, wasFilled] = handle_missing_values(values, monthOfYear)
%HANDLE_MISSING_VALUES Fill NaN monthly totals.
%   1) A missing month gets the average of the same calendar month in other years
%      (rainfall is strongly seasonal, so this is better than a plain average).
%   2) Anything still missing is linearly interpolated.
%   wasFilled marks which months were estimated.

filled = values(:);
wasFilled = isnan(filled);
if ~any(wasFilled)
    return;
end

for m = 1:12
    sameMonth = (monthOfYear(:) == m);
    climMean = mean(filled(sameMonth), 'omitnan');
    gap = sameMonth & wasFilled;
    if ~isnan(climMean)
        filled(gap) = climMean;
    end
end

stillMissing = isnan(filled);
if all(stillMissing)
    error('rainfall:noValidData', 'The dataset contains no valid rainfall values.');
end
if any(stillMissing)
    known = find(~stillMissing);
    filled(stillMissing) = interp1(known, filled(known), find(stillMissing), 'linear', 'extrap');
end
filled = max(filled, 0);   % rainfall cannot be negative
end
