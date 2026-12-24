package challenges

import "courcelink/api/internal/models"

type DatasetDefinition struct {
	Info    models.DatasetInfo `json:"info"`
	SeedSQL string             `json:"seed_sql"`
}

type ChallengeDefinition struct {
	Challenge         models.SQLChallenge `json:"challenge"`
	ReferenceSQL      string              `json:"-"` // Never returned to client!
	VerificationQuery string              `json:"-"` // Used for DML/DDL hidden assertions
}

var Datasets = []DatasetDefinition{
	{
		Info: models.DatasetInfo{
			ID:                  "employees_hr",
			Name:                "Company HR & Departments",
			Version:             "1.0.0",
			Description:         "Employees, departments, salaries, and project assignments for relational JOIN, aggregation, and window function practice.",
			EngineCompatibility: []string{"sqlite", "postgresql"},
			Tables:              []string{"departments", "employees", "projects_hr"},
			License:             "CC-BY-4.0",
		},
		SeedSQL: `
CREATE TABLE departments (
  dept_id INTEGER PRIMARY KEY,
  dept_name TEXT NOT NULL,
  location TEXT NOT NULL,
  budget INTEGER NOT NULL
);

CREATE TABLE employees (
  emp_id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  dept_id INTEGER REFERENCES departments(dept_id),
  role TEXT NOT NULL,
  salary INTEGER NOT NULL,
  manager_id INTEGER,
  hire_date TEXT NOT NULL
);

CREATE TABLE projects_hr (
  project_id INTEGER PRIMARY KEY,
  project_name TEXT NOT NULL,
  dept_id INTEGER REFERENCES departments(dept_id),
  lead_emp_id INTEGER REFERENCES employees(emp_id),
  status TEXT NOT NULL
);

INSERT INTO departments (dept_id, dept_name, location, budget) VALUES
  (10, 'Engineering', 'Bengaluru', 950000),
  (20, 'Data Science', 'Hyderabad', 720000),
  (30, 'Product', 'Pune', 540000),
  (40, 'People Ops', 'Delhi', 310000);

INSERT INTO employees (emp_id, full_name, dept_id, role, salary, manager_id, hire_date) VALUES
  (1, 'Aarav Mehta', 10, 'VP Engineering', 185000, NULL, '2021-03-15'),
  (2, 'Diya Nair', 10, 'Staff Engineer', 152000, 1, '2022-01-10'),
  (3, 'Kabir Sharma', 10, 'Backend Engineer', 118000, 2, '2023-06-01'),
  (4, 'Sana Kapoor', 20, 'Principal Data Scientist', 164000, NULL, '2021-09-20'),
  (5, 'Rohan Verma', 20, 'ML Engineer', 132000, 4, '2023-02-14'),
  (6, 'Ananya Iyer', 20, 'Data Analyst', 94000, 4, '2024-04-05'),
  (7, 'Vikram Rao', 30, 'Product Lead', 142000, NULL, '2022-07-18'),
  (8, 'Meera Joshi', 30, 'Product Designer', 108000, 7, '2023-11-11'),
  (9, 'Ishaan Gupta', 40, 'HR Specialist', 82000, NULL, '2024-01-22'),
  (10, 'Tara Sen', NULL, 'External Consultant', 110000, NULL, '2025-02-01');

INSERT INTO projects_hr (project_id, project_name, dept_id, lead_emp_id, status) VALUES
  (101, 'Unified IDE Kernel', 10, 2, 'active'),
  (102, 'SQL Practice Grader', 20, 4, 'active'),
  (103, 'Onboarding Revamp', 30, 7, 'completed'),
  (104, 'Zero-Setup Cloud Sync', 10, 3, 'active');
`,
	},
	{
		Info: models.DatasetInfo{
			ID:                  "ecommerce_orders",
			Name:                "E-Commerce Orders & Customers",
			Version:             "1.0.0",
			Description:         "Customers, products, orders, and order line items for multi-table analytics, cohorts, and revenue calculations.",
			EngineCompatibility: []string{"sqlite", "postgresql"},
			Tables:              []string{"customers", "products", "orders", "order_items"},
			License:             "CC-BY-4.0",
		},
		SeedSQL: `
CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  tier TEXT NOT NULL
);

CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_price REAL NOT NULL
);

CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(customer_id),
  order_date TEXT NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE order_items (
  item_id INTEGER PRIMARY KEY,
  order_id INTEGER REFERENCES orders(order_id),
  product_id INTEGER REFERENCES products(product_id),
  quantity INTEGER NOT NULL
);

INSERT INTO customers VALUES
  (1, 'Neha Kulkarni', 'Mumbai', 'pro'),
  (2, 'Arjun Das', 'Bengaluru', 'free'),
  (3, 'Priya Menon', 'Chennai', 'pro'),
  (4, 'Dev Patel', 'Ahmedabad', 'enterprise'),
  (5, 'Zoya Khan', 'Kolkata', 'free');

INSERT INTO products VALUES
  (10, 'Mechanical Keyboard', 'Hardware', 120.0),
  (11, 'USB-C Dock', 'Hardware', 85.0),
  (12, 'SQL Mastery Book', 'Books', 40.0),
  (13, 'Noise-Cancelling Headphones', 'Audio', 210.0);

INSERT INTO orders VALUES
  (1001, 1, '2026-01-05', 'delivered'),
  (1002, 2, '2026-01-08', 'delivered'),
  (1003, 1, '2026-01-12', 'cancelled'),
  (1004, 3, '2026-01-15', 'delivered'),
  (1005, 4, '2026-01-20', 'shipped');

INSERT INTO order_items VALUES
  (1, 1001, 10, 1),
  (2, 1001, 12, 2),
  (3, 1002, 11, 1),
  (4, 1003, 13, 1),
  (5, 1004, 13, 1),
  (6, 1004, 12, 1),
  (7, 1005, 10, 2),
  (8, 1005, 11, 1);
`,
	},
}

