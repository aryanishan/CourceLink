package registry

import "testing"

func TestDetectByFilename(t *testing.T) {
	cases := []struct {
		name         string
		files        []string
		wantLang     string
		wantRunnable bool
		wantManifest string
	}{
		{"main.py", []string{"main.py", "requirements.txt"}, "python", true, "requirements.txt"},
		{"a.ipynb", []string{"a.ipynb", "requirements.txt"}, "jupyter", true, "requirements.txt"},
		{"MAIN.CPP", []string{"MAIN.CPP"}, "cpp", true, ""},
		{"Main.java", []string{"Main.java", "pom.xml"}, "java", true, "pom.xml"},
		{"app.js", []string{"app.js", "package.json"}, "javascript", true, "package.json"},
		{"query.sql", []string{"query.sql"}, "sql", true, ""},
		{"Dockerfile", []string{"Dockerfile"}, "docker", false, ""},
		{"report.pdf", []string{"report.pdf"}, "pdf_ebook", false, ""},
		{"notes.docx", []string{"notes.docx"}, "office_word", false, ""},
		{"sheet.xlsx", []string{"sheet.xlsx"}, "office_excel", false, ""},
		{"main.kt", []string{"main.kt"}, "kotlin", false, ""},
		{"script.sh", []string{"script.sh"}, "shell", true, ""},
		{"notes.unknownext", []string{"notes.unknownext"}, "plaintext", false, ""},
	}

	for _, tc := range cases {
		res := DetectByFilename(tc.name, tc.files)
		if res.Language.LanguageID != tc.wantLang {
			t.Errorf("%s: got language %q, want %q", tc.name, res.Language.LanguageID, tc.wantLang)
		}
		if res.Language.Runnable != tc.wantRunnable {
			t.Errorf("%s: got runnable=%v, want %v", tc.name, res.Language.Runnable, tc.wantRunnable)
		}
		if res.MatchedManifest != tc.wantManifest {
			t.Errorf("%s: got manifest %q, want %q", tc.name, res.MatchedManifest, tc.wantManifest)
		}
	}
}
