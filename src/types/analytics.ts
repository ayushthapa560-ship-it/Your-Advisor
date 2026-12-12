export type DetectedColumnType =
  | 'Empty / Unknown'
  | 'Boolean'
  | 'Numeric (Integer)'
  | 'Numeric (Float)'
  | 'Identifier (Numeric ID)'
  | 'Identifier (String ID)'
  | 'Date / Time'
  | 'Categorical'
  | 'Free-Form Text'
  | 'High-Cardinality String';

export interface TopCategory {
  value: string;
  count: number;
  percentage: number;
}

export interface NumericSummary {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
}

export interface ColumnProfile {
  column: string;
  dtype: DetectedColumnType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  stats: string;
  numericSummary?: NumericSummary;
  topCategories?: TopCategory[];
  samples: string[];
}

export interface DatasetProfile {
  datasetName: string;
  rowCount: number;
  colCount: number;
  duplicateRows: number;
  overallMissingPct: number;
  completenessPct: number;
  typeBreakdown: Record<string, number>;
  columns: ColumnProfile[];
}

export interface DataQualityIssue {
  issue: string;
  affected_columns: string[];
  severity: 'High' | 'Medium' | 'Low';
  recommended_action: string;
}

export interface RankedAlgorithm {
  rank: number;
  algorithm_name: string;
  suitability_score: string;
  why_it_fits: string;
  key_caveats: string;
}

export interface AnalyticalObjective {
  objective_title: string;
  problem_type: string;
  target_variable: string;
  relevant_input_variables: string[];
  excluded_variables: string[];
  ranked_algorithms: RankedAlgorithm[];
  best_algorithm_justification: string;
}

export interface StatisticalTechnique {
  technique: string;
  variables_involved: string[];
  purpose: string;
}

export interface BusinessImpact {
  business_applications: string[];
  expected_outcomes: string[];
  limitations_and_risks: string[];
}

export interface AdvisorReport {
  dataset_structure_summary: string;
  data_quality_and_preprocessing: DataQualityIssue[];
  analytical_objectives: AnalyticalObjective[];
  statistical_and_analytical_techniques: StatisticalTechnique[];
  business_applications_outcomes_limitations: BusinessImpact;
}

export type DatasetRow = Record<string, unknown>;

export interface SampleDatasetSpec {
  id: string;
  title: string;
  domain: string;
  description: string;
  rowCountLabel: string;
  rows: DatasetRow[];
}
