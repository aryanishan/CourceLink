package models

import "time"

type User struct {
	ID           string    `json:"id"`
	Email        string    `json:"email"`
	Name         string    `json:"name"`
	PasswordHash string    `json:"-"`
	Provider     string    `json:"provider"`
	Status       string    `json:"status"`
	Role         string    `json:"role"`
	CreatedAt    time.Time `json:"created_at"`
}

type Project struct {
	ID              string    `json:"id"`
	OwnerID         string    `json:"owner_id"`
	Name            string    `json:"name"`
	Description     string    `json:"description"`
	WorkspaceType   string    `json:"workspace_type"` // cloud | local | hybrid
	DefaultLanguage string    `json:"default_language"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

type ProjectFile struct {
	ID               string    `json:"id"`
	ProjectID        string    `json:"project_id"`
	Path             string    `json:"path"`
	DetectedLanguage string    `json:"detected_language"`
	ObjectKey        string    `json:"object_key"`
	ContentHash      string    `json:"content_hash"`
	SizeBytes        int64     `json:"size_bytes"`
	Version          int       `json:"version"`
	Content          string    `json:"content,omitempty"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

type FileVersion struct {
	ID          string    `json:"id"`
	FileID      string    `json:"file_id"`
	ObjectKey   string    `json:"object_key"`
	ContentHash string    `json:"content_hash"`
	Version     int       `json:"version"`
	CreatedAt   time.Time `json:"created_at"`
}

type ExecutionJob struct {
	ID              string     `json:"id"`
	UserID          string     `json:"user_id"`
	ProjectID       string     `json:"project_id"`
	TargetPath      string     `json:"target_path"`
	RuntimeID       string     `json:"runtime_id"`
	ExecutionEngine string     `json:"execution_engine"` // server_worker | browser_wasm
	Status          string     `json:"status"`           // queued | compiling | running | completed | failed | timed_out | cancelled
	ExitCode        *int       `json:"exit_code,omitempty"`
	DurationMs      int64      `json:"duration_ms"`
	ResourceProfile string     `json:"resource_profile"`
	SourceCode      string     `json:"source_code,omitempty"`
	Stdout          string     `json:"stdout"`
	Stderr          string     `json:"stderr"`
	CreatedAt       time.Time  `json:"created_at"`
	StartedAt       *time.Time `json:"started_at,omitempty"`
	FinishedAt      *time.Time `json:"finished_at,omitempty"`
}

type SQLEngineInfo struct {
	EngineID        string   `json:"engine_id"`
	DisplayName     string   `json:"display_name"`
	Version         string   `json:"version"`
	Dialect         string   `json:"dialect"`
	ExecutionMode   string   `json:"execution_mode"` // browser_wasm | server_isolated
	Capabilities    []string `json:"capabilities"`
	LifecycleStatus string   `json:"lifecycle_status"` // active | preview | phase2
	RecommendedRole string   `json:"recommended_role"`
}

type SQLSession struct {
	ID              string    `json:"id"`
	UserID          string    `json:"user_id"`
	EngineID        string    `json:"engine_id"`
	DatasetID       string    `json:"dataset_id"`
	IsolationRef    string    `json:"-"`
	PersistenceMode string    `json:"persistence_mode"`
	ExpiresAt       time.Time `json:"expires_at"`
	Status          string    `json:"status"`
	CreatedAt       time.Time `json:"created_at"`
}

type SQLQueryResult struct {
	QueryID      string          `json:"query_id"`
	SessionID    string          `json:"session_id"`
	Status       string          `json:"status"` // success | error | cancelled
	Columns      []string        `json:"columns"`
	ColumnTypes  []string        `json:"column_types"`
	Rows         [][]interface{} `json:"rows"`
	RowCount     int             `json:"row_count"`
	AffectedRows int64           `json:"affected_rows"`
	DurationMs   int64           `json:"duration_ms"`
	Messages     []string        `json:"messages"`
	ResultSets   []SQLResultSet  `json:"result_sets,omitempty"`
	Error        string          `json:"error,omitempty"`
	Truncated    bool            `json:"truncated"`
}

type SQLResultSet struct {
	Columns     []string        `json:"columns"`
	ColumnTypes []string        `json:"column_types"`
	Rows        [][]interface{} `json:"rows"`
	RowCount    int             `json:"row_count"`
}

type SQLTableColumn struct {
	Name       string `json:"name"`
	Type       string `json:"type"`
	Nullable   bool   `json:"nullable"`
	PrimaryKey bool   `json:"primary_key"`
	DefaultVal string `json:"default_val,omitempty"`
}

type SQLTableSchema struct {
	SchemaName string           `json:"schema_name"`
	TableName  string           `json:"table_name"`
	RowCount   int64            `json:"row_count"`
	Columns    []SQLTableColumn `json:"columns"`
	Indexes    []string         `json:"indexes"`
}

type DatasetInfo struct {
	ID                  string   `json:"id"`
	Name                string   `json:"name"`
	Version             string   `json:"version"`
	Description         string   `json:"description"`
	EngineCompatibility []string `json:"engine_compatibility"`
	Tables              []string `json:"tables"`
	License             string   `json:"license"`
}

type SQLChallenge struct {
	ID             string   `json:"id"`
	Title          string   `json:"title"`
	Difficulty     string   `json:"difficulty"` // Beginner | Intermediate | Advanced
	Topic          string   `json:"topic"`
	EngineID       string   `json:"engine_id"`
	DatasetID      string   `json:"dataset_id"`
	DatasetVersion string   `json:"dataset_version"`
	GraderVersion  string   `json:"grader_version"`
	PromptMarkdown string   `json:"prompt_markdown"`
	ExpectedDesc   string   `json:"expected_description"`
	Hints          []string `json:"hints"`
	StarterSQL     string   `json:"starter_sql"`
	OrderSensitive bool     `json:"order_sensitive"`
	ChallengeType  string   `json:"challenge_type"` // query | dml_ddl
	SolvedByUser   bool     `json:"solved_by_user,omitempty"`
	BestScore      int      `json:"best_score,omitempty"`
}

type ChallengeAttempt struct {
	ID          string          `json:"id"`
	UserID      string          `json:"user_id"`
	ChallengeID string          `json:"challenge_id"`
	Status      string          `json:"status"` // passed | failed | error
	Score       int             `json:"score"`
	DurationMs  int64           `json:"duration_ms"`
	Feedback    string          `json:"feedback"`
	Details     []string        `json:"details"`
	QueryResult *SQLQueryResult `json:"query_result,omitempty"`
	CreatedAt   time.Time       `json:"created_at"`
}

type SyncRecord struct {
	ID           string    `json:"id"`
	ProjectID    string    `json:"project_id"`
	FilePath     string    `json:"file_path"`
	LocalVersion int       `json:"local_version"`
	CloudVersion int       `json:"cloud_version"`
	CloudHash    string    `json:"cloud_hash"`
	State        string    `json:"state"` // synced | conflict | local_ahead | cloud_ahead
	UpdatedAt    time.Time `json:"updated_at"`
}

type UsageEvent struct {
	ID           string    `json:"id"`
	UserID       string    `json:"user_id"`
	ProductArea  string    `json:"product_area"`
	ResourceType string    `json:"resource_type"`
	Units        float64   `json:"units"`
	CreatedAt    time.Time `json:"created_at"`
}

type LanguageUsageStat struct {
	LanguageID string `json:"language_id"`
	Label      string `json:"label"`
	Ext        string `json:"ext"`
	Runs       int    `json:"runs"`
}

type HeatmapDay struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
}

