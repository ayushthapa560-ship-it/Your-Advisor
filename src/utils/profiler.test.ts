import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterColumns,
  formatAdvisorMarkdown,
  inferColumnType,
  isMissingValue,
  profileDataset,
} from './profiler';
import type { AdvisorReport } from '../types/analytics';

test('isMissingValue recognizes null, empty, and NA tokens', () => {
  assert.equal(isMissingValue(null), true);
  assert.equal(isMissingValue(undefined), true);
  assert.equal(isMissingValue(''), true);
  assert.equal(isMissingValue('  NA  '), true);
  assert.equal(isMissingValue('null'), true);
  assert.equal(isMissingValue(0), false);
  assert.equal(isMissingValue('Active'), false);
});

test('inferColumnType detects numeric, boolean, date, categorical, and ID columns', () => {
  assert.equal(inferColumnType('is_churned', ['Yes', 'No', 'Yes'], 3), 'Boolean');
  assert.equal(inferColumnType('age', ['24', '31', '45'], 3), 'Numeric (Integer)');
  assert.equal(inferColumnType('mrr', ['19.99', '49.50', '100'], 3), 'Numeric (Float)');
  assert.equal(
    inferColumnType('signup_date', ['2025-01-12', '2025-02-04', '2025-03-19'], 3),
    'Date / Time'
  );
  assert.equal(
    inferColumnType('customer_id', ['C001', 'C002', 'C003', 'C004', 'C005', 'C006'], 6),
    'Identifier (String ID)'
  );
  assert.equal(
    inferColumnType('customer_id', ['ACC-1001', 'ACC-1002', 'ACC-1003', 'ACC-1004', 'ACC-1005', 'ACC-1006'], 6),
    'Identifier (String ID)'
  );
  assert.equal(
    inferColumnType('record_code', ['ACC-1001', 'ACC-1002', 'ACC-1003', 'ACC-1004', 'ACC-1005', 'ACC-1006'], 6),
    'Categorical'
  );
  assert.equal(
    inferColumnType('plan_tier', ['Starter', 'Growth', 'Starter', 'Enterprise', 'Growth', 'Starter'], 6),
    'Categorical'
  );
});

test('profileDataset computes counts, duplicates, missingness, and numeric summary', () => {
  const rows = [
    { id: '1', score: '10', tier: 'Gold' },
    { id: '2', score: '20', tier: 'Silver' },
    { id: '3', score: '', tier: 'Gold' },
    { id: '3', score: '', tier: 'Gold' },
  ];

  const profile = profileDataset('sample.csv', rows);
  assert.equal(profile.rowCount, 4);
  assert.equal(profile.colCount, 3);
  assert.equal(profile.duplicateRows, 1);
  assert.equal(profile.overallMissingPct, 16.67);

  const scoreCol = profile.columns.find((c) => c.column === 'score');
  assert.ok(scoreCol);
  assert.equal(scoreCol.missingCount, 2);
  assert.equal(scoreCol.missingPct, 50);
  assert.deepEqual(scoreCol.numericSummary, {
    min: 10,
    max: 20,
    mean: 15,
    median: 15,
    stdDev: 5,
  });
});

test('filterColumns filters by query and type bucket', () => {
  const profile = profileDataset('sample.csv', [
    { customer_id: 'A1', monthly_spend: '120.5', region: 'West' },
    { customer_id: 'A2', monthly_spend: '', region: 'East' },
  ]);

  assert.equal(filterColumns(profile.columns, 'spend', 'all').length, 1);
  assert.equal(filterColumns(profile.columns, '', 'numeric').length, 1);
  assert.equal(filterColumns(profile.columns, '', 'missing').length, 1);
});

test('formatAdvisorMarkdown renders complete readable markdown output', () => {
  const profile = profileDataset('churn.csv', [{ id: '1', churn: 'No' }]);
  const report: AdvisorReport = {
    dataset_structure_summary: 'Compact customer retention snapshot.',
    data_quality_and_preprocessing: [
      {
        issue: 'Drop unique identifier',
        affected_columns: ['id'],
        severity: 'Low',
        recommended_action: 'Exclude id from training features.',
      },
    ],
    analytical_objectives: [
      {
        objective_title: 'Predict Customer Churn',
        problem_type: 'Classification',
        target_variable: 'churn',
        relevant_input_variables: ['tenure'],
        excluded_variables: ['id (identifier)'],
        ranked_algorithms: [
          {
            rank: 1,
            algorithm_name: 'LightGBM Classifier',
            suitability_score: '94/100',
            why_it_fits: 'Handles tabular mixed features cleanly.',
            key_caveats: 'Monitor class imbalance.',
          },
        ],
        best_algorithm_justification: 'Strong baseline on mixed tabular data.',
      },
    ],
    statistical_and_analytical_techniques: [
      {
        technique: 'Chi-Square Test',
        variables_involved: ['churn'],
        purpose: 'Validate categorical association.',
      },
    ],
    business_applications_outcomes_limitations: {
      business_applications: ['Targeted retention offers'],
      expected_outcomes: ['Lower monthly churn'],
      limitations_and_risks: ['Small sample warning'],
    },
  };

  const md = formatAdvisorMarkdown(profile, report);
  assert.ok(md.includes('# AI-Powered Data Analytics Advisor Report'));
  assert.ok(md.includes('LightGBM Classifier'));
  assert.ok(md.includes('Targeted retention offers'));
});
