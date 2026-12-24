package execution

import "testing"

func TestExtractJavaClasses(t *testing.T) {
	src := `public class Main {
    public static void main(String[] args) {
        System.out.println("ok");
    }
}`
	if got := extractJavaPublicClass(src); got != "Main" {
		t.Fatalf("extractJavaPublicClass = %q, want Main", got)
	}
	if got := extractJavaMainClass(src); got != "Main" {
		t.Fatalf("extractJavaMainClass = %q, want Main", got)
	}

	pkgPrivate := `class Helper {}
class RunnerApp {
    public static void main(String[] args) {}
}`
	if got := extractJavaMainClass(pkgPrivate); got != "RunnerApp" {
		t.Fatalf("extractJavaMainClass(pkgPrivate) = %q, want RunnerApp", got)
	}
}
