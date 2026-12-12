import type {
  AdvisorReport,
  ColumnProfile,
  DatasetProfile,
  DatasetRow,
  DetectedColumnType,
  NumericSummary,
  TopCategory,
} from '../types/analytics';

const MISSING_TOKENS = new Set(['', 'na', 'n/a', 'null', 'none', 'nan', 'undefined']);
const BOOLEAN_TOKENS = new Set(['true', 'false', 'yes', 'no', '0', '1', 'y', 'n']);

export function isMissingValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  const trimmed = String(value).trim().toLowerCase();
  return MISSING_TOKENS.has(trimmed);
}

function parseNumericValue(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const str = String(value).trim().replace(/,/g, '');
  if (str === '') return null;
  const parsed = Number(str);
  return Number.isFinite(parsed) ? parsed : null;
}

export function inferColumnType(
  colName: string,
  nonNullValues: unknown[],
  totalRows: number
): DetectedColumnType {
  if (nonNullValues.length === 0) return 'Empty / Unknown';

  const uniqueValues = new Set(nonNullValues.map((v) => String(v).trim()));
  const uniqueCount = uniqueValues.size;
  const lowerName = colName.toLowerCase();

  // Check boolean
  if (
    uniqueCount <= 2 &&
    nonNullValues.every((v) => BOOLEAN_TOKENS.has(String(v).trim().toLowerCase()))
  ) {
    return 'Boolean';
  }

  // Check numeric
  const numVals = nonNullValues
    .map(parseNumericValue)
    .filter((n): n is number => n !== null);

  if (numVals.length / nonNullValues.length > 0.9) {
    if (
      (lowerName.includes('id') || lowerName.includes('code')) &&
      uniqueCount === totalRows &&
      totalRows > 5
    ) {
      return 'Identifier (Numeric ID)';
    }
    return numVals.every((n) => Number.isInteger(n))
      ? 'Numeric (Integer)'
      : 'Numeric (Float)';
  }

  // Check ID before Date/Time so prefixed IDs like "ACC-1001" are not parsed as dates
  if (
    (lowerName.includes('id') || lowerName.includes('uuid') || lowerName.endsWith('_key')) &&
    uniqueCount / nonNullValues.length > 0.85
  ) {
    return 'Identifier (String ID)';
  }

  // Check date/time with explicit date patterns (avoid V8 Date.parse false positives like "ACC-1001")
  const datePattern =
    /^(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})$/;
  const dateMatches = nonNullValues.filter((v) => {
    const s = String(v).trim();
    return datePattern.test(s) && !Number.isNaN(Date.parse(s));
  });
  if (dateMatches.length / nonNullValues.length > 0.85) {
    return 'Date / Time';
  }

  const avgLen =
    nonNullValues.reduce<number>((acc, v) => acc + String(v).trim().length, 0) /
    nonNullValues.length;

  if (uniqueCount <= 30 || uniqueCount / nonNullValues.length < 0.2) {
    return 'Categorical';
  }

  if (avgLen > 45) {
    return 'Free-Form Text';
  }

  return 'High-Cardinality String';
}

function computeNumericSummary(nums: number[]): NumericSummary {
  const sorted = [...nums].sort((a, b) => a - b);
  const count = sorted.length;
  const min = sorted[0];
  const max = sorted[count - 1];
  const sum = sorted.reduce((acc, n) => acc + n, 0);
  const mean = sum / count;
  const mid = Math.floor(count / 2);
  const median = count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const variance =
    sorted.reduce((acc, n) => acc + Math.pow(n - mean, 2), 0) / count;
  const stdDev = Math.sqrt(variance);

  return {
    min: Number(min.toFixed(2)),
    max: Number(max.toFixed(2)),
    mean: Number(mean.toFixed(2)),
    median: Number(median.toFixed(2)),
    stdDev: Number(stdDev.toFixed(2)),
  };
}

