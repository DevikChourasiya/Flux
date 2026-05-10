const input = document.getElementById("codeInput");
const highlightLayer = document.getElementById("highlightLayer");

function escapeHTML(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function syncScroll() {
    highlightLayer.scrollTop = input.scrollTop;
    highlightLayer.scrollLeft = input.scrollLeft;
    document.getElementById("lineNumbers").scrollTop = input.scrollTop;
}

function updateLineNumbers() {
    let lines = input.value.split("\n").length;
    let nums = "";

    for (let i = 1; i <= lines; i++) {
        nums += i + "\n";
    }

    document.getElementById("lineNumbers").textContent = nums;
    document.getElementById("lineCount").textContent = lines;
    document.getElementById("charCount").textContent = input.value.length;
}

function updateHighlight() {
    highlightLayer.innerHTML = escapeHTML(input.value) + "\n";
    updateLineNumbers();
    syncScroll();
}

input.addEventListener("input", () => {
    document.getElementById("analysisStatus").textContent = "Editing";
    document.getElementById("tokenCount").textContent = "0";
    document.getElementById("tacCount").textContent = "0";
    updateHighlight();
});

input.addEventListener("scroll", syncScroll);

function loadSample() {
    input.value = `#include <stdio.h>
#define MAX 100

// FLUX sample program
int main() {
    int a = 10;
    int b = 20;
    int sum = a + b;
    printf("%d", sum);
    return 0;
}`;

    updateHighlight();
    document.getElementById("analysisStatus").textContent = "Sample Loaded";
}

function removeComments(code) {
    return code
        .replace(/\/\/.*$/gm, "")
        .replace(/\/\*[\s\S]*?\*\//g, "");
}

function extractHeaders(code) {
    let headerRegex = /#include\s*[<"]([^>"]+)[>"]/g;
    let headers = [];
    let match;

    while ((match = headerRegex.exec(code)) !== null) {
        headers.push(match[1]);
    }

    return headers;
}

function extractMacros(code) {
    let macroRegex = /#define\s+([a-zA-Z_]\w*)\s+(.+)/g;
    let macros = [];
    let match;

    while ((match = macroRegex.exec(code)) !== null) {
        macros.push({
            name: match[1],
            value: match[2]
        });
    }

    return macros;
}

function cleanAfterPreprocessing(code) {
    let noComments = removeComments(code);

    let clean = noComments
        .split("\n")
        .filter(line => {
            let trimmed = line.trim();
            return !trimmed.startsWith("#include") && !trimmed.startsWith("#define");
        })
        .join("\n")
        .replace(/\n\s*\n\s*\n/g, "\n\n")
        .trim();

    return clean;
}

function countTokens(code) {
    let tokenRegex = /"[^"\n]*"|[a-zA-Z_]\w*|\d+|==|<=|>=|!=|\+\+|--|[+\-*\/=<>;,\(\)\{\}]/g;
    let matches = code.match(tokenRegex);
    return matches ? matches.length : 0;
}

function countOperators(code) {
    let operators = code.match(/==|<=|>=|!=|\+\+|--|[+\-*\/=<>]/g);
    return operators ? operators.length : 0;
}

function savePreprocessorDataToStorage(sourceCode, cleanCode) {
    localStorage.setItem("flux_source_code", sourceCode);
    localStorage.setItem("flux_preprocessed_code", cleanCode);
}

function runPreprocessor() {
    let code = input.value;

    let headers = extractHeaders(code);
    let macros = extractMacros(code);
    let commentsRemovedCode = removeComments(code);
    let cleanCode = cleanAfterPreprocessing(code);

    let cleanLines = cleanCode
        .split("\n")
        .filter(line => line.trim() !== "").length;

    document.getElementById("headersStat").textContent = headers.length;
    document.getElementById("macrosStat").textContent = macros.length;
    document.getElementById("cleanLinesStat").textContent = cleanLines;

    document.getElementById("commentsRemovedOutput").textContent =
        commentsRemovedCode.trim() || "No code found.";

    document.getElementById("cleanCodeOutput").textContent =
        cleanCode || "No clean code found.";

    showHeaderFiles(headers);
    showMacros(macros);

    document.getElementById("analysisStatus").textContent = "Done";
    document.getElementById("tokenCount").textContent = countTokens(cleanCode);
    document.getElementById("tacCount").textContent = countOperators(cleanCode);

    savePreprocessorDataToStorage(code, cleanCode);

    updateHighlight();
}

function showHeaderFiles(headers) {
    document.getElementById("headerCount").textContent = `${headers.length} found`;

    if (headers.length === 0) {
        document.getElementById("headerTable").innerHTML = `<p class="bad">No header files found.</p>`;
        return;
    }

    let rows = headers.map((header, index) => `
        <tr>
            <td>${index + 1}</td>
            <td class="highlight-green">${escapeHTML(header)}</td>
        </tr>
    `).join("");

    document.getElementById("headerTable").innerHTML = `
        <table class="inner-table">
            <tr>
                <th>#</th>
                <th>Header File</th>
            </tr>
            ${rows}
        </table>
    `;
}

function showMacros(macros) {
    document.getElementById("macroCount").textContent = `${macros.length} found`;

    if (macros.length === 0) {
        document.getElementById("macroTable").innerHTML = `<p class="bad">No macro definitions found.</p>`;
        return;
    }

    let rows = macros.map((macro, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(macro.name)}</td>
            <td>${escapeHTML(macro.value)}</td>
        </tr>
    `).join("");

    document.getElementById("macroTable").innerHTML = `
        <table class="inner-table">
            <tr>
                <th>#</th>
                <th>Macro</th>
                <th>Value</th>
            </tr>
            ${rows}
        </table>
    `;
}

function clearAll() {
    input.value = "";
    updateHighlight();

    document.getElementById("headersStat").textContent = "0";
    document.getElementById("macrosStat").textContent = "0";
    document.getElementById("cleanLinesStat").textContent = "0";

    document.getElementById("commentsRemovedOutput").textContent =
        "Comments removed output will appear here...";

    document.getElementById("cleanCodeOutput").textContent =
        "Clean code will appear here...";

    document.getElementById("headerCount").textContent = "0 found";
    document.getElementById("macroCount").textContent = "0 found";

    document.getElementById("headerTable").innerHTML =
        "Header files will appear here...";

    document.getElementById("macroTable").innerHTML =
        "Macro definitions will appear here...";

    document.getElementById("analysisStatus").textContent = "Cleared";
    document.getElementById("tokenCount").textContent = "0";
    document.getElementById("tacCount").textContent = "0";
}

updateHighlight();