const input = document.getElementById("codeInput");
const highlightLayer = document.getElementById("highlightLayer");

let currentErrorTokens = [];

const keywords = [
    "auto", "break", "case", "char", "const", "continue", "default",
    "do", "double", "else", "enum", "extern", "float", "for",
    "goto", "if", "int", "long", "register", "return", "short",
    "signed", "sizeof", "static", "struct", "switch", "typedef",
    "union", "unsigned", "void", "volatile", "while", "printf",
    "#include", "#define"
];

const operators = [
    "==", "!=", "<=", ">=", "++", "--", "+=", "-=", "*=", "/=",
    "&&", "||", "+", "-", "*", "/", "%", "=", "<", ">", "!"
];

const symbols = ["(", ")", "{", "}", "[", "]", ";", ","];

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
    let code = escapeHTML(input.value);

    currentErrorTokens.forEach(token => {
        let safeToken = escapeHTML(token);
        let regex = new RegExp(
            safeToken.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            "g"
        );

        code = code.replace(
            regex,
            `<span class="error-highlight">${safeToken}</span>`
        );
    });

    highlightLayer.innerHTML = code + "\n";
    updateLineNumbers();
    syncScroll();
}

input.addEventListener("input", () => {
    currentErrorTokens = [];
    document.getElementById("analysisStatus").textContent = "Editing";
    document.getElementById("statusTokenCount").textContent = "0";
    document.getElementById("statusErrorCount").textContent = "0";
    updateHighlight();
});

input.addEventListener("scroll", syncScroll);

function loadPreviousPhaseInput() {
    const cleanCode = localStorage.getItem("flux_preprocessed_code");
    const sourceCode = localStorage.getItem("flux_source_code");

    if (cleanCode) {
        input.value = cleanCode;
        document.getElementById("analysisStatus").textContent = "Loaded from Preprocessor";
    } else if (sourceCode) {
        input.value = sourceCode;
        document.getElementById("analysisStatus").textContent = "Loaded Source Code";
    } else {
        document.getElementById("analysisStatus").textContent = "No previous phase data found";
    }

    currentErrorTokens = [];
    updateHighlight();
}

function loadSample() {
    input.value = `int main() {
    int a = 10;
    int b = 20;
    int sum = a + b;
    printf("%d", sum);
    return 0;
}`;

    currentErrorTokens = [];
    updateHighlight();
    document.getElementById("analysisStatus").textContent = "Sample Loaded";
}

function clearAll() {
    input.value = "";
    currentErrorTokens = [];
    updateHighlight();

    document.getElementById("analysisStatus").textContent = "Cleared";
    document.getElementById("statusTokenCount").textContent = "0";
    document.getElementById("statusErrorCount").textContent = "0";

    document.getElementById("totalTokens").textContent = "0";
    document.getElementById("identifierCount").textContent = "0";
    document.getElementById("keywordCount").textContent = "0";
    document.getElementById("errorCount").textContent = "0";

    document.getElementById("miniTokenCount").textContent = "0";
    document.getElementById("miniSymbolCount").textContent = "0";
    document.getElementById("miniErrorCount").textContent = "0";

    document.getElementById("streamCount").textContent = "0 tokens";
    document.getElementById("lexicalOutput").textContent = "Lexical analysis output will appear here...";

    document.getElementById("tokenStreamBody").innerHTML =
        `<tr><td colspan="4">Token stream will appear here...</td></tr>`;

    document.getElementById("groupedTokensBody").innerHTML =
        `<tr><td colspan="6">Grouped tokens will appear here...</td></tr>`;

    document.getElementById("symbolTableBody").innerHTML =
        `<tr><td colspan="5">Symbol table will appear here...</td></tr>`;

    document.getElementById("lexicalErrors").textContent = "No lexical errors found.";
    document.getElementById("errorStatus").textContent = "clean";
}

