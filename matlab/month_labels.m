function labels = month_labels(years, months)
%MONTH_LABELS Build 'yyyy-mm' text labels (cell column) from year and month vectors.
labels = arrayfun(@(y, m) sprintf('%04d-%02d', y, m), years(:), months(:), 'UniformOutput', false);
end