type TopicProgress struct {
	Topic  string `json:"topic"`
	Solved int    `json:"solved"`
	Total  int    `json:"total"`
}

type RecentActivityItem struct {
	ID          string    `json:"id"`
	Kind        string    `json:"kind,omitempty"`
	Ext         string    `json:"ext"`
	Title       string    `json:"title"`
	ProjectName string    `json:"project_name,omitempty"`
	TargetPath  string    `json:"target_path,omitempty"`
	RuntimeID   string    `json:"runtime_id,omitempty"`
	Outcome     string    `json:"outcome"`
	Ok          bool      `json:"ok"`
	DurationMs  int64     `json:"duration_ms,omitempty"`
	ExitCode    *int      `json:"exit_code,omitempty"`
	SourceCode  string    `json:"source_code,omitempty"`
	Stdout      string    `json:"stdout,omitempty"`
	Stderr      string    `json:"stderr,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
}

type ProfileStats struct {
	TotalRuns        int                  `json:"total_runs"`
	CodeRuns         int                  `json:"code_runs"`
	SQLQueries       int                  `json:"sql_queries"`
	ChallengesSolved int                  `json:"challenges_solved"`
	TotalChallenges  int                  `json:"total_challenges"`
	ProjectsCount    int                  `json:"projects_count"`
	DayStreak        int                  `json:"day_streak"`
	ActiveDays       int                  `json:"active_days"`
	Heatmap          []HeatmapDay         `json:"heatmap"`
	Languages        []LanguageUsageStat  `json:"languages"`
	TopicProgress    []TopicProgress      `json:"topic_progress"`
	RecentActivity   []RecentActivityItem `json:"recent_activity"`
}
