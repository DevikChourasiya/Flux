const input = document.getElementById("codeInput");
const highlightLayer = document.getElementById("highlightLayer");

const dataTypes = ["int", "float", "double", "char", "void"];
const knownFunctions = ["printf", "scanf", "main"];

function escapeHTML(text) {
    return String(text)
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
    updateHighlight();
});

input.addEventListener("scroll", syncScroll);

function loadPreviousPhaseInput() {
    const previousCode = localStorage.getItem("flux_source_code");
    const preprocessedCode = localStorage.getItem("flux_preprocessed_code");

    if (previousCode) {
        input.value = previousCode;
        document.getElementById("analysisStatus").textContent = "Loaded from previous phase";
    } else if (preprocessedCode) {
        input.value = preprocessedCode;
        document.getElementById("analysisStatus").textContent = "Loaded preprocessed code";
    } else {
        document.getElementById("analysisStatus").textContent = "No previous phase data found";
    }

    updateHighlight();
}

function loadSample() {
    input.value = `#include <stdio.h>

int square(int n) {
    return n * n;
}

int main() {
    int a = 10;
    int b = 20;
    int c = 5;
    int result = 0;

    result = a + b * c;

    if (result < 100) {
        result = result + square(c);
    }

    printf("%d", result);
    return 0;
}`;
    updateHighlight();
    document.getElementById("analysisStatus").textContent = "Sample Loaded";
}

function clearAll() {
    input.value = "";
    updateHighlight();

    document.getElementById("analysisStatus").textContent = "Cleared";
    document.getElementById("statusErrorCount").textContent = "0";

    document.getElementById("totalSymbols").textContent = "0";
    document.getElementById("typeChecks").textContent = "0";
    document.getElementById("scopeChecks").textContent = "0";
    document.getElementById("semanticErrorCount").textContent = "0";
    document.getElementById("semanticErrorCount").className = "green-number";

    document.getElementById("symbolBadge").textContent = "0 symbols";
    document.getElementById("symbolTableBody").innerHTML =
        `<tr><td colspan="6">Symbol table will appear here...</td></tr>`;

    document.getElementById("declarationOutput").textContent = "Declaration checking output will appear here...";
    document.getElementById("typeOutput").textContent = "Type checking output will appear here...";
    document.getElementById("scopeOutput").textContent = "Scope checking output will appear here...";
    document.getElementById("assignmentOutput").textContent = "Assignment compatibility output will appear here...";
    document.getElementById("functionOutput").textContent = "Function call checking output will appear here...";
    document.getElementById("semanticErrors").textContent = "No semantic errors found.";

    document.getElementById("diagnosticsBody").innerHTML = `
        <tr>
            <td>Declaration checking</td>
            <td><span class="diag-badge pending">Pending</span></td>
        </tr>
        <tr>
            <td>Undeclared variables</td>
            <td><span class="diag-badge pending">Pending</span></td>
        </tr>
        <tr>
            <td>Type compatibility</td>
            <td><span class="diag-badge pending">Pending</span></td>
        </tr>
        <tr>
            <td>Scope checking</td>
            <td><span class="diag-badge pending">Pending</span></td>
        </tr>
    `;

    document.getElementById("finalResultBox").textContent = "Run semantic analysis to see final result.";
}

