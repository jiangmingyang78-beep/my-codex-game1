WITH bounds AS (
  SELECT
    min(CASE WHEN name = 'EW.sample.start' THEN ts END) AS start,
    max(CASE WHEN name = 'EW.sample.end' THEN ts END) AS stop
  FROM slice
  WHERE name IN ('EW.sample.start', 'EW.sample.end')
)
SELECT
  slice.name,
  count(*) AS events,
  round(sum(slice.dur) / 1e6, 3) AS total_ms
FROM slice, bounds
WHERE slice.ts >= bounds.start AND slice.ts < bounds.stop
  AND slice.dur >= 0
  AND (
    slice.name GLOB 'EW.*'
    OR slice.name IN (
      'Paint', 'RasterTask', 'Commit',
      'RasterDecoderImpl::DoRasterCHROMIUM', 'RasterDecoderImpl::DoEndRasterCHROMIUM'
    )
  )
GROUP BY slice.name
ORDER BY total_ms DESC;