function computeTopCategories(nonNull: unknown[]): TopCategory[] {
  const freq = new Map<string, number>();
  for (const val of nonNull) {
    const key = String(val).trim();
    freq.set(key, (freq.get(key) ?? 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([value, count]) => ({
      value,
      count,
      percentage: Number(((count / nonNull.length) * 100).toFixed(1)),
    }));
}

export function profileDataset(datasetName: string, rows: DatasetRow[]): DatasetProfile {
  if (!rows || rows.length === 0) {
    throw new Error('The uploaded dataset appears to be empty.');
  }

  const columnSet = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (key.trim() !== '') {
        columnSet.add(key);
      }
    }
  }
  const columns = Array.from(columnSet);

  if (columns.length === 0) {
    throw new Error('No valid column headers were detected in this dataset.');
  }

  const rowCount = rows.length;
  const colCount = columns.length;

  const seen = new Set<string>();
  let duplicateRows = 0;
  for (const row of rows) {
    const normalized = columns.map((col) => (row[col] === undefined ? '' : String(row[col])));
    const sig = JSON.stringify(normalized);
    if (seen.has(sig)) {
      duplicateRows += 1;
    } else {
      seen.add(sig);
    }
  }

  let totalMissing = 0;
  const typeBreakdown: Record<string, number> = {};

  const columnProfiles: ColumnProfile[] = columns.map((col) => {
    const rawVals = rows.map((r) => r[col]);
    const nonNull = rawVals.filter((v) => !isMissingValue(v));
    const missingCount = rowCount - nonNull.length;
    totalMissing += missingCount;
    const missingPct = Number(((missingCount / rowCount) * 100).toFixed(1));
    const uniqueCount = new Set(nonNull.map((v) => String(v).trim())).size;
    const dtype = inferColumnType(col, nonNull, rowCount);

    typeBreakdown[dtype] = (typeBreakdown[dtype] ?? 0) + 1;

    let stats = '—';
    let numericSummary: NumericSummary | undefined;
    let topCategories: TopCategory[] | undefined;

    if (dtype === 'Numeric (Integer)' || dtype === 'Numeric (Float)') {
      const nums = nonNull
        .map(parseNumericValue)
        .filter((n): n is number => n !== null);
      if (nums.length > 0) {
        numericSummary = computeNumericSummary(nums);
        stats = `Min ${numericSummary.min} · Mean ${numericSummary.mean} · Max ${numericSummary.max}`;
      }
    } else if (dtype === 'Categorical' || dtype === 'Boolean') {
      topCategories = computeTopCategories(nonNull);
      stats = topCategories
        .slice(0, 3)
        .map((c) => `${c.value} (${c.count})`)
        .join(', ');
    } else if (dtype === 'Date / Time') {
      const timestamps = nonNull
        .map((v) => Date.parse(String(v).trim()))
        .filter((t) => !Number.isNaN(t))
        .sort((a, b) => a - b);
      if (timestamps.length > 0) {
        const earliest = new Date(timestamps[0]).toISOString().slice(0, 10);
        const latest = new Date(timestamps[timestamps.length - 1]).toISOString().slice(0, 10);
        stats = `${earliest} to ${latest}`;
      }
    } else if (dtype.startsWith('Identifier')) {
      stats = `${uniqueCount.toLocaleString()} unique keys`;
    }

    const samples = Array.from(new Set(nonNull.map((v) => String(v).trim()))).slice(0, 3);

    return {
      column: col,
      dtype,
      nonNullCount: nonNull.length,
      missingCount,
      missingPct,
      uniqueCount,
      stats,
      numericSummary,
      topCategories,
      samples,
    };
  });

  const totalCells = rowCount * colCount;
  const overallMissingPct = Number(((totalMissing / totalCells) * 100).toFixed(2));
  const completenessPct = Number((100 - overallMissingPct).toFixed(2));

  return {
    datasetName,
    rowCount,
    colCount,
    duplicateRows,
    overallMissingPct,
    completenessPct,
    typeBreakdown,
    columns: columnProfiles,
  };
}

export function filterColumns(
  columns: ColumnProfile[],
  query: string,
  typeFilter: string
): ColumnProfile[] {
  const normalizedQuery = query.trim().toLowerCase();
  return columns.filter((col) => {
    const matchesQuery =
      normalizedQuery === '' ||
      col.column.toLowerCase().includes(normalizedQuery) ||
      col.dtype.toLowerCase().includes(normalizedQuery) ||
      col.samples.some((s) => s.toLowerCase().includes(normalizedQuery));

    const matchesType =
      typeFilter === 'all' ||
      (typeFilter === 'numeric' && col.dtype.startsWith('Numeric')) ||
      (typeFilter === 'categorical' && (col.dtype === 'Categorical' || col.dtype === 'Boolean')) ||
      (typeFilter === 'missing' && col.missingCount > 0) ||
      col.dtype === typeFilter;

    return matchesQuery && matchesType;
  });
}

export function formatAdvisorMarkdown(profile: DatasetProfile, report: AdvisorReport): string {
  const lines: string[] = [
    `# AI-Powered Data Analytics Advisor Report`,
    ``,
    `**Dataset:** ${profile.datasetName}`,
    `**Rows:** ${profile.rowCount.toLocaleString()} | **Columns:** ${profile.colCount} | **Missing Data:** ${profile.overallMissingPct}% | **Duplicate Rows:** ${profile.duplicateRows}`,
    ``,
    `## 1. Dataset Structure & Characteristics Assessment`,
    report.dataset_structure_summary,
    ``,
    `## 2. Data Quality Issues & Preprocessing Roadmap`,
    ...report.data_quality_and_preprocessing.map(
      (issue) =>
        `- **[${issue.severity}] ${issue.issue}** (${issue.affected_columns.join(', ')}): ${issue.recommended_action}`
    ),
    ``,
    `## 3. Analytical Objectives & Ranked ML Algorithms`,
    ...report.analytical_objectives.flatMap((obj, idx) => [
      `### Objective ${idx + 1}: ${obj.objective_title} (${obj.problem_type})`,
      `- **Target Variable:** ${obj.target_variable}`,
      `- **Relevant Inputs:** ${obj.relevant_input_variables.join(', ')}`,
      `- **Excluded Variables:** ${obj.excluded_variables.join(', ') || 'None'}`,
      `- **Best Algorithm Justification:** ${obj.best_algorithm_justification}`,
      ...obj.ranked_algorithms.map(
        (algo) =>
          `  - **#${algo.rank} ${algo.algorithm_name} (${algo.suitability_score})**: ${algo.why_it_fits} *(Caveats: ${algo.key_caveats})*`
      ),
      ``,
    ]),
    `## 4. Statistical & Analytical Techniques`,
    ...report.statistical_and_analytical_techniques.map(
      (tech) => `- **${tech.technique}** (${tech.variables_involved.join(', ')}): ${tech.purpose}`
    ),
    ``,
    `## 5. Business Applications, Expected Outcomes & Limitations`,
    `### Business Applications`,
    ...report.business_applications_outcomes_limitations.business_applications.map((item) => `- ${item}`),
    ``,
    `### Expected Outcomes`,
    ...report.business_applications_outcomes_limitations.expected_outcomes.map((item) => `- ${item}`),
    ``,
    `### Limitations & Analytical Risks`,
    ...report.business_applications_outcomes_limitations.limitations_and_risks.map((item) => `- ${item}`),
  ];

  return lines.join('\n');
}
