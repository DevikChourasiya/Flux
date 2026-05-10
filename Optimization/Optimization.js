const input = document.getElementById("codeInput");
const highlightLayer = document.getElementById("highlightLayer");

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
        document.getElementById("analysisStatus").textContent = "Loaded from Intermediate Phase";
    } else if (preprocessedCode) {
        input.value = preprocessedCode;
        document.getElementById("analysisStatus").textContent = "Loaded preprocessed code";
    } else {
        document.getElementById("analysisStatus").textContent = "No previous phase data found";
    }

    updateHighlight();
}

function loadSample() {
    input.value = `int main() {
    int a = 10;
    int b = 20;
    int c = 5;
    int x = a + 0;
    int y = b * 1;
    int z = c * 0;
    int result = a + b * c;
    return 0;
}`;
    updateHighlight();
    document.getElementById("analysisStatus").textContent = "Sample Loaded";
}

function clearAll() {
    input.value = "";
    updateHighlight();

    document.getElementById("analysisStatus").textContent = "Cleared";
    document.getElementById("optimizedStatusCount").textContent = "0";

    document.getElementById("originalTacCount").textContent = "0";
    document.getElementById("optimizedTacCount").textContent = "0";
    document.getElementById("removedCount").textContent = "0";
    document.getElementById("optimizationPercent").textContent = "0%";

    document.getElementById("inputBadge").textContent = "0 TAC";
    document.getElementById("intermediateInputOutput").textContent = "Intermediate TAC will appear here...";

    document.getElementById("comparisonBadge").textContent = "0 rows";
    document.getElementById("comparisonTableBody").innerHTML =
        `<tr><td colspan="4">Comparison table will appear here...</td></tr>`;

    document.getElementById("constantOutput").textContent = "Constant optimization output will appear here...";
    document.getElementById("algebraicOutput").textContent = "Algebraic simplification output will appear here...";
    document.getElementById("cseOutput").textContent = "CSE output will appear here...";
    document.getElementById("deadCodeOutput").textContent = "Dead code and copy propagation output will appear here...";

    document.getElementById("optimizedTacBadge").textContent = "0 TAC";
    document.getElementById("optimizedTacOutput").textContent = "Optimized TAC will appear here...";

    document.getElementById("quadBadge").textContent = "0 rows";
    document.getElementById("optimizedQuadBody").innerHTML =
        `<tr><td colspan="5">Optimized quadruples will appear here...</td></tr>`;

    document.getElementById("optimizationOutputMessage").textContent =
        "Code Optimization improves intermediate code before final Code Generation.";

    document.getElementById("finalResultBox").textContent =
        "Run code optimization to see final result.";
}

function getTACFromStorage() {
    const storedTac = JSON.parse(localStorage.getItem("flux_intermediate_tac") || "[]");
    const storedQuadruples = JSON.parse(localStorage.getItem("flux_intermediate_quadruples") || "[]");

    let tacLines = [];

    if (storedTac.length > 0) {
        storedTac.forEach(group => {
            if (Array.isArray(group.tac)) {
                group.tac.forEach(line => tacLines.push(line));
            }
        });
    }

    if (tacLines.length === 0 && storedQuadruples.length > 0) {
        storedQuadruples.forEach(q => {
            if (q.op === "=") {
                tacLines.push(`${q.result} = ${q.arg1}`);
            } else {
                tacLines.push(`${q.result} = ${q.arg1} ${q.op} ${q.arg2}`);
            }
        });
    }

    if (tacLines.length === 0) {
        tacLines = generateSimpleTACFromSource(input.value);
    }

    return tacLines;
}

