export type UUID = string

export type JoinType = 'inner' | 'left' | 'right' | 'full'
export type JoinConditionOperator = '=' | '!=' | '>' | '<' | '>=' | '<='

export type AggregationType = 'avg' | 'sum' | 'count' | 'min' | 'max'
export type BinningStrategy = 'auto' | 'bin-width' | 'num-bins'
export type FilterOperator =
  | 'is'
  | 'is_not'
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'ends_with'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'is_null'
  | 'is_not_null'
  | 'between'
  | 'not_between'
  | 'in'

export type SortDirection = 'asc' | 'desc'

export type StageFieldType = 'column' | 'joined-column' | 'expression'

/**
 * Every operation in the pipeline is one of these types.
 * Array order is the execution order — index is the contract.
 */
export type StageType =
  | 'source'
  | 'join'
  | 'expression'
  | 'filter'
  | 'summarize'
  | 'sort'
  | 'row_limit'

// ─── Shared building blocks ────────────────────────────────────────────────────

export interface BinningConfig {
  strategy: BinningStrategy
  binWidth?: number
  numBins?: number
}

export interface JoinCondition {
  leftColumnId: UUID
  operator: JoinConditionOperator
  rightColumnId: UUID
}

export interface StageField {
  type: StageFieldType
  columnId?: UUID
  expressionId?: UUID
  joinAlias?: string
  alias?: string
}

// ─── Query clauses ─────────────────────────────────────────────────────────────

export interface QueryMetric {
  columnId: UUID
  aggregation: AggregationType
}

export interface QueryBreakout {
  columnId: UUID
  binning?: BinningConfig
}

export interface QueryFilter {
  columnId: UUID
  operator: FilterOperator
  value?: string[] | number[]
}

export interface QuerySort {
  columnId: UUID
  direction: SortDirection
}

// ─── Custom-column expressions ─────────────────────────────────────────────────

export interface ColumnOperand {
  type: 'column'
  columnId: UUID
}

export interface LiteralOperand {
  type: 'literal'
  value: string | number
}

export type ExpressionOperand = ColumnOperand | LiteralOperand

export interface ArithmeticExpression {
  type: 'arithmetic'
  operator: '+' | '-' | '*' | '/'
  left: ExpressionOperand
  right: ExpressionOperand
}

export interface FunctionExpression {
  type: 'function'
  name: string
  args: ExpressionOperand[]
}

export interface CaseWhenBranch {
  condition: {
    columnId: UUID
    operator: FilterOperator
    value: string | number
  }
  result: ExpressionOperand
}

export interface CaseWhenExpression {
  type: 'case_when'
  branches: CaseWhenBranch[]
  fallback: ExpressionOperand
}

export type CustomColumnExpression =
  | ArithmeticExpression
  | FunctionExpression
  | CaseWhenExpression

export interface CustomColumn {
  id: UUID
  name: string
  expression: CustomColumnExpression
}

// ─── Stage data payloads ───────────────────────────────────────────────────────

export interface SourceStageData {
  tableId: UUID
  fields?: StageField[]
}

export interface JoinStageData {
  alias: string
  leftTableId: UUID
  rightTableId: UUID
  joinType: JoinType
  conditions: JoinCondition[]
  fields: 'none' | 'all' | StageField[]
}

export interface ExpressionStageData {
  column: CustomColumn
}

export interface FilterStageData {
  filters: QueryFilter[]
  logicalOperator?: 'and' | 'or'
}

export interface SummarizeStageData {
  metrics: QueryMetric[]
  breakouts: QueryBreakout[]
}

export interface SortStageData {
  sorts: QuerySort[]
}

export interface RowLimitStageData {
  limit: number
}

// ─── Pipeline ──────────────────────────────────────────────────────────────────

export type PipelineStage =
  | { type: 'source'; stageData: SourceStageData }
  | { type: 'join'; stageData: JoinStageData }
  | { type: 'expression'; stageData: ExpressionStageData }
  | { type: 'filter'; stageData: FilterStageData }
  | { type: 'summarize'; stageData: SummarizeStageData }
  | { type: 'sort'; stageData: SortStageData }
  | { type: 'row_limit'; stageData: RowLimitStageData }

export interface QueryState {
  dataSourceId: UUID
  /**
   * Flat ordered array of pipeline operations.
   * Array index = execution order.
   *
   * Rules:
   *  - First entry must always be type "source"
   *  - "summarize" creates a CTE boundary on the backend —
   *    everything after it operates on the aggregated output
   *  - The same stage type can appear more than once (e.g. two joins, two filters)
   */
  pipeline: PipelineStage[]
}