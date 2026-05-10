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
        document.getElementById("analysisStatus").textContent = "Loaded from Semantic Phase";
    } else if (preprocessedCode) {
        input.value = preprocessedCode;
        document.getElementById("analysisStatus").textContent = "Loaded preprocessed code";
    } else {
        document.getElementById("analysisStatus").textContent = "No previous phase data found";
    }

    updateHighlight();
    loadSemanticSummary();
}

function loadSample() {
    input.value = `int main() {
    int a = 10;
    int b = 20;
    int c = 5;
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
    document.getElementById("statusTacCount").textContent = "0";

    document.getElementById("expressionCount").textContent = "0";
    document.getElementById("tacCount").textContent = "0";
    document.getElementById("tempCount").textContent = "0";
    document.getElementById("statusCount").textContent = "OK";
    document.getElementById("statusCount").className = "green-number";

    document.getElementById("semanticSymbolCount").textContent = "0";
    document.getElementById("semanticErrorCount").textContent = "0";
    document.getElementById("generationStatus").textContent = "Waiting";

    document.getElementById("expressionBadge").textContent = "0 found";
    document.getElementById("expressionOutput").textContent = "Expression output will appear here...";

    document.getElementById("tacBadge").textContent = "0 ops";
    document.getElementById("tacTableBody").innerHTML =
        `<tr><td colspan="3">TAC will appear here...</td></tr>`;

    document.getElementById("quadBadge").textContent = "0 rows";
    document.getElementById("tripleBadge").textContent = "0 rows";

    document.getElementById("quadrupleBody").innerHTML =
        `<tr><td colspan="5">Quadruples will appear here...</td></tr>`;

    document.getElementById("tripleBody").innerHTML =
        `<tr><td colspan="4">Triples will appear here...</td></tr>`;

    document.getElementById("tempBadge").textContent = "0 temps";
    document.getElementById("tempOutput").textContent = "Temporary variables will appear here...";
    document.getElementById("dagOutput").textContent = "DAG view will appear here...";

    document.getElementById("finalResultBox").textContent =
        "Run intermediate code generation to see final result.";
}

function loadSemanticSummary() {
    const symbols = JSON.parse(localStorage.getItem("flux_semantic_symbols") || "[]");
    const errors = JSON.parse(localStorage.getItem("flux_semantic_errors") || "[]");

    document.getElementById("semanticSymbolCount").textContent = symbols.length;
    document.getElementById("semanticErrorCount").textContent = errors.length;

    if (errors.length > 0) {
        document.getElementById("generationStatus").textContent = "Blocked";
        document.getElementById("semanticStatusBadge").textContent = "blocked";
        document.getElementById("semanticStatusBadge").className = "status-badge red";
    } else {
        document.getElementById("generationStatus").textContent = "Ready";
        document.getElementById("semanticStatusBadge").textContent = "ready";
        document.getElementById("semanticStatusBadge").className = "status-badge green";
    }

    return { symbols, errors };
}

function removeCommentsAndPreprocessor(code) {
    return code
        .replace(/\/\/.*$/gm, "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .split("\n")
        .filter(line => !line.trim().startsWith("#"))
        .join("\n");
}

function extractExpressions(code) {
    const cleanCode = removeCommentsAndPreprocessor(code);
    const lines = cleanCode.split("\n");
    let expressions = [];

    lines.forEach((line, index) => {
        let trimmed = line.trim();

        if (trimmed === "") return;
        if (trimmed.startsWith("return")) return;
        if (trimmed.startsWith("if")) return;
        if (trimmed.startsWith("for")) return;
        if (trimmed.startsWith("while")) return;
        if (trimmed.includes("==")) return;

        let declarationAssignment = trimmed.match(/^(int|float|double|char)\s+([a-zA-Z_]\w*)\s*=\s*([^;]+);$/);
        let normalAssignment = trimmed.match(/^([a-zA-Z_]\w*)\s*=\s*([^;]+);$/);

        if (declarationAssignment) {
            expressions.push({
                line: index + 1,
                target: declarationAssignment[2],
                expression: declarationAssignment[3].trim(),
                original: trimmed
            });
        } else if (normalAssignment) {
            expressions.push({
                line: index + 1,
                target: normalAssignment[1],
                expression: normalAssignment[2].trim(),
                original: trimmed
            });
        }
    });

    return expressions;
}

function tokenizeExpression(expr) {
    return expr.match(/[a-zA-Z_]\w*|\d+\.\d+|\d+|[+\-*\/()]/g) || [];
}

function precedence(op) {
    if (op === "*" || op === "/") return 2;
    if (op === "+" || op === "-") return 1;
    return 0;
}

function infixToPostfix(tokens) {
    let output = [];
    let stack = [];

    tokens.forEach(token => {
        if (/^[a-zA-Z_]\w*$/.test(token) || /^\d+(\.\d+)?$/.test(token)) {
            output.push(token);
        } else if (token === "(") {
            stack.push(token);
        } else if (token === ")") {
            while (stack.length && stack[stack.length - 1] !== "(") {
                output.push(stack.pop());
            }
            stack.pop();
        } else if (["+", "-", "*", "/"].includes(token)) {
            while (
                stack.length &&
                stack[stack.length - 1] !== "(" &&
                precedence(stack[stack.length - 1]) >= precedence(token)
            ) {
                output.push(stack.pop());
            }
            stack.push(token);
        }
    });

    while (stack.length) {
        output.push(stack.pop());
    }

    return output;
}

function generateTACForExpression(target, expr) {
    let tokens = tokenizeExpression(expr);
    let postfix = infixToPostfix(tokens);
    let stack = [];

    let tac = [];
    let quadruples = [];
    let triples = [];
    let temps = [];

    let tempCounter = 1;

    postfix.forEach(token => {
        if (/^[a-zA-Z_]\w*$/.test(token) || /^\d+(\.\d+)?$/.test(token)) {
            stack.push(token);
        } else if (["+", "-", "*", "/"].includes(token)) {
            let arg2 = stack.pop();
            let arg1 = stack.pop();

            if (arg1 === undefined || arg2 === undefined) {
                return;
            }

            let temp = "t" + tempCounter++;

            tac.push(`${temp} = ${arg1} ${token} ${arg2}`);

            quadruples.push({
                op: token,
                arg1,
                arg2,
                result: temp
            });

            triples.push({
                op: token,
                arg1,
                arg2
            });

            temps.push(temp);
            stack.push(temp);
        }
    });

    let finalValue = stack.pop();

    if (finalValue !== undefined) {
        tac.push(`${target} = ${finalValue}`);

        quadruples.push({
            op: "=",
            arg1: finalValue,
            arg2: "-",
            result: target
        });

        triples.push({
            op: "=",
            arg1: finalValue,
            arg2: "-"
        });
    }

    return {
        tac,
        quadruples,
        triples,
        temps,
        tokens,
        postfix
    };
}

function runIntermediateCode() {
    let semantic = loadSemanticSummary();

    if (semantic.errors.length > 0) {
        blockGeneration(semantic.errors.length);
        return;
    }

    let code = input.value;
    let expressions = extractExpressions(code);

    if (expressions.length === 0) {
        showNoExpressionFound();
        return;
    }

    let allTAC = [];
    let allQuadruples = [];
    let allTriples = [];
    let allTemps = [];

    expressions.forEach(exprObj => {
        let generated = generateTACForExpression(exprObj.target, exprObj.expression);

        allTAC.push({
            source: exprObj,
            tac: generated.tac
        });

        generated.quadruples.forEach(q => {
            allQuadruples.push({
                line: exprObj.line,
                source: `${exprObj.target} = ${exprObj.expression}`,
                ...q
            });
        });

        generated.triples.forEach(t => {
            allTriples.push({
                line: exprObj.line,
                source: `${exprObj.target} = ${exprObj.expression}`,
                ...t
            });
        });

        generated.temps.forEach(t => allTemps.push(t));
    });

    renderExpressions(expressions);
    renderTAC(allTAC);
    renderQuadruples(allQuadruples);
    renderTriples(allTriples);
    renderTemps(allTemps);
    renderDAG(expressions);

    document.getElementById("expressionCount").textContent = expressions.length;
    document.getElementById("tacCount").textContent = allQuadruples.length;
    document.getElementById("tempCount").textContent = allTemps.length;
    document.getElementById("statusTacCount").textContent = allQuadruples.length;

    document.getElementById("statusCount").textContent = "OK";
    document.getElementById("statusCount").className = "green-number";

    document.getElementById("expressionBadge").textContent = `${expressions.length} found`;
    document.getElementById("tacBadge").textContent = `${allQuadruples.length} ops`;
    document.getElementById("quadBadge").textContent = `${allQuadruples.length} rows`;
    document.getElementById("tripleBadge").textContent = `${allTriples.length} rows`;
    document.getElementById("tempBadge").textContent = `${allTemps.length} temps`;

    document.getElementById("analysisStatus").textContent = "Done";
    document.getElementById("generationStatus").textContent = "Generated";

    document.getElementById("icgOutputMessage").innerHTML =
        `Intermediate code generated successfully. <span class="ok-text">${allQuadruples.length} TAC operation(s)</span> created.`;

    document.getElementById("finalResultBox").innerHTML =
        `<span class="ok-text">Accepted:</span> Intermediate code generated successfully.`;

    localStorage.setItem("flux_intermediate_tac", JSON.stringify(allTAC));
    localStorage.setItem("flux_intermediate_quadruples", JSON.stringify(allQuadruples));
    localStorage.setItem("flux_intermediate_triples", JSON.stringify(allTriples));
}

function blockGeneration(errorCount) {
    document.getElementById("analysisStatus").textContent = "Blocked";
    document.getElementById("statusCount").textContent = "ERR";
    document.getElementById("statusCount").className = "red-number";

    document.getElementById("icgOutputMessage").innerHTML =
        `<span class="error-text">Intermediate code generation blocked.</span> Semantic errors exist.`;

    document.getElementById("expressionOutput").textContent =
        `Cannot extract expressions safely because ${errorCount} semantic error(s) exist.`;

    document.getElementById("tacTableBody").innerHTML =
        `<tr><td colspan="3">TAC generation blocked due to semantic errors.</td></tr>`;

    document.getElementById("quadrupleBody").innerHTML =
        `<tr><td colspan="5">Generation blocked due to semantic errors.</td></tr>`;

    document.getElementById("tripleBody").innerHTML =
        `<tr><td colspan="4">Generation blocked due to semantic errors.</td></tr>`;

    document.getElementById("tempOutput").textContent =
        "No temporary variables generated.";

    document.getElementById("dagOutput").textContent =
        "DAG generation blocked.";

    document.getElementById("finalResultBox").innerHTML =
        `<span class="error-text">Rejected:</span> Fix semantic errors before intermediate code generation.`;
}

function showNoExpressionFound() {
    document.getElementById("analysisStatus").textContent = "No Expression";

    document.getElementById("expressionCount").textContent = "0";
    document.getElementById("tacCount").textContent = "0";
    document.getElementById("tempCount").textContent = "0";

    document.getElementById("expressionOutput").textContent =
        "No assignment expression found. Try: result = a + b * c;";

    document.getElementById("tacTableBody").innerHTML =
        `<tr><td colspan="3">No TAC generated.</td></tr>`;

    document.getElementById("quadrupleBody").innerHTML =
        `<tr><td colspan="5">No quadruples generated.</td></tr>`;

    document.getElementById("tripleBody").innerHTML =
        `<tr><td colspan="4">No triples generated.</td></tr>`;

    document.getElementById("tempOutput").textContent =
        "No temporary variables generated.";

    document.getElementById("dagOutput").textContent =
        "No DAG generated.";

    document.getElementById("finalResultBox").innerHTML =
        `<span class="warn-text">No expression found:</span> Intermediate code needs an assignment expression.`;
}

function renderExpressions(expressions) {
    let html = expressions.map(expr => `
Line ${expr.line}: <span class="expression-chip">${escapeHTML(expr.target)} = ${escapeHTML(expr.expression)}</span>
Original: ${escapeHTML(expr.original)}
`).join("\n");

    document.getElementById("expressionOutput").innerHTML = html;
}

function renderTAC(allTAC) {
    let rows = "";
    let step = 1;

    allTAC.forEach(group => {
        group.tac.forEach(codeLine => {
            rows += `
                <tr>
                    <td>${step}</td>
                    <td><span class="identifier">${escapeHTML(group.source.target + " = " + group.source.expression)}</span></td>
                    <td><span class="tac-code">${escapeHTML(codeLine)}</span></td>
                </tr>
            `;
            step++;
        });
    });

    if (rows === "") {
        document.getElementById("tacTableBody").innerHTML =
            `<tr><td colspan="3">No TAC generated.</td></tr>`;
    } else {
        document.getElementById("tacTableBody").innerHTML = rows;
    }
}

function renderQuadruples(rows) {
    if (rows.length === 0) {
        document.getElementById("quadrupleBody").innerHTML =
            `<tr><td colspan="5">No quadruples generated.</td></tr>`;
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

    document.getElementById("quadrupleBody").innerHTML = html;
}

function renderTriples(rows) {
    if (rows.length === 0) {
        document.getElementById("tripleBody").innerHTML =
            `<tr><td colspan="4">No triples generated.</td></tr>`;
        return;
    }

    let html = rows.map((row, index) => `
        <tr>
            <td>(${index})</td>
            <td><span class="operator">${escapeHTML(row.op)}</span></td>
            <td>${escapeHTML(row.arg1)}</td>
            <td>${escapeHTML(row.arg2)}</td>
        </tr>
    `).join("");

    document.getElementById("tripleBody").innerHTML = html;
}

function renderTemps(temps) {
    if (temps.length === 0) {
        document.getElementById("tempOutput").textContent =
            "No temporary variables generated.";
        return;
    }

    let uniqueTemps = [...new Set(temps)];

    document.getElementById("tempOutput").innerHTML =
        uniqueTemps.map((temp, index) =>
            `Temporary ${index + 1}: <span class="temp-var">${temp}</span>`
        ).join("<br>");
}

function renderDAG(expressions) {
    if (expressions.length === 0) {
        document.getElementById("dagOutput").textContent = "No DAG generated.";
        return;
    }

    let expr = expressions[0];
    let target = expr.target;
    let expression = expr.expression;
    let tokens = tokenizeExpression(expression);

    let dagHTML = "";

    if (
        tokens.length === 5 &&
        ["+", "-"].includes(tokens[1]) &&
        ["*", "/"].includes(tokens[3])
    ) {
        dagHTML = `
            <div class="dag-tree">

                <div class="dag-level">
                    <div class="dag-node dag-root">${escapeHTML(target)}</div>
                </div>

                <div class="dag-line vertical"></div>

                <div class="dag-level">
                    <div class="dag-node dag-operator">=</div>
                </div>

                <div class="dag-line vertical"></div>

                <div class="dag-level">
                    <div class="dag-node dag-operator">${escapeHTML(tokens[1])}</div>
                </div>

                <div class="dag-branch branch-two"></div>

                <div class="dag-level dag-two">
                    <div class="dag-node dag-leaf">${escapeHTML(tokens[0])}</div>

                    <div>
                        <div class="dag-node dag-operator">${escapeHTML(tokens[3])}</div>

                        <div class="dag-branch branch-two small"></div>

                        <div class="dag-level dag-two small-gap">
                            <div class="dag-node dag-leaf">${escapeHTML(tokens[2])}</div>
                            <div class="dag-node dag-leaf">${escapeHTML(tokens[4])}</div>
                        </div>
                    </div>
                </div>

                <div class="dag-note">
                    <span class="ok-text">Optimized representation:</span>
                    ${escapeHTML(tokens[3])} is evaluated first, then ${escapeHTML(tokens[1])}, and final value is assigned to ${escapeHTML(target)}.
                </div>

            </div>
        `;
    }

    else if (
        tokens.length === 5 &&
        ["*", "/"].includes(tokens[1]) &&
        ["+", "-"].includes(tokens[3])
    ) {
        dagHTML = `
            <div class="dag-tree">

                <div class="dag-level">
                    <div class="dag-node dag-root">${escapeHTML(target)}</div>
                </div>

                <div class="dag-line vertical"></div>

                <div class="dag-level">
                    <div class="dag-node dag-operator">=</div>
                </div>

                <div class="dag-line vertical"></div>

                <div class="dag-level">
                    <div class="dag-node dag-operator">${escapeHTML(tokens[3])}</div>
                </div>

                <div class="dag-branch branch-two"></div>

                <div class="dag-level dag-two">
                    <div>
                        <div class="dag-node dag-operator">${escapeHTML(tokens[1])}</div>

                        <div class="dag-branch branch-two small"></div>

                        <div class="dag-level dag-two small-gap">
                            <div class="dag-node dag-leaf">${escapeHTML(tokens[0])}</div>
                            <div class="dag-node dag-leaf">${escapeHTML(tokens[2])}</div>
                        </div>
                    </div>

                    <div class="dag-node dag-leaf">${escapeHTML(tokens[4])}</div>
                </div>

                <div class="dag-note">
                    <span class="ok-text">Optimized representation:</span>
                    ${escapeHTML(tokens[1])} is evaluated first, then ${escapeHTML(tokens[3])}, and final value is assigned to ${escapeHTML(target)}.
                </div>

            </div>
        `;
    }

    else if (
        tokens.length === 3 &&
        ["+", "-", "*", "/"].includes(tokens[1])
    ) {
        dagHTML = `
            <div class="dag-tree">

                <div class="dag-level">
                    <div class="dag-node dag-root">${escapeHTML(target)}</div>
                </div>

                <div class="dag-line vertical"></div>

                <div class="dag-level">
                    <div class="dag-node dag-operator">=</div>
                </div>

                <div class="dag-line vertical"></div>

                <div class="dag-level">
                    <div class="dag-node dag-operator">${escapeHTML(tokens[1])}</div>
                </div>

                <div class="dag-branch branch-two"></div>

                <div class="dag-level dag-two">
                    <div class="dag-node dag-leaf">${escapeHTML(tokens[0])}</div>
                    <div class="dag-node dag-leaf">${escapeHTML(tokens[2])}</div>
                </div>

                <div class="dag-note">
                    <span class="ok-text">Optimized representation:</span>
                    expression tree converted into DAG form.
                </div>

            </div>
        `;
    }

    else if (tokens.length === 1) {
        dagHTML = `
            <div class="dag-tree">

                <div class="dag-level">
                    <div class="dag-node dag-root">${escapeHTML(target)}</div>
                </div>

                <div class="dag-line vertical"></div>

                <div class="dag-level">
                    <div class="dag-node dag-operator">=</div>
                </div>

                <div class="dag-line vertical"></div>

                <div class="dag-level">
                    <div class="dag-node dag-leaf">${escapeHTML(tokens[0])}</div>
                </div>

                <div class="dag-note">
                    <span class="ok-text">Optimized representation:</span>
                    simple assignment, no optimization required.
                </div>

            </div>
        `;
    }

    else {
        dagHTML = `
            <div class="dag-tree">
                <div class="dag-note">
                    <span class="warn-text">DAG view:</span>
                    This expression is more complex. TAC and Quadruples are generated, but visual DAG is simplified.
                </div>
            </div>
        `;
    }

    document.getElementById("dagOutput").innerHTML = dagHTML;
}

updateHighlight();
loadPreviousPhaseInput();