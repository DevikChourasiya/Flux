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
    document.getElementById("instructionCountStatus").textContent = "0";

    document.getElementById("tacOpsCount").textContent = "0";
    document.getElementById("instructionCount").textContent = "0";
    document.getElementById("registerCount").textContent = "0";
    document.getElementById("statusCount").textContent = "OK";
    document.getElementById("statusCount").className = "green-number";

    document.getElementById("tacInputBadge").textContent = "0 TAC";
    document.getElementById("intermediateInputOutput").textContent =
        "Intermediate code input will appear here...";

    document.getElementById("registerBadge").textContent = "0 registers";
    document.getElementById("registerTableBody").innerHTML =
        `<tr><td colspan="3">Register allocation will appear here...</td></tr>`;

    document.getElementById("memoryBadge").textContent = "0 entries";
    document.getElementById("memoryTableBody").innerHTML =
        `<tr><td colspan="3">Memory map will appear here...</td></tr>`;

    document.getElementById("assemblyBadge").textContent = "0 lines";
    document.getElementById("assemblyOutput").textContent =
        "Target assembly code will appear here...";

    document.getElementById("instructionBadge").textContent = "0 rows";
    document.getElementById("instructionTableBody").innerHTML =
        `<tr><td colspan="5">Instruction table will appear here...</td></tr>`;

    document.getElementById("finalCodeBadge").textContent = "ready";
    document.getElementById("finalCodeBadge").className = "status-badge green";
    document.getElementById("finalCodeOutput").textContent =
        "Final generated code will appear here...";

    document.getElementById("finalResultBox").textContent =
        "Run code generation to see final result.";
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
            let target = declarationAssignment[2];
            let expr = declarationAssignment[3].trim();
            tac.push(...generateTACForExpression(target, expr));
        } else if (normalAssignment) {
            let target = normalAssignment[1];
            let expr = normalAssignment[2].trim();
            tac.push(...generateTACForExpression(target, expr));
        }
    });

    return tac;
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
    let tempCounter = 1;

    postfix.forEach(token => {
        if (/^[a-zA-Z_]\w*$/.test(token) || /^\d+(\.\d+)?$/.test(token)) {
            stack.push(token);
        } else if (["+", "-", "*", "/"].includes(token)) {
            let arg2 = stack.pop();
            let arg1 = stack.pop();

            if (arg1 === undefined || arg2 === undefined) return;

            let temp = "t" + tempCounter++;
            tac.push(`${temp} = ${arg1} ${token} ${arg2}`);
            stack.push(temp);
        }
    });

    let finalValue = stack.pop();

    if (finalValue !== undefined) {
        tac.push(`${target} = ${finalValue}`);
    }

    return tac;
}

