
const API_BASE = "http://127.0.0.1:8000";

class GoodnotesDocument {
    constructor(file) {
        this.file = file;
        this.extracted = null;
    }

    async checkServer() {
        const response = await fetch(`${API_BASE}/api/health`);

        if (!response.ok) {
            throw new Error("The handwriting service is not running.");
        }

        return response.json();
    }

    async load() {
        await this.checkServer();

        if (!this.file || !this.file.name.endsWith(".goodnotes")) {
            throw new Error("Please select a .goodnotes file.");
        }

        return this.file;
    }

    async extract() {
        await this.load();

        const form = new FormData();
        form.append("file", this.file);

        const response = await fetch(`${API_BASE}/api/extract`, {
            method: "POST",
            body: form
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.detail || "Could not extract handwriting.");
        }

        this.extracted = result;
        return result;
    }

    getPages() {
        return this.extracted?.pages || [];
    }

    getStrokeCount() {
        return this.getPages().reduce(
            (total, page) => total + page.strokes.length,
            0
        );
    }
}

window.GoodnotesDocument = GoodnotesDocument;