var Challenges = []ChallengeDefinition{
	{
		Challenge: models.SQLChallenge{
			ID:             "sql-01-high-earners",
			Title:          "High-Earning Engineers",
			Difficulty:     "Beginner",
			Topic:          "SELECT & WHERE",
			EngineID:       "sqlite",
			DatasetID:      "employees_hr",
			DatasetVersion: "1.0.0",
			GraderVersion:  "1.0",
			PromptMarkdown: "Return `full_name`, `role`, and `salary` of all employees in department `10` (Engineering) who earn more than `120000`, ordered by `salary` descending.",
			ExpectedDesc:   "Columns: full_name, role, salary (ordered by salary DESC)",
			Hints: []string{
				"Filter using WHERE dept_id = 10 AND salary > 120000.",
				"Sort results with ORDER BY salary DESC.",
			},
			StarterSQL:     "SELECT full_name, role, salary\nFROM employees\nWHERE dept_id = 10 AND salary > 120000\nORDER BY salary DESC;\n",
			OrderSensitive: true,
			ChallengeType:  "query",
		},
		ReferenceSQL: `SELECT full_name, role, salary FROM employees WHERE dept_id = 10 AND salary > 120000 ORDER BY salary DESC;`,
	},
	{
		Challenge: models.SQLChallenge{
			ID:             "sql-02-dept-headcount-avg",
			Title:          "Department Headcount & Average Salary",
			Difficulty:     "Beginner",
			Topic:          "GROUP BY & HAVING",
			EngineID:       "sqlite",
			DatasetID:      "employees_hr",
			DatasetVersion: "1.0.0",
			GraderVersion:  "1.0",
			PromptMarkdown: "For each department that has **at least 2 employees**, return `dept_name`, `headcount`, and `avg_salary` (rounded to 2 decimal places). Exclude employees without a department.",
			ExpectedDesc:   "Columns: dept_name, headcount, avg_salary",
			Hints: []string{
				"INNER JOIN departments d ON e.dept_id = d.dept_id.",
				"Use GROUP BY d.dept_id, d.dept_name and HAVING COUNT(*) >= 2.",
			},
			StarterSQL:     "SELECT d.dept_name, COUNT(*) AS headcount, ROUND(AVG(e.salary), 2) AS avg_salary\nFROM employees e\nJOIN departments d ON e.dept_id = d.dept_id\nGROUP BY d.dept_id, d.dept_name\nHAVING COUNT(*) >= 2;\n",
			OrderSensitive: false,
			ChallengeType:  "query",
		},
		ReferenceSQL: `SELECT d.dept_name, COUNT(*) AS headcount, ROUND(AVG(e.salary), 2) AS avg_salary FROM employees e JOIN departments d ON e.dept_id = d.dept_id GROUP BY d.dept_id, d.dept_name HAVING COUNT(*) >= 2;`,
	},
	{
		Challenge: models.SQLChallenge{
			ID:             "sql-03-unassigned-and-managers",
			Title:          "Employees & Manager Names (Handling NULLs)",
			Difficulty:     "Intermediate",
			Topic:          "LEFT JOIN & NULLs",
			EngineID:       "sqlite",
			DatasetID:      "employees_hr",
			DatasetVersion: "1.0.0",
			GraderVersion:  "1.0",
			PromptMarkdown: "List every employee's `full_name` and their manager's name as `manager_name` (or `NULL` if they have no manager). Include all 10 employees, ordered by `emp_id` ascending.",
			ExpectedDesc:   "Columns: full_name, manager_name (10 rows, ordered by emp_id ASC)",
			Hints: []string{
				"Use a self LEFT JOIN on employees: LEFT JOIN employees m ON e.manager_id = m.emp_id.",
				"Preserve NULL when manager_id is NULL.",
			},
			StarterSQL:     "SELECT e.full_name, m.full_name AS manager_name\nFROM employees e\nLEFT JOIN employees m ON e.manager_id = m.emp_id\nORDER BY e.emp_id ASC;\n",
			OrderSensitive: true,
			ChallengeType:  "query",
		},
		ReferenceSQL: `SELECT e.full_name, m.full_name AS manager_name FROM employees e LEFT JOIN employees m ON e.manager_id = m.emp_id ORDER BY e.emp_id ASC;`,
	},
	{
		Challenge: models.SQLChallenge{
			ID:             "sql-04-customer-spend",
			Title:          "Delivered Order Spend by Customer",
			Difficulty:     "Intermediate",
			Topic:          "Multi-Table JOINs",
			EngineID:       "sqlite",
			DatasetID:      "ecommerce_orders",
			DatasetVersion: "1.0.0",
			GraderVersion:  "1.0",
			PromptMarkdown: "Compute total delivered spend per customer. Return `name` and `total_spent` for customers who have at least one `'delivered'` order, ordered by `total_spent` descending.",
			ExpectedDesc:   "Columns: name, total_spent (ordered by total_spent DESC)",
			Hints: []string{
				"Join customers -> orders -> order_items -> products.",
				"Filter WHERE o.status = 'delivered' and sum oi.quantity * p.unit_price.",
			},
			StarterSQL:     "SELECT c.name, ROUND(SUM(oi.quantity * p.unit_price), 2) AS total_spent\nFROM customers c\nJOIN orders o ON c.customer_id = o.customer_id\nJOIN order_items oi ON o.order_id = oi.order_id\nJOIN products p ON oi.product_id = p.product_id\nWHERE o.status = 'delivered'\nGROUP BY c.customer_id, c.name\nORDER BY total_spent DESC;\n",
			OrderSensitive: true,
			ChallengeType:  "query",
		},
		ReferenceSQL: `SELECT c.name, ROUND(SUM(oi.quantity * p.unit_price), 2) AS total_spent FROM customers c JOIN orders o ON c.customer_id = o.customer_id JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE o.status = 'delivered' GROUP BY c.customer_id, c.name ORDER BY total_spent DESC;`,
	},
	{
		Challenge: models.SQLChallenge{
			ID:             "sql-05-dept-salary-rank",
			Title:          "Top Earner Rank per Department",
			Difficulty:     "Advanced",
			Topic:          "CTEs & Window Functions",
			EngineID:       "sqlite",
			DatasetID:      "employees_hr",
			DatasetVersion: "1.0.0",
			GraderVersion:  "1.0",
			PromptMarkdown: "Using a window function (`RANK()` or `DENSE_RANK()`), return `dept_name`, `full_name`, `salary`, and `dept_rank` for employees who belong to a department, ordered by `dept_name` ASC, `dept_rank` ASC.",
			ExpectedDesc:   "Columns: dept_name, full_name, salary, dept_rank",
			Hints: []string{
				"Use DENSE_RANK() OVER (PARTITION BY d.dept_id ORDER BY e.salary DESC) AS dept_rank.",
				"Join employees with departments (inner join excludes NULL dept_id).",
			},
			StarterSQL:     "SELECT d.dept_name, e.full_name, e.salary,\n       DENSE_RANK() OVER (PARTITION BY d.dept_id ORDER BY e.salary DESC) AS dept_rank\nFROM employees e\nJOIN departments d ON e.dept_id = d.dept_id\nORDER BY d.dept_name ASC, dept_rank ASC;\n",
			OrderSensitive: true,
			ChallengeType:  "query",
		},
		ReferenceSQL: `SELECT d.dept_name, e.full_name, e.salary, DENSE_RANK() OVER (PARTITION BY d.dept_id ORDER BY e.salary DESC) AS dept_rank FROM employees e JOIN departments d ON e.dept_id = d.dept_id ORDER BY d.dept_name ASC, dept_rank ASC;`,
	},
	{
		Challenge: models.SQLChallenge{
			ID:             "sql-06-dml-raise",
			Title:          "Apply Targeted Engineering Raise (DML)",
			Difficulty:     "Intermediate",
			Topic:          "DML (UPDATE)",
			EngineID:       "sqlite",
			DatasetID:      "employees_hr",
			DatasetVersion: "1.0.0",
			GraderVersion:  "1.0",
			PromptMarkdown: "Give a **10% salary raise** (`salary = CAST(salary * 1.10 AS INTEGER)`) to all employees in department `10` whose current salary is below `150000`. The grader runs your DML against a disposable database clone and verifies post-query state.",
			ExpectedDesc:   "Updates qualifying Engineering salaries by +10% without affecting other rows.",
			Hints: []string{
				"Use UPDATE employees SET salary = CAST(salary * 1.10 AS INTEGER) WHERE dept_id = 10 AND salary < 150000;",
			},
			StarterSQL:     "UPDATE employees\nSET salary = CAST(salary * 1.10 AS INTEGER)\nWHERE dept_id = 10 AND salary < 150000;\n",
			OrderSensitive: true,
			ChallengeType:  "dml_ddl",
		},
		ReferenceSQL:      `UPDATE employees SET salary = CAST(salary * 1.10 AS INTEGER) WHERE dept_id = 10 AND salary < 150000;`,
		VerificationQuery: `SELECT emp_id, salary FROM employees ORDER BY emp_id ASC;`,
	},
}

func FindDataset(id string) (DatasetDefinition, bool) {
	for _, d := range Datasets {
		if d.Info.ID == id {
			return d, true
		}
	}
	return DatasetDefinition{}, false
}

func FindChallenge(id string) (ChallengeDefinition, bool) {
	for _, c := range Challenges {
		if c.Challenge.ID == id {
			return c, true
		}
	}
	return ChallengeDefinition{}, false
}