function parseTACLine(line) {
    let parts = line.split("=");

    if (parts.length < 2) {
        return null;
    }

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

function generateTargetCode(tacLines) {
    let assembly = [];
    let instructionRows = [];
    let registerMap = {};
    let memoryMap = {};
    let usedRegisters = new Set();

    let nextAddress = 1000;
    let instructionNo = 1;

    function addMemory(name, type = "variable") {
        if (/^\d+(\.\d+)?$/.test(name)) return;

        if (!memoryMap[name]) {
            memoryMap[name] = {
                name,
                address: "M" + nextAddress,
                type
            };
            nextAddress += 4;
        }
    }

    function addInstruction(inst, op1, op2, desc) {
        assembly.push({
            instruction: inst,
            op1,
            op2,
            desc
        });

        instructionRows.push({
            no: instructionNo++,
            instruction: inst,
            op1,
            op2,
            desc
        });
    }

    tacLines.forEach(line => {
        let parsed = parseTACLine(line);
        if (!parsed) return;

        addMemory(parsed.result, parsed.result.startsWith("t") ? "temporary" : "variable");
        addMemory(parsed.arg1, parsed.arg1.startsWith("t") ? "temporary" : "variable");

        if (parsed.arg2 !== "-") {
            addMemory(parsed.arg2, parsed.arg2.startsWith("t") ? "temporary" : "variable");
        }

        if (!registerMap[parsed.result]) {
            registerMap[parsed.result] = {
                name: parsed.result,
                register: "R1",
                purpose: parsed.result.startsWith("t") ? "temporary result" : "final result"
            };
        }

        usedRegisters.add("R1");

        if (parsed.type === "binary") {
            addInstruction("LOAD", "R1", parsed.arg1, `Load ${parsed.arg1} into R1`);

            if (parsed.op === "+") {
                addInstruction("ADD", "R1", parsed.arg2, `Add ${parsed.arg2} to R1`);
            } else if (parsed.op === "-") {
                addInstruction("SUB", "R1", parsed.arg2, `Subtract ${parsed.arg2} from R1`);
            } else if (parsed.op === "*") {
                addInstruction("MUL", "R1", parsed.arg2, `Multiply R1 by ${parsed.arg2}`);
            } else if (parsed.op === "/") {
                addInstruction("DIV", "R1", parsed.arg2, `Divide R1 by ${parsed.arg2}`);
            }

            addInstruction("STORE", parsed.result, "R1", `Store R1 into ${parsed.result}`);
        } else {
            addInstruction("LOAD", "R1", parsed.arg1, `Load ${parsed.arg1} into R1`);
            addInstruction("STORE", parsed.result, "R1", `Store R1 into ${parsed.result}`);
        }
    });

    return {
        assembly,
        instructionRows,
        registerRows: Object.values(registerMap),
        memoryRows: Object.values(memoryMap),
        usedRegisters: [...usedRegisters]
    };
}

function runCodeGeneration() {
    let tacLines = getTACFromStorage();

    if (tacLines.length === 0) {
        showNoTACFound();
        return;
    }

    let target = generateTargetCode(tacLines);

    renderIntermediateInput(tacLines);
    renderRegisterTable(target.registerRows);
    renderMemoryMap(target.memoryRows);
    renderAssembly(target.assembly);
    renderInstructionTable(target.instructionRows);
    renderFinalCode(target.assembly);

    document.getElementById("tacOpsCount").textContent = tacLines.length;
    document.getElementById("instructionCount").textContent = target.instructionRows.length;
    document.getElementById("instructionCountStatus").textContent = target.instructionRows.length;
    document.getElementById("registerCount").textContent = target.usedRegisters.length;

    document.getElementById("tacInputBadge").textContent = `${tacLines.length} TAC`;
    document.getElementById("registerBadge").textContent = `${target.usedRegisters.length} registers`;
    document.getElementById("memoryBadge").textContent = `${target.memoryRows.length} entries`;
    document.getElementById("assemblyBadge").textContent = `${target.assembly.length} lines`;
    document.getElementById("instructionBadge").textContent = `${target.instructionRows.length} rows`;

    document.getElementById("statusCount").textContent = "OK";
    document.getElementById("statusCount").className = "green-number";
    document.getElementById("analysisStatus").textContent = "Done";

    document.getElementById("codeGenOutputMessage").innerHTML =
        `Target code generated successfully. <span class="ok-text">${target.instructionRows.length} instruction(s)</span> created.`;

    document.getElementById("finalResultBox").innerHTML =
        `<span class="ok-text">Accepted:</span> Target assembly-like code generated successfully.`;

    localStorage.setItem("flux_target_code", JSON.stringify(target.assembly));
}

function showNoTACFound() {
    document.getElementById("analysisStatus").textContent = "No TAC";
    document.getElementById("statusCount").textContent = "ERR";
    document.getElementById("statusCount").className = "red-number";

    document.getElementById("codeGenOutputMessage").innerHTML =
        `<span class="error-text">No intermediate code found.</span> Run Intermediate Code phase first.`;

    document.getElementById("intermediateInputOutput").textContent =
        "No TAC found. Please run Intermediate Code Generation first.";

    document.getElementById("assemblyOutput").textContent =
        "No target code generated.";

    document.getElementById("finalCodeOutput").textContent =
        "No final code generated.";

    document.getElementById("registerTableBody").innerHTML =
        `<tr><td colspan="3">No register allocation generated.</td></tr>`;

    document.getElementById("memoryTableBody").innerHTML =
        `<tr><td colspan="3">No memory map generated.</td></tr>`;

    document.getElementById("instructionTableBody").innerHTML =
        `<tr><td colspan="5">No instructions generated.</td></tr>`;

    document.getElementById("finalResultBox").innerHTML =
        `<span class="error-text">Rejected:</span> Intermediate code is required before target code generation.`;
}

function renderIntermediateInput(tacLines) {
    let output = tacLines.map((line, index) => {
        return `${index + 1}. ${line}`;
    }).join("\n");

    document.getElementById("intermediateInputOutput").textContent = output;
}

function renderRegisterTable(rows) {
    if (rows.length === 0) {
        document.getElementById("registerTableBody").innerHTML =
            `<tr><td colspan="3">No register allocation generated.</td></tr>`;
        return;
    }

    let html = rows.map(row => `
        <tr>
            <td><span class="identifier">${escapeHTML(row.name)}</span></td>
            <td><span class="register">${escapeHTML(row.register)}</span></td>
            <td>${escapeHTML(row.purpose)}</td>
        </tr>
    `).join("");

    document.getElementById("registerTableBody").innerHTML = html;
}

function renderMemoryMap(rows) {
    if (rows.length === 0) {
        document.getElementById("memoryTableBody").innerHTML =
            `<tr><td colspan="3">No memory map generated.</td></tr>`;
        return;
    }

    let html = rows.map(row => `
        <tr>
            <td><span class="identifier">${escapeHTML(row.name)}</span></td>
            <td><span class="memory">${escapeHTML(row.address)}</span></td>
            <td>${escapeHTML(row.type)}</td>
        </tr>
    `).join("");

    document.getElementById("memoryTableBody").innerHTML = html;
}

function renderAssembly(assembly) {
    if (assembly.length === 0) {
        document.getElementById("assemblyOutput").textContent =
            "No assembly code generated.";
        return;
    }

    let html = "";
    html += `<span class="asm-label">START</span>\n\n`;

    assembly.forEach(row => {
        let op1 = row.op1 ? ` <span class="asm-register">${escapeHTML(row.op1)}</span>` : "";
        let op2 = row.op2 ? `, <span class="asm-memory">${escapeHTML(row.op2)}</span>` : "";

        html += `<span class="asm-line"><span class="asm-instruction">${escapeHTML(row.instruction)}</span>${op1}${op2}</span>`;
    });

    html += `\n<span class="asm-label">END</span>`;

    document.getElementById("assemblyOutput").innerHTML = html;
}

function renderInstructionTable(rows) {
    if (rows.length === 0) {
        document.getElementById("instructionTableBody").innerHTML =
            `<tr><td colspan="5">No instructions generated.</td></tr>`;
        return;
    }

    let html = rows.map(row => `
        <tr>
            <td>${row.no}</td>
            <td><span class="operator">${escapeHTML(row.instruction)}</span></td>
            <td>${escapeHTML(row.op1)}</td>
            <td>${escapeHTML(row.op2)}</td>
            <td>${escapeHTML(row.desc)}</td>
        </tr>
    `).join("");

    document.getElementById("instructionTableBody").innerHTML = html;
}

function renderFinalCode(assembly) {
    if (assembly.length === 0) {
        document.getElementById("finalCodeOutput").textContent =
            "No final code generated.";
        return;
    }

    let code = "START\n\n";

    assembly.forEach(row => {
        if (row.op2 && row.op2 !== "") {
            code += `${row.instruction} ${row.op1}, ${row.op2}\n`;
        } else {
            code += `${row.instruction} ${row.op1}\n`;
        }
    });

    code += "\nEND";

    document.getElementById("finalCodeOutput").textContent = code;

    document.getElementById("finalCodeBadge").textContent = "generated";
    document.getElementById("finalCodeBadge").className = "status-badge green";
}

updateHighlight();
loadPreviousPhaseInput();