function generateSimpleTACFromSource(code) {
    let cleanCode = code
        .replace(/\/\/.*$/gm, "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .split("\n")
        .filter(line => !line.trim().startsWith("#"))
        .join("\n");

    let lines = cleanCode.split("\n");
    let tac = [];

    lines.forEach(line => {
        let trimmed = line.trim();

        if (trimmed === "") return;
        if (trimmed.startsWith("return")) return;
        if (trimmed.startsWith("if")) return;
        if (trimmed.startsWith("for")) return;
        if (trimmed.startsWith("while")) return;

        let declarationAssignment = trimmed.match(/^(int|float|double|char)\s+([a-zA-Z_]\w*)\s*=\s*([^;]+);$/);
        let normalAssignment = trimmed.match(/^([a-zA-Z_]\w*)\s*=\s*([^;]+);$/);

        if (declarationAssignment) {
            tac.push(`${declarationAssignment[2]} = ${declarationAssignment[3].trim()}`);
        } else if (normalAssignment) {
            tac.push(`${normalAssignment[1]} = ${normalAssignment[2].trim()}`);
        }
    });

    return tac;
}

function parseTAC(line) {
    let parts = line.split("=");

    if (parts.length < 2) return null;

    let result = parts[0].trim();
    let rhs = parts.slice(1).join("=").trim();

    let binary = rhs.match(/^([a-zA-Z_]\w*|\d+\.\d+|\d+)\s*([+\-*\/])\s*([a-zA-Z_]\w*|\d+\.\d+|\d+)$/);

    if (binary) {
        return {
            type: "binary",
            result,
            arg1: binary[1],
            op: binary[2],
            arg2: binary[3]
        };
    }

    return {
        type: "assign",
        result,
        arg1: rhs,
        op: "=",
        arg2: "-"
    };
}

function isNumber(value) {
    return /^-?\d+(\.\d+)?$/.test(value);
}

function calculate(a, op, b) {
    a = Number(a);
    b = Number(b);

    if (op === "+") return a + b;
    if (op === "-") return a - b;
    if (op === "*") return a * b;
    if (op === "/") return b !== 0 ? a / b : null;

    return null;
}

function optimizeTAC(tacLines) {
    let constants = {};
    let expressionMap = {};
    let comparisonRows = [];
    let constantLogs = [];
    let algebraicLogs = [];
    let cseLogs = [];
    let deadLogs = [];

    let firstPass = [];

    tacLines.forEach((line, index) => {
        let parsed = parseTAC(line);
        let original = line;
        let optimized = line;
        let technique = "No change";

        if (!parsed) return;

        if (parsed.type === "assign") {
            let value = parsed.arg1;

            if (constants[value] !== undefined) {
                value = constants[value];
                optimized = `${parsed.result} = ${value}`;
                technique = "Constant Propagation";
                constantLogs.push(`${original}  →  ${optimized}`);
            }

            if (isNumber(value)) {
                constants[parsed.result] = value;
            } else {
                delete constants[parsed.result];
            }

            firstPass.push(optimized);

            comparisonRows.push({
                original,
                technique,
                optimized
            });

            return;
        }

        let arg1 = constants[parsed.arg1] !== undefined ? constants[parsed.arg1] : parsed.arg1;
        let arg2 = constants[parsed.arg2] !== undefined ? constants[parsed.arg2] : parsed.arg2;

        if (arg1 !== parsed.arg1 || arg2 !== parsed.arg2) {
            optimized = `${parsed.result} = ${arg1} ${parsed.op} ${arg2}`;
            technique = "Constant Propagation";
            constantLogs.push(`${original}  →  ${optimized}`);
        }

        if (isNumber(arg1) && isNumber(arg2)) {
            let folded = calculate(arg1, parsed.op, arg2);

            if (folded !== null) {
                optimized = `${parsed.result} = ${folded}`;
                constants[parsed.result] = String(folded);
                technique = technique === "Constant Propagation"
                    ? "Constant Propagation + Folding"
                    : "Constant Folding";
                constantLogs.push(`${original}  →  ${optimized}`);
            }
        } else {
            let algebraic = applyAlgebraic(parsed.result, arg1, parsed.op, arg2);

            if (algebraic !== null) {
                optimized = algebraic;
                technique = technique === "Constant Propagation"
                    ? "Constant Propagation + Algebraic Simplification"
                    : "Algebraic Simplification";
                algebraicLogs.push(`${original}  →  ${optimized}`);
            } else {
                let exprKey = `${arg1} ${parsed.op} ${arg2}`;

                if ((parsed.op === "+" || parsed.op === "*") && String(arg1) > String(arg2)) {
                    exprKey = `${arg2} ${parsed.op} ${arg1}`;
                }

                if (expressionMap[exprKey]) {
                    optimized = `${parsed.result} = ${expressionMap[exprKey]}`;
                    technique = "Common Subexpression Elimination";
                    cseLogs.push(`${original}  →  ${optimized}`);
                } else {
                    expressionMap[exprKey] = parsed.result;
                    optimized = `${parsed.result} = ${arg1} ${parsed.op} ${arg2}`;
                }
            }

            delete constants[parsed.result];
        }

        firstPass.push(optimized);

        comparisonRows.push({
            original,
            technique,
            optimized
        });
    });

    let copyMap = {};
    let secondPass = [];

    firstPass.forEach(line => {
        let parsed = parseTAC(line);

        if (!parsed) return;

        if (parsed.type === "assign" && /^[a-zA-Z_]\w*$/.test(parsed.arg1)) {
            copyMap[parsed.result] = copyMap[parsed.arg1] || parsed.arg1;

            let newLine = `${parsed.result} = ${copyMap[parsed.result]}`;

            if (newLine !== line) {
                deadLogs.push(`${line}  →  ${newLine}`);
            }

            secondPass.push(newLine);
        } else if (parsed.type === "binary") {
            let a1 = copyMap[parsed.arg1] || parsed.arg1;
            let a2 = copyMap[parsed.arg2] || parsed.arg2;
            secondPass.push(`${parsed.result} = ${a1} ${parsed.op} ${a2}`);
            delete copyMap[parsed.result];
        } else {
            secondPass.push(line);
        }
    });

    let used = new Set();

    secondPass.forEach(line => {
        let parsed = parseTAC(line);

        if (!parsed) return;

        if (parsed.type === "binary") {
            if (!isNumber(parsed.arg1)) used.add(parsed.arg1);
            if (!isNumber(parsed.arg2)) used.add(parsed.arg2);
        } else {
            if (!isNumber(parsed.arg1)) used.add(parsed.arg1);
        }
    });

    let optimizedFinal = [];

    secondPass.forEach(line => {
        let parsed = parseTAC(line);

        if (!parsed) return;

        if (parsed.result.startsWith("t") && !used.has(parsed.result)) {
            deadLogs.push(`Removed dead code: ${line}`);
            return;
        }

        optimizedFinal.push(line);
    });

    if (constantLogs.length === 0) constantLogs.push("No constant folding or propagation applied.");
    if (algebraicLogs.length === 0) algebraicLogs.push("No algebraic simplification applied.");
    if (cseLogs.length === 0) cseLogs.push("No common subexpression found.");
    if (deadLogs.length === 0) deadLogs.push("No dead code or copy propagation changes.");

    return {
        originalTac: tacLines,
        optimizedTac: optimizedFinal,
        comparisonRows,
        constantLogs,
        algebraicLogs,
        cseLogs,
        deadLogs
    };
}

function applyAlgebraic(result, arg1, op, arg2) {
    if (op === "+" && arg2 === "0") return `${result} = ${arg1}`;
    if (op === "+" && arg1 === "0") return `${result} = ${arg2}`;
    if (op === "-" && arg2 === "0") return `${result} = ${arg1}`;
    if (op === "*" && arg2 === "1") return `${result} = ${arg1}`;
    if (op === "*" && arg1 === "1") return `${result} = ${arg2}`;
    if (op === "*" && (arg1 === "0" || arg2 === "0")) return `${result} = 0`;
    if (op === "/" && arg2 === "1") return `${result} = ${arg1}`;

    return null;
}

function tacToQuadruples(tacLines) {
    let rows = [];

    tacLines.forEach(line => {
        let parsed = parseTAC(line);

        if (!parsed) return;

        rows.push({
            op: parsed.op,
            arg1: parsed.arg1,
            arg2: parsed.arg2,
            result: parsed.result
        });
    });

    return rows;
}

function runOptimization() {
    let tacLines = getTACFromStorage();

    if (tacLines.length === 0) {
        showNoTACFound();
        return;
    }

    let result = optimizeTAC(tacLines);
    let optimizedQuadruples = tacToQuadruples(result.optimizedTac);

    renderIntermediateInput(result.originalTac);
    renderComparisonTable(result.comparisonRows);
    renderLogs(result);
    renderOptimizedTAC(result.optimizedTac);
    renderOptimizedQuadruples(optimizedQuadruples);
    updateStats(result.originalTac.length, result.optimizedTac.length);

    localStorage.setItem("flux_optimized_tac", JSON.stringify(result.optimizedTac));
    localStorage.setItem("flux_optimized_quadruples", JSON.stringify(optimizedQuadruples));

    document.getElementById("analysisStatus").textContent = "Done";
    document.getElementById("optimizedStatusCount").textContent = result.optimizedTac.length;

    document.getElementById("optimizationOutputMessage").innerHTML =
        `Code optimization completed successfully. <span class="ok-text">${result.originalTac.length - result.optimizedTac.length} instruction(s)</span> reduced.`;

    document.getElementById("finalResultBox").innerHTML =
        `<span class="ok-text">Accepted:</span> Optimized intermediate code generated successfully.`;
}

function showNoTACFound() {
    document.getElementById("analysisStatus").textContent = "No TAC";

    document.getElementById("optimizationOutputMessage").innerHTML =
        `<span class="error-text">No intermediate code found.</span> Run Intermediate Code phase first.`;

    document.getElementById("finalResultBox").innerHTML =
        `<span class="error-text">Rejected:</span> Intermediate TAC is required before optimization.`;
}

function renderIntermediateInput(tacLines) {
    document.getElementById("inputBadge").textContent = `${tacLines.length} TAC`;

    document.getElementById("intermediateInputOutput").textContent =
        tacLines.map((line, index) => `${index + 1}. ${line}`).join("\n");
}

function renderComparisonTable(rows) {
    if (rows.length === 0) {
        document.getElementById("comparisonTableBody").innerHTML =
            `<tr><td colspan="4">No comparison available.</td></tr>`;
        return;
    }

    document.getElementById("comparisonBadge").textContent = `${rows.length} rows`;

    let html = rows.map((row, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><span class="tac-code">${escapeHTML(row.original)}</span></td>
            <td>${escapeHTML(row.technique)}</td>
            <td><span class="optimized-code">${escapeHTML(row.optimized)}</span></td>
        </tr>
    `).join("");

    document.getElementById("comparisonTableBody").innerHTML = html;
}

function renderLogs(result) {
    document.getElementById("constantOutput").textContent = result.constantLogs.join("\n");
    document.getElementById("algebraicOutput").textContent = result.algebraicLogs.join("\n");
    document.getElementById("cseOutput").textContent = result.cseLogs.join("\n");
    document.getElementById("deadCodeOutput").textContent = result.deadLogs.join("\n");
}

function renderOptimizedTAC(tacLines) {
    document.getElementById("optimizedTacBadge").textContent = `${tacLines.length} TAC`;

    if (tacLines.length === 0) {
        document.getElementById("optimizedTacOutput").textContent = "No optimized TAC generated.";
        return;
    }

    document.getElementById("optimizedTacOutput").textContent =
        tacLines.map((line, index) => `${index + 1}. ${line}`).join("\n");
}

function renderOptimizedQuadruples(rows) {
    document.getElementById("quadBadge").textContent = `${rows.length} rows`;

    if (rows.length === 0) {
        document.getElementById("optimizedQuadBody").innerHTML =
            `<tr><td colspan="5">No optimized quadruples generated.</td></tr>`;
        return;
    }

    let html = rows.map((row, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><span class="operator">${escapeHTML(row.op)}</span></td>
            <td>${escapeHTML(row.arg1)}</td>
            <td>${escapeHTML(row.arg2)}</td>
            <td><span class="identifier">${escapeHTML(row.result)}</span></td>
        </tr>
    `).join("");

    document.getElementById("optimizedQuadBody").innerHTML = html;
}

function updateStats(originalCount, optimizedCount) {
    let removed = originalCount - optimizedCount;
    let percent = originalCount > 0 ? ((removed / originalCount) * 100).toFixed(1) : 0;

    document.getElementById("originalTacCount").textContent = originalCount;
    document.getElementById("optimizedTacCount").textContent = optimizedCount;
    document.getElementById("removedCount").textContent = removed;
    document.getElementById("optimizationPercent").textContent = `${percent}%`;
}

updateHighlight();
loadPreviousPhaseInput();