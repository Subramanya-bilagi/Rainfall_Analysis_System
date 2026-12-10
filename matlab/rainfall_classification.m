function risk = rainfall_classification(monthly, lowLimit, heavyLimit, excessiveLimit, zLimit)
%RAINFALL_CLASSIFICATION Classify months and flag unusual rainfall.
%   Low        : rainfall <  lowLimit
%   Normal     : lowLimit <= rainfall < heavyLimit
%   Heavy      : heavyLimit <= rainfall < excessiveLimit
%   Excessive  : rainfall >= excessiveLimit            (all limits in mm per month)
%   Anomaly    : |z-score| >= zLimit, where z compares a month with the average and
%                spread of the same calendar month in all years.
%   Limits are illustrative until calibrated with official local standards.

if ~(lowLimit < heavyLimit && heavyLimit < excessiveLimit)
    error('rainfall:badThresholds', 'Thresholds must satisfy low < heavy < excessive.');
end
if zLimit <= 0
    error('rainfall:badZ', 'The anomaly z-score limit must be positive.');
end

r = monthly.Rainfall;
level = ones(size(r));
level(r >= lowLimit) = 2;
level(r >= heavyLimit) = 3;
level(r >= excessiveLimit) = 4;
names = {'Low'; 'Normal'; 'Heavy'; 'Excessive'};
counts = accumarray(level, 1, [4 1]);

% ---- Anomaly detection (z-score per calendar month) ----
mu = accumarray(monthly.Month, r, [12 1], @mean);
sd = accumarray(monthly.Month, r, [12 1], @std);
sdMonth = sd(monthly.Month);
z = (r - mu(monthly.Month)) ./ sdMonth;
z(sdMonth == 0) = 0;
idx = find(abs(z) >= zLimit);
kind = cell(numel(idx), 1);
kind(:) = {'High'};
kind(z(idx) < 0) = {'Low'};

risk.limits.low = lowLimit;
risk.limits.heavy = heavyLimit;
risk.limits.excessive = excessiveLimit;
risk.limits.z = zLimit;
risk.categoryNames = names;
risk.counts = counts;
risk.percent = counts / numel(r) * 100;
risk.category = names(level);
risk.zScore = z;
risk.anomalies.labels = monthly.Labels(idx);
risk.anomalies.values = r(idx);
risk.anomalies.z = z(idx);
risk.anomalies.type = kind;
end
