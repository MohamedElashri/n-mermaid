(function () {
    "use strict";

    var MERMAID_VERSION = "12.4.1";
    var STORAGE = {
        source: "n-mermaid.source",
        theme: "n-mermaid.theme",
        diagramTheme: "n-mermaid.diagramTheme",
        look: "n-mermaid.look",
        autoRender: "n-mermaid.autoRender"
    };

    var DEFAULT_SOURCE = "flowchart TD\n" +
        "  A[Push commit] --> B{Tests pass?}\n" +
        "  B -->|Yes| C[Merge pull request]\n" +
        "  B -->|No| D[Fix failures]\n" +
        "  D --> A\n";

    var EXAMPLES = [
        {
            id: "flowchart",
            label: "Flowchart",
            source: DEFAULT_SOURCE
        },
        {
            id: "sequence",
            label: "Sequence",
            source: "sequenceDiagram\n" +
                "    autonumber\n" +
                "    actor User\n" +
                "    participant App\n" +
                "    participant Mermaid\n" +
                "    User->>App: Edit source\n" +
                "    App->>Mermaid: Render SVG\n" +
                "    Mermaid-->>App: Diagram\n" +
                "    App-->>User: Preview\n"
        },
        {
            id: "state",
            label: "State",
            source: "stateDiagram-v2\n" +
                "    [*] --> Editing\n" +
                "    Editing --> Rendering: input changes\n" +
                "    Rendering --> Ready: success\n" +
                "    Rendering --> Error: parse issue\n" +
                "    Ready --> Editing\n" +
                "    Error --> Editing\n"
        },
        {
            id: "er",
            label: "ER",
            source: "erDiagram\n" +
                "    PROJECT ||--o{ DIAGRAM : contains\n" +
                "    DIAGRAM ||--o{ EXPORT : creates\n" +
                "    PROJECT {\n" +
                "        string name\n" +
                "        date updated_at\n" +
                "    }\n" +
                "    DIAGRAM {\n" +
                "        string title\n" +
                "        string source\n" +
                "    }\n" +
                "    EXPORT {\n" +
                "        string format\n" +
                "        date created_at\n" +
                "    }\n"
        },
        {
            id: "gantt",
            label: "Gantt",
            source: "gantt\n" +
                "    title Static Mermaid refresh\n" +
                "    dateFormat  YYYY-MM-DD\n" +
                "    section UX\n" +
                "    Layout refresh        :done, ux1, 2026-06-01, 2d\n" +
                "    Export workflow       :active, ux2, after ux1, 2d\n" +
                "    section Runtime\n" +
                "    Self-host Mermaid     :rt1, 2026-06-03, 1d\n" +
                "    Browser smoke checks  :rt2, after rt1, 1d\n"
        },
        {
            id: "mindmap",
            label: "Mindmap",
            source: "mindmap\n" +
                "  root((N-Mermaid))\n" +
                "    Static\n" +
                "      GitHub Pages\n" +
                "      Local browser\n" +
                "    Editor\n" +
                "      Auto render\n" +
                "      Examples\n" +
                "    Export\n" +
                "      SVG\n" +
                "      PNG\n" +
                "      Print PDF\n"
        }
    ];

    var state = {
        renderId: 0,
        lineCount: 0,
        zoom: 1,
        autoFit: true,
        isDark: false,
        autoRender: true,
        diagramTheme: "auto",
        look: "classic",
        toastTimer: 0,
        renderTimer: 0,
        fitTimer: 0
    };

    var els = {};

    document.addEventListener("DOMContentLoaded", init);

    function init() {
        collectElements();
        populateExamples();
        restorePreferences();
        wireEvents();
        updateRuntimeVersion();
        updateThemeButton();
        updateSourceStats();
        updateExportButtons(false);
        renderDiagram();
    }

    function collectElements() {
        els.html = document.documentElement;
        els.runtimeVersion = document.getElementById("runtimeVersion");
        els.themeToggle = document.getElementById("themeToggle");
        els.themeIcon = document.getElementById("themeIcon");
        els.exampleSelect = document.getElementById("exampleSelect");
        els.themeSelect = document.getElementById("themeSelect");
        els.lookSelect = document.getElementById("lookSelect");
        els.autoRenderToggle = document.getElementById("autoRenderToggle");
        els.renderButton = document.getElementById("renderButton");
        els.newButton = document.getElementById("newButton");
        els.openButton = document.getElementById("openButton");
        els.copySourceButton = document.getElementById("copySourceButton");
        els.downloadSourceButton = document.getElementById("downloadSourceButton");
        els.fileInput = document.getElementById("fileInput");
        els.input = document.getElementById("mermaidInput");
        els.lineNumbers = document.getElementById("lineNumbers");
        els.sourceStats = document.getElementById("sourceStats");
        els.statusBadge = document.getElementById("statusBadge");
        els.zoomOutButton = document.getElementById("zoomOutButton");
        els.zoomInButton = document.getElementById("zoomInButton");
        els.fitButton = document.getElementById("fitButton");
        els.resetZoomButton = document.getElementById("resetZoomButton");
        els.previewViewport = document.getElementById("previewViewport");
        els.output = document.getElementById("mermaidOutput");
        els.emptyPreview = document.getElementById("emptyPreview");
        els.errorMessage = document.getElementById("errorMessage");
        els.exportSvgButton = document.getElementById("exportSvgButton");
        els.exportPngButton = document.getElementById("exportPngButton");
        els.printButton = document.getElementById("printButton");
        els.toast = document.getElementById("toast");
    }

    function populateExamples() {
        EXAMPLES.forEach(function (example) {
            var option = document.createElement("option");
            option.value = example.id;
            option.textContent = example.label;
            els.exampleSelect.appendChild(option);
        });
    }

    function restorePreferences() {
        var storedTheme = localStorage.getItem(STORAGE.theme);
        state.isDark = storedTheme ? storedTheme === "dark" : prefersDark();
        applyAppTheme();

        state.diagramTheme = localStorage.getItem(STORAGE.diagramTheme) || "auto";
        els.themeSelect.value = state.diagramTheme;

        state.look = localStorage.getItem(STORAGE.look) || "classic";
        els.lookSelect.value = state.look;

        var storedAuto = localStorage.getItem(STORAGE.autoRender);
        state.autoRender = storedAuto === null ? true : storedAuto === "true";
        els.autoRenderToggle.checked = state.autoRender;

        els.input.value = readHashSource() || (localStorage.getItem(STORAGE.source) ?? DEFAULT_SOURCE);
    }

    function wireEvents() {
        els.themeToggle.addEventListener("click", function () {
            state.isDark = !state.isDark;
            localStorage.setItem(STORAGE.theme, state.isDark ? "dark" : "light");
            applyAppTheme();
            updateThemeButton();
            scheduleRender(0);
        });

        els.exampleSelect.addEventListener("change", function () {
            var example = EXAMPLES.find(function (item) {
                return item.id === els.exampleSelect.value;
            });
            if (!example) return;
            setSource(example.source);
            els.exampleSelect.value = "";
        });

        els.themeSelect.addEventListener("change", function () {
            state.diagramTheme = els.themeSelect.value;
            localStorage.setItem(STORAGE.diagramTheme, state.diagramTheme);
            scheduleRender(0);
        });

        els.lookSelect.addEventListener("change", function () {
            state.look = els.lookSelect.value;
            localStorage.setItem(STORAGE.look, state.look);
            scheduleRender(0);
        });

        els.autoRenderToggle.addEventListener("change", function () {
            state.autoRender = els.autoRenderToggle.checked;
            localStorage.setItem(STORAGE.autoRender, String(state.autoRender));
            window.clearTimeout(state.renderTimer);
            if (state.autoRender) renderDiagram();
        });

        els.renderButton.addEventListener("click", function () {
            renderDiagram();
        });

        els.input.addEventListener("input", function () {
            localStorage.setItem(STORAGE.source, els.input.value);
            updateSourceStats();
            state.renderId += 1;
            els.errorMessage.hidden = true;
            setStatus("idle", state.autoRender ? "Pending" : "Changes pending");
            if (state.autoRender) scheduleRender(420);
        });

        els.input.addEventListener("scroll", function () {
            els.lineNumbers.scrollTop = els.input.scrollTop;
        });
        els.input.addEventListener("keydown", handleEditorKeys);
        els.newButton.addEventListener("click", function () {
            setSource("");
            els.input.focus();
        });
        els.openButton.addEventListener("click", function () { els.fileInput.click(); });
        els.copySourceButton.addEventListener("click", copySource);
        els.downloadSourceButton.addEventListener("click", downloadSource);
        els.fileInput.addEventListener("change", openFile);

        els.zoomOutButton.addEventListener("click", function () { changeZoom(-0.15); });
        els.zoomInButton.addEventListener("click", function () { changeZoom(0.15); });
        els.fitButton.addEventListener("click", function () {
            state.autoFit = true;
            fitDiagram();
        });
        els.resetZoomButton.addEventListener("click", function () {
            state.autoFit = false;
            setZoom(1);
        });

        els.exportSvgButton.addEventListener("click", exportSvg);
        els.exportPngButton.addEventListener("click", exportPng);
        els.printButton.addEventListener("click", printDiagram);

        var darkModeQuery = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
        var handleDarkModeChange = function () {
            if (localStorage.getItem(STORAGE.theme)) return;
            state.isDark = prefersDark();
            applyAppTheme();
            updateThemeButton();
            scheduleRender(0);
        };

        if (darkModeQuery && darkModeQuery.addEventListener) {
            darkModeQuery.addEventListener("change", handleDarkModeChange);
        } else if (darkModeQuery && darkModeQuery.addListener) {
            darkModeQuery.addListener(handleDarkModeChange);
        }

        window.addEventListener("resize", scheduleAutoFit);
        if (window.visualViewport) {
            window.visualViewport.addEventListener("resize", scheduleAutoFit);
        }
    }

    function updateRuntimeVersion() {
        els.runtimeVersion.textContent = "Mermaid " + MERMAID_VERSION;
    }

    function prefersDark() {
        return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    }

    function applyAppTheme() {
        els.html.dataset.theme = state.isDark ? "dark" : "light";
    }

    function updateThemeButton() {
        els.themeIcon.setAttribute("href", state.isDark ? "#icon-sun" : "#icon-moon");
        els.themeToggle.setAttribute("aria-label", state.isDark ? "Switch to light theme" : "Switch to dark theme");
        els.themeToggle.setAttribute("title", state.isDark ? "Switch to light theme" : "Switch to dark theme");
    }

    function resolveDiagramTheme() {
        if (state.diagramTheme === "auto") {
            return state.isDark ? "dark" : "base";
        }
        return state.diagramTheme;
    }

    function getMermaidConfig() {
        var config = {
            startOnLoad: false,
            securityLevel: "strict",
            theme: resolveDiagramTheme(),
            look: state.look,
            fontFamily: "system-ui, sans-serif",
            deterministicIds: true
        };
        if (state.diagramTheme === "auto" && !state.isDark) {
            config.themeVariables = {
                primaryColor: "#e5ebfd",
                primaryTextColor: "#20294b",
                primaryBorderColor: "#6379ca",
                lineColor: "#596071",
                edgeLabelBackground: "#f2f3f5"
            };
        }
        return config;
    }

    function setSource(source) {
        els.input.value = source;
        els.input.scrollTop = els.input.scrollLeft = 0;
        localStorage.setItem(STORAGE.source, source);
        updateSourceStats();
        renderDiagram();
    }

    function updateSourceStats() {
        var lines = els.input.value.split("\n").length;
        if (lines === state.lineCount) return;
        state.lineCount = lines;
        els.lineNumbers.textContent = Array.from({ length: lines }, function (_, index) {
            return index + 1;
        }).join("\n");
        els.lineNumbers.scrollTop = els.input.scrollTop;
        els.sourceStats.textContent = lines + (lines === 1 ? " line" : " lines");
    }

    function scheduleRender(delay) {
        window.clearTimeout(state.renderTimer);
        state.renderTimer = window.setTimeout(renderDiagram, delay);
    }

    function scheduleAutoFit() {
        if (!state.autoFit || !getRenderedSvg()) return;
        window.clearTimeout(state.fitTimer);
        state.fitTimer = window.setTimeout(fitDiagram, 120);
    }

    async function renderDiagram() {
        window.clearTimeout(state.renderTimer);
        var source = els.input.value.trim();
        var renderId = ++state.renderId;
        els.errorMessage.hidden = true;

        if (!source) {
            els.output.replaceChildren();
            els.emptyPreview.hidden = false;
            updateExportButtons(false);
            setStatus("idle", "");
            return;
        }

        if (!window.mermaid) {
            setError("Mermaid runtime did not load.");
            return;
        }

        setStatus("rendering", "Rendering");

        try {
            window.mermaid.initialize(getMermaidConfig());
            var result = await window.mermaid.render("n-mermaid-diagram-" + Date.now() + "-" + renderId, source);
            if (renderId !== state.renderId) return;

            els.output.innerHTML = result.svg;
            normalizeSvg();
            els.emptyPreview.hidden = true;
            updateExportButtons(true);
            setStatus("ready", "Ready");

            requestAnimationFrame(function () {
                if (state.autoFit) {
                    fitDiagram();
                } else {
                    applyZoom();
                }
            });
        } catch (error) {
            if (renderId !== state.renderId) return;
            setError(error && error.message ? error.message : String(error));
        }
    }

    function normalizeSvg() {
        var svg = getRenderedSvg();
        if (!svg) return;

        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", "Rendered Mermaid diagram");

        if (!svg.getAttribute("viewBox")) {
            var box = svg.getBBox();
            svg.setAttribute("viewBox", [box.x, box.y, box.width, box.height].join(" "));
        }

        var dimensions = getSvgBox(svg);
        svg.setAttribute("width", String(Math.ceil(dimensions.width)));
        svg.setAttribute("height", String(Math.ceil(dimensions.height)));
        svg.style.maxWidth = "none";
        svg.style.width = Math.ceil(dimensions.width) + "px";
        svg.style.height = Math.ceil(dimensions.height) + "px";
    }

    function setStatus(stateName, text) {
        els.statusBadge.dataset.state = stateName;
        els.statusBadge.textContent = text;
    }

    function setError(message) {
        setStatus("error", "Render failed");
        els.errorMessage.textContent = message;
        els.errorMessage.hidden = false;
        updateExportButtons(Boolean(getRenderedSvg()));
        scheduleAutoFit();
    }

    function updateExportButtons(enabled) {
        els.exportSvgButton.disabled = !enabled;
        els.exportPngButton.disabled = !enabled;
        els.printButton.disabled = !enabled;
    }

    function handleEditorKeys(event) {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            event.preventDefault();
            renderDiagram();
        }

        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
            event.preventDefault();
            downloadSource();
        }
    }

    function changeZoom(delta) {
        state.autoFit = false;
        setZoom(state.zoom + delta);
    }

    function setZoom(value) {
        state.zoom = clamp(value, 0.25, 4);
        applyZoom();
    }

    function fitDiagram() {
        var svg = getRenderedSvg();
        if (!svg) {
            setZoom(1);
            return;
        }

        var dimensions = getSvgBox(svg);
        var viewportWidth = Math.max(els.previewViewport.clientWidth - 48, 1);
        var viewportHeight = Math.max(els.previewViewport.clientHeight - 48, 1);
        var scaleX = viewportWidth / Math.max(dimensions.width, 1);
        var scaleY = viewportHeight / Math.max(dimensions.height, 1);
        state.zoom = clamp(Math.min(scaleX, scaleY, 1.8), 0.25, 4);
        applyZoom();
    }

    function applyZoom() {
        var svg = getRenderedSvg();
        if (svg) {
            var dimensions = getSvgBox(svg);
            svg.style.width = Math.ceil(dimensions.width * state.zoom) + "px";
            svg.style.height = Math.ceil(dimensions.height * state.zoom) + "px";
        }
        els.resetZoomButton.textContent = Math.round(state.zoom * 100) + "%";
    }

    function getRenderedSvg() {
        return els.output.querySelector("svg");
    }

    function getSvgBox(svg) {
        var viewBox = svg.getAttribute("viewBox");
        if (viewBox) {
            var parts = viewBox.trim().split(/\s+/).map(Number);
            if (parts.length === 4 && parts.every(isFinite)) {
                return {
                    x: parts[0],
                    y: parts[1],
                    width: Math.abs(parts[2]),
                    height: Math.abs(parts[3])
                };
            }
        }

        var box = svg.getBBox();
        return {
            x: box.x,
            y: box.y,
            width: Math.max(box.width, 1),
            height: Math.max(box.height, 1)
        };
    }

    function exportSvg() {
        try {
            var payload = serializeCurrentSvg();
            downloadBlob(new Blob([payload.source], { type: "image/svg+xml;charset=utf-8" }), "mermaid-diagram.svg");
            showToast("SVG exported");
        } catch (error) {
            showToast(error.message || String(error));
        }
    }

    async function exportPng() {
        try {
            var payload = serializeCurrentSvg();
            var image = new Image();
            // A data URL keeps Mermaid's embedded HTML labels readable by the canvas.
            image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(payload.source);
            await image.decode();

            var scale = Math.min(2, 8192 / Math.max(payload.width, payload.height, 1));
            var canvas = document.createElement("canvas");
            canvas.width = Math.max(Math.ceil(payload.width * scale), 1);
            canvas.height = Math.max(Math.ceil(payload.height * scale), 1);
            canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(function (blob) {
                if (!blob) {
                    showToast("PNG export failed");
                    return;
                }
                downloadBlob(blob, "mermaid-diagram.png");
                showToast("PNG exported");
            }, "image/png");
        } catch (_error) {
            showToast("PNG export failed");
        }
    }

    function printDiagram() {
        try {
            var payload = serializeCurrentSvg();
            var printWindow = window.open("", "_blank");
            if (!printWindow) {
                showToast("Popup blocked");
                return;
            }

            printWindow.opener = null;
            printWindow.document.write("<!doctype html><html><head><title>Mermaid diagram</title>" +
                "<style>html,body{margin:0;min-height:100%;background:" + getExportBackground() + ";}" +
                "body{display:grid;place-items:center;padding:24px;box-sizing:border-box;}" +
                "svg{max-width:100%;height:auto;}@media print{body{padding:0;}}</style></head><body>" +
                payload.markup + "</body></html>");
            printWindow.document.close();
            printWindow.focus();
            printWindow.setTimeout(function () {
                printWindow.print();
            }, 150);
        } catch (error) {
            showToast(error.message || String(error));
        }
    }

    function serializeCurrentSvg() {
        var svg = getRenderedSvg();
        if (!svg) throw new Error("No diagram to export");

        var box = getSvgBox(svg);
        var clone = svg.cloneNode(true);
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clone.setAttribute("viewBox", [box.x, box.y, box.width, box.height].join(" "));
        clone.setAttribute("width", String(Math.ceil(box.width)));
        clone.setAttribute("height", String(Math.ceil(box.height)));
        clone.style.removeProperty("width");
        clone.style.removeProperty("height");
        clone.style.removeProperty("max-width");
        clone.style.background = getExportBackground();

        var background = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        background.setAttribute("x", String(box.x));
        background.setAttribute("y", String(box.y));
        background.setAttribute("width", String(box.width));
        background.setAttribute("height", String(box.height));
        background.setAttribute("fill", getExportBackground());
        clone.insertBefore(background, clone.firstChild);

        var source = new XMLSerializer().serializeToString(clone);
        return {
            source: '<?xml version="1.0" encoding="UTF-8"?>\n' + source,
            markup: source,
            width: Math.ceil(box.width),
            height: Math.ceil(box.height)
        };
    }

    function getExportBackground() {
        return resolveDiagramTheme() === "dark" ? "#16191d" : "#ffffff";
    }

    function downloadSource() {
        downloadBlob(new Blob([els.input.value], { type: "text/plain;charset=utf-8" }), "mermaid-diagram.mmd");
        showToast("Source downloaded");
    }

    async function copySource() {
        try {
            await writeClipboard(els.input.value);
            showToast("Source copied");
        } catch (error) {
            showToast("Copy failed");
        }
    }

    function openFile() {
        var file = els.fileInput.files && els.fileInput.files[0];
        if (!file) return;

        var reader = new FileReader();
        reader.onload = function () {
            setSource(String(reader.result || ""));
            els.fileInput.value = "";
            showToast("File loaded");
        };
        reader.onerror = function () {
            showToast("File could not be read");
        };
        reader.readAsText(file);
    }

    async function writeClipboard(text) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }

        var textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        var ok = document.execCommand("copy");
        textarea.remove();
        if (!ok) throw new Error("Copy failed");
    }

    function downloadBlob(blob, filename) {
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function readHashSource() {
        var hash = window.location.hash || "";
        if (!hash.startsWith("#code=")) return "";

        try {
            var encoded = hash.slice(6).replace(/-/g, "+").replace(/_/g, "/");
            var binary = atob(encoded);
            var bytes = new Uint8Array(binary.length);
            for (var index = 0; index < binary.length; index += 1) {
                bytes[index] = binary.charCodeAt(index);
            }
            return new TextDecoder().decode(bytes);
        } catch (_error) {
            return "";
        }
    }

    function showToast(message) {
        window.clearTimeout(state.toastTimer);
        els.toast.textContent = message;
        els.toast.classList.add("is-visible");
        state.toastTimer = window.setTimeout(function () {
            els.toast.classList.remove("is-visible");
        }, 2200);
    }

    function clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }
})();