function removeCommentsAndPreprocessor(code) {
    return code
        .replace(/\/\/.*$/gm, "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .split("\n")
        .filter(line => !line.trim().startsWith("#"))
        .join("\n");
}

function inferLiteralType(value) {
    value = value.trim();

    if (/^'.'$/.test(value)) return "char";
    if (/^"[^"]*"$/.test(value)) return "string";
    if (/^\d+\.\d+$/.test(value)) return "float";
    if (/^\d+$/.test(value)) return "int";

    return "unknown";
}

function normalizeType(type) {
    if (type === "double") return "float";
    return type;
}

function isCompatible(leftType, rightType) {
    leftType = normalizeType(leftType);
    rightType = normalizeType(rightType);

    if (rightType === "unknown") return true;
    if (leftType === rightType) return true;

    if (leftType === "float" && rightType === "int") return true;
    if (leftType === "int" && rightType === "float") return "warning";

    return false;
}

function analyzeSemantic(code) {
    const cleanCode = removeCommentsAndPreprocessor(code);
    const lines = cleanCode.split("\n");

    let symbols = [];
    let symbolMap = {};
    let errors = [];
    let warnings = [];

    let declarationLogs = [];
    let typeLogs = [];
    let scopeLogs = [];
    let assignmentLogs = [];
    let functionLogs = [];

    let scopeStack = ["global"];
    let currentScope = "global";
    let typeCheckCount = 0;
    let scopeCheckCount = 0;

    function addError(type, message, line) {
        errors.push({ type, message, line });
    }

    function addWarning(type, message, line) {
        warnings.push({ type, message, line });
    }

    function addSymbol(name, dataType, category, scope, line) {
        let key = scope + "::" + name;

        if (symbolMap[key]) {
            addError("Redeclaration Error", `${name} is already declared in ${scope} scope`, line);
            declarationLogs.push(`Line ${line}: Redeclaration error → ${name}`);
            return;
        }

        symbolMap[key] = {
            name,
            dataType,
            category,
            scope,
            line,
            status: "Declared"
        };

        symbols.push(symbolMap[key]);
        declarationLogs.push(`Line ${line}: ${dataType} ${name} declared as ${category} in ${scope} scope`);
    }

    function lookupSymbol(name) {
        let localKey = currentScope + "::" + name;
        let globalKey = "global::" + name;

        if (symbolMap[localKey]) return symbolMap[localKey];
        if (symbolMap[globalKey]) return symbolMap[globalKey];

        return null;
    }

    function inferExpressionType(expr, lineNo) {
        expr = expr.trim();

        let literalType = inferLiteralType(expr);
        if (literalType !== "unknown") {
            return literalType;
        }

        let functionCall = expr.match(/^([a-zA-Z_]\w*)\s*\((.*)\)$/);
        if (functionCall) {
            let functionName = functionCall[1];

            if (knownFunctions.includes(functionName) || lookupSymbol(functionName)) {
                functionLogs.push(`Line ${lineNo}: Function call ${functionName}() is valid`);
                return functionName === "printf" || functionName === "scanf" ? "int" : "int";
            }

            addError("Function Error", `Function ${functionName}() is not declared`, lineNo);
            functionLogs.push(`Line ${lineNo}: Function error → ${functionName}() not declared`);
            return "unknown";
        }

        let identifiers = expr.match(/\b[a-zA-Z_]\w*\b/g) || [];
        let finalType = "unknown";

        identifiers.forEach(id => {
            if (dataTypes.includes(id) || knownFunctions.includes(id)) return;

            let symbol = lookupSymbol(id);

            scopeCheckCount++;

            if (!symbol) {
                addError("Undeclared Identifier", `${id} is used before declaration`, lineNo);
                scopeLogs.push(`Line ${lineNo}: ${id} not found in accessible scope`);
            } else {
                scopeLogs.push(`Line ${lineNo}: ${id} found in ${symbol.scope} scope`);

                if (finalType === "unknown") {
                    finalType = symbol.dataType;
                } else {
                    let compatibility = isCompatible(finalType, symbol.dataType);

                    if (compatibility === false) {
                        addWarning("Mixed Type Expression", `Expression contains mixed types ${finalType} and ${symbol.dataType}`, lineNo);
                    }

                    if (normalizeType(symbol.dataType) === "float") {
                        finalType = "float";
                    }
                }
            }
        });

        if (/\d+\.\d+/.test(expr)) {
            finalType = "float";
        } else if (finalType === "unknown" && /\d+/.test(expr)) {
            finalType = "int";
        }

        return finalType;
    }

    lines.forEach((line, index) => {
        let lineNo = index + 1;
        let trimmed = line.trim();

        if (trimmed === "") return;

        if (trimmed.includes("{")) {
            if (!trimmed.match(/\b(int|float|double|char|void)\s+[a-zA-Z_]\w*\s*\(/)) {
                scopeStack.push("block_" + lineNo);
                currentScope = scopeStack[scopeStack.length - 1];
            }
        }

        if (trimmed.includes("}")) {
            if (scopeStack.length > 1) {
                scopeStack.pop();
                currentScope = scopeStack[scopeStack.length - 1];
            }
        }

        let functionDecl = trimmed.match(/\b(int|float|double|char|void)\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)/);

        if (functionDecl) {
            let returnType = functionDecl[1];
            let functionName = functionDecl[2];
            let params = functionDecl[3].trim();

            addSymbol(functionName, returnType, "Function", "global", lineNo);

            if (!knownFunctions.includes(functionName)) {
                knownFunctions.push(functionName);
            }

            currentScope = functionName;
            scopeStack.push(functionName);

            if (params && params !== "void") {
                let paramParts = params.split(",");

                paramParts.forEach(param => {
                    let p = param.trim().match(/\b(int|float|double|char)\s+([a-zA-Z_]\w*)/);

                    if (p) {
                        addSymbol(p[2], p[1], "Parameter", functionName, lineNo);
                    }
                });
            }

            return;
        }

        let declarationRegex = /\b(int|float|double|char)\s+([a-zA-Z_]\w*)\s*(=\s*([^;]+))?;/g;
        let declMatch;

        while ((declMatch = declarationRegex.exec(trimmed)) !== null) {
            let dataType = declMatch[1];
            let name = declMatch[2];
            let assignedValue = declMatch[4];

            addSymbol(name, dataType, "Variable", currentScope, lineNo);

            if (assignedValue) {
                typeCheckCount++;

                let rightType = inferExpressionType(assignedValue, lineNo);
                let compatibility = isCompatible(dataType, rightType);

                if (compatibility === true) {
                    typeLogs.push(`Line ${lineNo}: ${name} initialization is type compatible (${dataType} ← ${rightType})`);
                    assignmentLogs.push(`Line ${lineNo}: ${name} = ${assignedValue.trim()} is valid`);
                } else if (compatibility === "warning") {
                    addWarning("Type Warning", `Possible data loss assigning ${rightType} to ${dataType}`, lineNo);
                    typeLogs.push(`Line ${lineNo}: Warning → possible data loss (${dataType} ← ${rightType})`);
                    assignmentLogs.push(`Line ${lineNo}: ${name} = ${assignedValue.trim()} has warning`);
                } else {
                    addError("Type Mismatch", `Cannot assign ${rightType} value to ${dataType} variable ${name}`, lineNo);
                    typeLogs.push(`Line ${lineNo}: Type mismatch (${dataType} ← ${rightType})`);
                    assignmentLogs.push(`Line ${lineNo}: Invalid assignment to ${name}`);
                }
            }

            return;
        }

        let assignmentMatch = trimmed.match(/^([a-zA-Z_]\w*)\s*=\s*([^;]+);$/);

        if (assignmentMatch) {
            let leftName = assignmentMatch[1];
            let rightExpr = assignmentMatch[2];

            let leftSymbol = lookupSymbol(leftName);
            scopeCheckCount++;
            typeCheckCount++;

            if (!leftSymbol) {
                addError("Undeclared Identifier", `${leftName} is assigned before declaration`, lineNo);
                scopeLogs.push(`Line ${lineNo}: ${leftName} not declared`);
                assignmentLogs.push(`Line ${lineNo}: Invalid assignment because ${leftName} is undeclared`);
                return;
            }

            let rightType = inferExpressionType(rightExpr, lineNo);
            let compatibility = isCompatible(leftSymbol.dataType, rightType);

            if (compatibility === true) {
                typeLogs.push(`Line ${lineNo}: Assignment type compatible (${leftSymbol.dataType} ← ${rightType})`);
                assignmentLogs.push(`Line ${lineNo}: ${leftName} = ${rightExpr.trim()} is valid`);
            } else if (compatibility === "warning") {
                addWarning("Type Warning", `Possible data loss assigning ${rightType} to ${leftSymbol.dataType}`, lineNo);
                typeLogs.push(`Line ${lineNo}: Warning → possible data loss (${leftSymbol.dataType} ← ${rightType})`);
                assignmentLogs.push(`Line ${lineNo}: ${leftName} = ${rightExpr.trim()} has warning`);
            } else {
                addError("Type Mismatch", `Cannot assign ${rightType} value to ${leftSymbol.dataType} variable ${leftName}`, lineNo);
                typeLogs.push(`Line ${lineNo}: Type mismatch (${leftSymbol.dataType} ← ${rightType})`);
                assignmentLogs.push(`Line ${lineNo}: Invalid assignment to ${leftName}`);
            }

            return;
        }

        let callMatch = trimmed.match(/^([a-zA-Z_]\w*)\s*\((.*)\)\s*;/);

        if (callMatch) {
            let functionName = callMatch[1];

            if (knownFunctions.includes(functionName) || lookupSymbol(functionName)) {
                functionLogs.push(`Line ${lineNo}: Function call ${functionName}() is valid`);
            } else {
                addError("Function Error", `Function ${functionName}() is not declared`, lineNo);
                functionLogs.push(`Line ${lineNo}: Function error → ${functionName}() not declared`);
            }
        }
    });

    if (declarationLogs.length === 0) declarationLogs.push("No declarations found.");
    if (typeLogs.length === 0) typeLogs.push("No type expressions checked.");
    if (scopeLogs.length === 0) scopeLogs.push("No scope references checked.");
    if (assignmentLogs.length === 0) assignmentLogs.push("No assignments checked.");
    if (functionLogs.length === 0) functionLogs.push("No function calls checked.");

    return {
        symbols,
        errors,
        warnings,
        declarationLogs,
        typeLogs,
        scopeLogs,
        assignmentLogs,
        functionLogs,
        typeCheckCount,
        scopeCheckCount
    };
}

function runSemanticAnalysis() {
    let code = input.value;
    let result = analyzeSemantic(code);

    renderSymbolTable(result.symbols);
    renderOutputs(result);

    document.getElementById("analysisStatus").textContent = "Done";
    document.getElementById("statusErrorCount").textContent = result.errors.length;

    localStorage.setItem("flux_semantic_symbols", JSON.stringify(result.symbols));
    localStorage.setItem("flux_semantic_errors", JSON.stringify(result.errors));
}

function renderSymbolTable(symbols) {
    document.getElementById("symbolBadge").textContent = `${symbols.length} symbols`;
    document.getElementById("totalSymbols").textContent = symbols.length;

    if (symbols.length === 0) {
        document.getElementById("symbolTableBody").innerHTML =
            `<tr><td colspan="6">No symbols found.</td></tr>`;
        return;
    }

    let rows = symbols.map(symbol => `
        <tr>
            <td>${escapeHTML(symbol.name)}</td>
            <td>${escapeHTML(symbol.dataType)}</td>
            <td>${escapeHTML(symbol.category)}</td>
            <td>${escapeHTML(symbol.scope)}</td>
            <td>${symbol.line}</td>
            <td><span class="ok-text">${escapeHTML(symbol.status)}</span></td>
        </tr>
    `).join("");

    document.getElementById("symbolTableBody").innerHTML = rows;
}

function renderOutputs(result) {
    let totalIssues = result.errors.length + result.warnings.length;

    document.getElementById("typeChecks").textContent = result.typeCheckCount;
    document.getElementById("scopeChecks").textContent = result.scopeCheckCount;
    document.getElementById("semanticErrorCount").textContent = result.errors.length;
    document.getElementById("semanticErrorCount").className =
        result.errors.length > 0 ? "red-number" : "green-number";

    document.getElementById("declarationOutput").textContent = result.declarationLogs.join("\n");
    document.getElementById("typeOutput").textContent = result.typeLogs.join("\n");
    document.getElementById("scopeOutput").textContent = result.scopeLogs.join("\n");
    document.getElementById("assignmentOutput").textContent = result.assignmentLogs.join("\n");
    document.getElementById("functionOutput").textContent = result.functionLogs.join("\n");

    updateBadge("declarationBadge", hasErrorType(result.errors, "Redeclaration Error"));
    updateBadge("typeBadge", hasErrorType(result.errors, "Type Mismatch") || hasWarning(result.warnings));
    updateBadge("scopeBadge", hasErrorType(result.errors, "Undeclared Identifier"));
    updateBadge("assignmentBadge", hasErrorType(result.errors, "Type Mismatch") || hasErrorType(result.errors, "Undeclared Identifier"));
    updateBadge("functionBadge", hasErrorType(result.errors, "Function Error"));
    updateBadge("errorBadge", result.errors.length > 0);

    if (totalIssues === 0) {
        document.getElementById("semanticErrors").textContent = "No semantic errors found.";
    } else {
        let output = "";

        if (result.errors.length > 0) {
            output += "SEMANTIC ERRORS:\n";
            output += result.errors.map((e, i) =>
                `${i + 1}. ${e.type}\nLine: ${e.line}\nDescription: ${e.message}`
            ).join("\n\n");
        }

        if (result.warnings.length > 0) {
            output += result.errors.length > 0 ? "\n\nWARNINGS:\n" : "WARNINGS:\n";
            output += result.warnings.map((w, i) =>
                `${i + 1}. ${w.type}\nLine: ${w.line}\nDescription: ${w.message}`
            ).join("\n\n");
        }

        document.getElementById("semanticErrors").textContent = output;
    }

    renderDiagnostics(result);

    if (result.errors.length === 0) {
        document.getElementById("semanticOutputMessage").innerHTML =
            `Semantic analysis completed. <span class="ok-text">No semantic errors found.</span>`;

        document.getElementById("finalResultBox").innerHTML =
            `<span class="ok-text">Accepted:</span> The program is semantically valid.`;

    } else {
        document.getElementById("semanticOutputMessage").innerHTML =
            `Semantic analysis completed. <span class="error-text">${result.errors.length} semantic error(s) found.</span>`;

        document.getElementById("finalResultBox").innerHTML =
            `<span class="error-text">Rejected:</span> The program contains semantic errors.`;
    }
}

function renderDiagnostics(result) {
    const declarationFailed = hasErrorType(result.errors, "Redeclaration Error");
    const undeclaredFailed = hasErrorType(result.errors, "Undeclared Identifier");
    const typeFailed = hasErrorType(result.errors, "Type Mismatch");
    const typeWarning = hasWarning(result.warnings);
    const scopeFailed = hasErrorType(result.errors, "Undeclared Identifier");

    function badge(status) {
        if (status === "passed") {
            return `<span class="diag-badge passed">Passed</span>`;
        }

        if (status === "failed") {
            return `<span class="diag-badge failed">Failed</span>`;
        }

        if (status === "warning") {
            return `<span class="diag-badge warning">Warning</span>`;
        }

        return `<span class="diag-badge pending">Pending</span>`;
    }

    document.getElementById("diagnosticsBody").innerHTML = `
        <tr>
            <td>Declaration checking</td>
            <td>${badge(declarationFailed ? "failed" : "passed")}</td>
        </tr>

        <tr>
            <td>Undeclared variables</td>
            <td>${badge(undeclaredFailed ? "failed" : "passed")}</td>
        </tr>

        <tr>
            <td>Type compatibility</td>
            <td>${badge(typeFailed ? "failed" : typeWarning ? "warning" : "passed")}</td>
        </tr>

        <tr>
            <td>Scope checking</td>
            <td>${badge(scopeFailed ? "failed" : "passed")}</td>
        </tr>
    `;
}

function hasErrorType(errors, type) {
    return errors.some(e => e.type === type);
}

function hasWarning(warnings) {
    return warnings.length > 0;
}

function updateBadge(id, hasIssue) {
    let badge = document.getElementById(id);

    if (hasIssue) {
        badge.textContent = "issue";
        badge.className = "status-badge red";
    } else {
        badge.textContent = "clean";
        badge.className = "status-badge green";
    }
}

updateHighlight();
loadPreviousPhaseInput();