function removeComments(code) {
    return code
        .replace(/\/\/.*$/gm, "")
        .replace(/\/\*[\s\S]*?\*\//g, "");
}

function getTokenClass(type) {
    if (type === "Keyword") return "token-keyword";
    if (type === "Identifier") return "token-identifier";
    if (type === "Number") return "token-number";
    if (type === "Operator") return "token-operator";
    if (type === "Symbol") return "token-symbol";
    if (type === "String") return "token-string";
    if (type.includes("Error") || type.includes("Invalid")) return "token-error";
    return "";
}

function analyzeCode(code) {
    let cleanCode = removeComments(code);
    let lines = cleanCode.split("\n");

    let tokenRegex = /#include|#define|<[^>\n]+>|"[^"\n]*"?|\d+\.\d+\.\d+|\d+[a-zA-Z_]\w*|\d+(\.\d+)?|[a-zA-Z_]\w*|==|!=|<=|>=|\+\+|--|\+=|-=|\*=|\/=|&&|\|\||[+\-*\/%=<>!;,\(\)\{\}\[\]]|[@#$^&~`]/g;

    let tokens = [];
    let errors = [];

    lines.forEach((line, lineIndex) => {
        let matches = [...line.matchAll(tokenRegex)];

        matches.forEach(match => {
            let token = match[0];
            let lineNo = lineIndex + 1;
            let colNo = match.index + 1;
            let type = "";

            if (token === "#include" || token === "#define") {
                type = "Keyword";
            } else if (/^<[^>\n]+>$/.test(token)) {
                type = "Header File";
            } else if (keywords.includes(token)) {
                type = "Keyword";
            } else if (/^"[^"\n]*"$/.test(token)) {
                type = "String";
            } else if (token.startsWith('"') && !token.endsWith('"')) {
                type = "Invalid String";
                errors.push({
                    error: "Unclosed String",
                    token,
                    line: lineNo,
                    column: colNo,
                    description: "String is not closed properly"
                });
                currentErrorTokens.push(token);
            } else if (/^\d+\.\d+\.\d+$/.test(token)) {
                type = "Invalid Number";
                errors.push({
                    error: "Invalid Number",
                    token,
                    line: lineNo,
                    column: colNo,
                    description: "Number has multiple decimal points"
                });
                currentErrorTokens.push(token);
            } else if (/^\d+[a-zA-Z_]\w*$/.test(token)) {
                type = "Invalid Identifier";
                errors.push({
                    error: "Invalid Identifier",
                    token,
                    line: lineNo,
                    column: colNo,
                    description: "Identifier cannot start with a digit"
                });
                currentErrorTokens.push(token);
            } else if (/^\d+(\.\d+)?$/.test(token)) {
                type = "Number";
            } else if (operators.includes(token)) {
                type = "Operator";
            } else if (symbols.includes(token)) {
                type = "Symbol";
            } else if (/^[@#$^&~`]$/.test(token)) {
                type = "Invalid Character";
                errors.push({
                    error: "Invalid Character",
                    token,
                    line: lineNo,
                    column: colNo,
                    description: "Character is not allowed in C token stream"
                });
                currentErrorTokens.push(token);
            } else if (/^[a-zA-Z_]\w*$/.test(token)) {
                type = "Identifier";
            } else {
                type = "Unknown";
            }

            tokens.push({
                token,
                type,
                line: lineNo,
                column: colNo
            });
        });
    });

    if (code.includes("/*") && !code.includes("*/")) {
        errors.push({
            error: "Unclosed Comment",
            token: "/*",
            line: "-",
            column: "-",
            description: "Multi-line comment is not closed"
        });
        currentErrorTokens.push("/*");
    }

    return { tokens, errors };
}

function saveLexicalDataToStorage(sourceCode, tokens, errors) {
    localStorage.setItem("flux_source_code", sourceCode);
    localStorage.setItem("flux_lexical_tokens", JSON.stringify(tokens));
    localStorage.setItem("flux_lexical_errors", JSON.stringify(errors));
}

function runLexicalAnalyzer() {
    currentErrorTokens = [];

    let code = input.value;
    let result = analyzeCode(code);
    let tokens = result.tokens;
    let errors = result.errors;

    saveLexicalDataToStorage(code, tokens, errors);

    let keywordTokens = tokens.filter(t => t.type === "Keyword");
    let identifierTokens = tokens.filter(t => t.type === "Identifier");
    let numberTokens = tokens.filter(t => t.type === "Number");
    let operatorTokens = tokens.filter(t => t.type === "Operator");
    let symbolTokens = tokens.filter(t => t.type === "Symbol");
    let stringTokens = tokens.filter(t => t.type === "String");

    document.getElementById("totalTokens").textContent = tokens.length;
    document.getElementById("identifierCount").textContent = identifierTokens.length;
    document.getElementById("keywordCount").textContent = keywordTokens.length;
    document.getElementById("errorCount").textContent = errors.length;

    document.getElementById("miniTokenCount").textContent = tokens.length;
    document.getElementById("miniSymbolCount").textContent = symbolTokens.length;
    document.getElementById("miniErrorCount").textContent = errors.length;

    document.getElementById("statusTokenCount").textContent = tokens.length;
    document.getElementById("statusErrorCount").textContent = errors.length;
    document.getElementById("streamCount").textContent = `${tokens.length} tokens`;

    document.getElementById("analysisStatus").textContent = "Done";

    updateLexicalOutput(tokens);
    updateTokenStream(tokens);
    updateGroupedTokens(keywordTokens, identifierTokens, numberTokens, operatorTokens, symbolTokens, stringTokens);
    updateSymbolTable(tokens);
    updateErrors(errors);

    updateHighlight();
}

function updateLexicalOutput(tokens) {
    if (tokens.length === 0) {
        document.getElementById("lexicalOutput").textContent = "No tokens found.";
        return;
    }

    let text = tokens.map(t => {
        return `${t.type.padEnd(15)} ${t.token}`;
    }).join("\n");

    document.getElementById("lexicalOutput").textContent = text;
}

function updateTokenStream(tokens) {
    if (tokens.length === 0) {
        document.getElementById("tokenStreamBody").innerHTML =
            `<tr><td colspan="4">No tokens found.</td></tr>`;
        return;
    }

    let rows = tokens.map(t => {
        let cls = getTokenClass(t.type);

        return `
            <tr>
                <td class="${cls}">${escapeHTML(t.token)}</td>
                <td>${escapeHTML(t.type)}</td>
                <td>${t.line}</td>
                <td>${t.column}</td>
            </tr>
        `;
    }).join("");

    document.getElementById("tokenStreamBody").innerHTML = rows;
}

function updateGroupedTokens(keywordsList, identifiersList, numbersList, operatorsList, symbolsList, stringsList) {
    let maxLength = Math.max(
        keywordsList.length,
        identifiersList.length,
        numbersList.length,
        operatorsList.length,
        symbolsList.length,
        stringsList.length,
        1
    );

    let rows = "";

    for (let i = 0; i < maxLength; i++) {
        rows += `
            <tr>
                <td class="token-keyword">${keywordsList[i] ? escapeHTML(keywordsList[i].token) : ""}</td>
                <td class="token-identifier">${identifiersList[i] ? escapeHTML(identifiersList[i].token) : ""}</td>
                <td class="token-number">${numbersList[i] ? escapeHTML(numbersList[i].token) : ""}</td>
                <td class="token-operator">${operatorsList[i] ? escapeHTML(operatorsList[i].token) : ""}</td>
                <td class="token-symbol">${symbolsList[i] ? escapeHTML(symbolsList[i].token) : ""}</td>
                <td class="token-string">${stringsList[i] ? escapeHTML(stringsList[i].token) : ""}</td>
            </tr>
        `;
    }

    document.getElementById("groupedTokensBody").innerHTML = rows;
}

function updateSymbolTable(tokens) {
    let code = input.value;
    let lines = code.split("\n");

    let symbolsFound = [];
    let added = new Set();

    lines.forEach((line, index) => {
        let functionMatch = line.match(/\b(int|float|char|double|void)\s+([a-zA-Z_]\w*)\s*\(/);

        if (functionMatch) {
            let dataType = functionMatch[1];
            let name = functionMatch[2];

            if (!added.has(name)) {
                added.add(name);
                symbolsFound.push({
                    name,
                    dataType,
                    category: "Function",
                    scope: "global",
                    line: index + 1
                });
            }
        }

        let variableRegex = /\b(int|float|char|double)\s+([a-zA-Z_]\w*)/g;
        let match;

        while ((match = variableRegex.exec(line)) !== null) {
            let dataType = match[1];
            let name = match[2];

            if (line.includes(name + "(")) {
                continue;
            }

            if (!added.has(name)) {
                added.add(name);
                symbolsFound.push({
                    name,
                    dataType,
                    category: "Variable",
                    scope: "local",
                    line: index + 1
                });
            }
        }
    });

    if (symbolsFound.length === 0) {
        document.getElementById("symbolTableBody").innerHTML =
            `<tr><td colspan="5">No symbols found.</td></tr>`;
        return;
    }

    let rows = symbolsFound.map(s => `
        <tr>
            <td>${escapeHTML(s.name)}</td>
            <td>${escapeHTML(s.dataType)}</td>
            <td>${escapeHTML(s.category)}</td>
            <td>${escapeHTML(s.scope)}</td>
            <td>${s.line}</td>
        </tr>
    `).join("");

    document.getElementById("symbolTableBody").innerHTML = rows;
}

function updateErrors(errors) {
    if (errors.length === 0) {
        document.getElementById("lexicalErrors").textContent = "No lexical errors found.";
        document.getElementById("errorStatus").textContent = "clean";
        return;
    }

    document.getElementById("errorStatus").textContent = `${errors.length} error`;

    let text = errors.map((e, i) => {
        return `${i + 1}. ${e.error}
Token: ${e.token}
Line: ${e.line}, Column: ${e.column}
Description: ${e.description}`;
    }).join("\n\n");

    document.getElementById("lexicalErrors").textContent = text;
}

updateHighlight();
loadPreviousPhaseInput();