import { type Column } from "../../data/mockdata";

const METRIC_TYPES = new Set([
  'numeric', 'bigint', 'integer', 'int', 'int2', 'int4', 'int8',
  'smallint', 'float', 'float4', 'float8', 'double', 'double precision',
  'real', 'decimal', 'number', 'money',
]);

function isMetricType(type: string) {
  return METRIC_TYPES.has(type.toLowerCase());
}

export function deriveVizKeys(columns: Column[]): { dataKey: string; hierarchyKeys: string[] } {
  const metricCols = columns.filter((c) => isMetricType(c.type));
  console.log('metric types: ', metricCols)

  const metricCol = metricCols.length > 0
    ? metricCols[metricCols.length - 1]
    : columns[columns.length - 1];

  const dataKey = metricCol.name;

  const hierarchyKeys = columns
    .filter((c) => c.name !== dataKey)
    .map((c) => c.name);

  console.log('data key: ', dataKey)
  console.log('hierarchy keys: ', hierarchyKeys)

  return { dataKey, hierarchyKeys };
}