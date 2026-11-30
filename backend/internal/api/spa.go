package api

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

func spaHandler(staticDir string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api/") || strings.HasPrefix(r.URL.Path, "/ws/") {
			http.NotFound(w, r)
			return
		}
		clean := filepath.Clean(strings.TrimPrefix(r.URL.Path, "/"))
		if clean == "." || clean == "" {
			clean = "index.html"
		}
		candidates := []string{
			filepath.Join(staticDir, clean),
			filepath.Join(staticDir, clean+".html"),
			filepath.Join(staticDir, clean, "index.html"),
			filepath.Join(staticDir, "field.html"),
			filepath.Join(staticDir, "index.html"),
		}
		for _, p := range candidates {
			if info, err := os.Stat(p); err == nil && !info.IsDir() {
				setStaticCacheHeader(w, r.URL.Path, p)
				http.ServeFile(w, r, p)
				return
			}
		}
		http.NotFound(w, r)
	}
}

func setStaticCacheHeader(w http.ResponseWriter, reqPath, diskPath string) {
	if strings.HasPrefix(reqPath, "/_app/immutable/") {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		return
	}
	if strings.HasSuffix(diskPath, ".html") {
		w.Header().Set("Cache-Control", "no-cache")
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=3600")
}
