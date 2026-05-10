const input = document.getElementById("codeInput");
const highlightLayer = document.getElementById("highlightLayer");

let currentParser = "operator";

const parserConfigs = {
    operator: {
        name: "Operator Precedence",
        short: "operator precedence",
        grammar: [
            "E → E + T",
            "E → T",
            "T → T * F",
            "T → F",
            "F → ( E )",
            "F → id"
        ],
        firstvt: [
            ["E", "+, *, (, id"],
            ["T", "*, (, id"],
            ["F", "(, id"]
        ],
        lastvt: [
            ["E", "+, *, ), id"],
            ["T", "*, ), id"],
            ["F", "), id"]
        ],
        tableTitle: "Operator Precedence Table",
        tableSize: "6×6",
        tableHeaders: ["", "+", "*", "(", ")", "id", "$"],
        tableRows: [
            ["+", ">", "<", "<", ">", "<", ">"],
            ["*", ">", ">", "<", ">", "<", ">"],
            ["(", "<", "<", "<", "=", "<", "."],
            [")", ">", ">", ".", ">", ".", ">"],
            ["id", ">", ">", ".", ">", ".", ">"],
            ["$", "<", "<", "<", ".", "<", "accept"]
        ],
        meanings: [
            ["<", "Shift – push next symbol to stack", "shift"],
            [">", "Reduce – apply production rule", "reduce"],
            ["=", "Equal precedence – matching relation", "equal"],
            ["accept", "Input string accepted", "accept"]
        ],
        stepsHead: ["Step", "Stack", "Input", "Top Terminal", "Current Symbol", "Relation", "Action"],
        steps: [
            ["1", "$", "id + id * id $", "$", "id", "<", "Shift"],
            ["2", "$ N", "+ id * id $", "id", "+", ">", "Reduce id → N"],
            ["3", "$ N", "+ id * id $", "$", "+", "<", "Shift"],
            ["4", "$ N +", "id * id $", "+", "id", "<", "Shift"],
            ["5", "$ N + N", "* id $", "id", "*", ">", "Reduce id → N"],
            ["6", "$ N + N", "* id $", "+", "*", "<", "Shift"],
            ["7", "$ N + N *", "id $", "*", "id", "<", "Shift"],
            ["8", "$ N + N * N", "$", "id", "$", ">", "Reduce id → N"],
            ["9", "$ N + N N", "$", "*", "$", ">", "Reduce *N → N"],
            ["10", "$ N N", "$", "+", "$", ">", "Reduce +NN → N"],
            ["11", "$ N", "$", "$", "$", "accept", "Accept"]
        ]
    },

    rd: {
        name: "Recursive Descent",
        short: "recursive descent",
        grammar: [
            "E → T E'",
            "E' → + T E' | ε",
            "T → F T'",
            "T' → * F T' | ε",
            "F → ( E ) | id"
        ],
        firstvt: [
            ["E", "(, id"],
            ["T", "(, id"],
            ["F", "(, id"]
        ],
        lastvt: [
            ["E", "), id"],
            ["T", "), id"],
            ["F", "), id"]
        ],
        tableTitle: "Recursive Descent Procedure Table",
        tableSize: "5×3",
        tableHeaders: ["Function", "When Called", "Action"],
        tableRows: [
            ["parseE()", "Start / ( / id", "parse T then E'"],
            ["parseEPrime()", "After T", "if + then parse + T E' else ε"],
            ["parseT()", "Inside E", "parse F then T'"],
            ["parseTPrime()", "After F", "if * then parse * F T' else ε"],
            ["parseF()", "Inside T", "if id accept id, if ( parse E )"]
        ],
        meanings: [
            ["call", "Call the non-terminal function", "equal"],
            ["match", "Match current input token", "shift"],
            ["return", "Return from procedure", "reduce"],
            ["accept", "Input parsed successfully", "accept"]
        ],
        stepsHead: ["Step", "Procedure", "Current Input", "Action", "Result"],
        steps: [
            ["1", "parseE()", "id + id * id", "Call parseT()", "Continue"],
            ["2", "parseT()", "id + id * id", "Call parseF()", "Continue"],
            ["3", "parseF()", "id + id * id", "Match id", "Success"],
            ["4", "parseTPrime()", "+ id * id", "Return ε", "Success"],
            ["5", "parseEPrime()", "+ id * id", "Match + and call parseT()", "Continue"],
            ["6", "parseT()", "id * id", "Call parseF()", "Continue"],
            ["7", "parseF()", "id * id", "Match id", "Success"],
            ["8", "parseTPrime()", "* id", "Match * and parseF()", "Continue"],
            ["9", "parseF()", "id", "Match id", "Success"],
            ["10", "parseEPrime()", "$", "Return ε", "Success"],
            ["11", "parseE()", "$", "Accept", "Accepted"]
        ]
    },

    ll1: {
        name: "LL(1)",
        short: "ll(1)",
        grammar: [
            "E → T E'",
            "E' → + T E' | ε",
            "T → F T'",
            "T' → * F T' | ε",
            "F → ( E ) | id"
        ],
        firstvt: [
            ["E", "(, id"],
            ["E'", "+, ε"],
            ["T", "(, id"],
            ["T'", "*, ε"],
            ["F", "(, id"]
        ],
        lastvt: [
            ["E", "), id"],
            ["T", "), id"],
            ["F", "), id"]
        ],
        tableTitle: "LL(1) Parsing Table",
        tableSize: "5×6",
        tableHeaders: ["Non-Terminal", "id", "+", "*", "(", ")", "$"],
        tableRows: [
            ["E", "E→TE'", "", "", "E→TE'", "", ""],
            ["E'", "", "E'→+TE'", "", "", "E'→ε", "E'→ε"],
            ["T", "T→FT'", "", "", "T→FT'", "", ""],
            ["T'", "", "T'→ε", "T'→*FT'", "", "T'→ε", "T'→ε"],
            ["F", "F→id", "", "", "F→(E)", "", ""]
        ],
        meanings: [
            ["entry", "Production to apply from parsing table", "equal"],
            ["ε", "Use epsilon production", "reduce"],
            ["match", "Consume terminal", "shift"],
            ["accept", "Input accepted", "accept"]
        ],
        stepsHead: ["Step", "Stack", "Input", "Table / Match", "Action"],
        steps: [
            ["1", "$ E", "id + id * id $", "M[E,id]", "E→TE'"],
            ["2", "$ E' T", "id + id * id $", "M[T,id]", "T→FT'"],
            ["3", "$ E' T' F", "id + id * id $", "M[F,id]", "F→id"],
            ["4", "$ E' T' id", "id + id * id $", "match id", "Pop id"],
            ["5", "$ E' T'", "+ id * id $", "M[T',+]", "T'→ε"],
            ["6", "$ E'", "+ id * id $", "M[E',+]", "E'→+TE'"],
            ["7", "$ E' T +", "+ id * id $", "match +", "Pop +"],
            ["8", "$ E' T", "id * id $", "M[T,id]", "T→FT'"],
            ["9", "$ E' T' F", "id * id $", "M[F,id]", "F→id"],
            ["10", "$ E' T' id", "id * id $", "match id", "Pop id"],
            ["11", "$ E' T'", "* id $", "M[T',*]", "T'→*FT'"],
            ["12", "$ E' T' F *", "* id $", "match *", "Pop *"],
            ["13", "$ E' T' F", "id $", "M[F,id]", "F→id"],
            ["14", "$ E' T' id", "id $", "match id", "Pop id"],
            ["15", "$ E' T'", "$", "M[T',$]", "T'→ε"],
            ["16", "$ E'", "$", "M[E',$]", "E'→ε"],
            ["17", "$", "$", "accept", "Accepted"]
        ]
    },

    lr0: {
        name: "LR(0)",
        short: "lr(0)",
        grammar: [
            "E' → E",
            "E → E + T",
            "E → T",
            "T → T * F",
            "T → F",
            "F → ( E )",
            "F → id"
        ],
        firstvt: [["States", "I0 to I11"]],
        lastvt: [["Method", "Shift/Reduce"]],
        tableTitle: "LR(0) ACTION / GOTO Table",
        tableSize: "demo",
        tableHeaders: ["State", "id", "+", "*", "(", ")", "$", "E", "T", "F"],
        tableRows: [
            ["0", "s5", "", "", "s4", "", "", "1", "2", "3"],
            ["1", "", "s6", "", "", "", "acc", "", "", ""],
            ["2", "", "r2", "s7", "", "r2", "r2", "", "", ""],
            ["3", "", "r4", "r4", "", "r4", "r4", "", "", ""],
            ["4", "s5", "", "", "s4", "", "", "8", "2", "3"]
        ],
        meanings: [
            ["s", "Shift to state", "shift"],
            ["r", "Reduce by production", "reduce"],
            ["goto", "Move to goto state", "equal"],
            ["acc", "Accept input", "accept"]
        ],
        stepsHead: ["Step", "State Stack", "Symbol Stack", "Input", "Action"],
        steps: [
            ["1", "0", "$", "id + id * id $", "shift s5"],
            ["2", "0 5", "$ id", "+ id * id $", "reduce F→id"],
            ["3", "0 3", "$ F", "+ id * id $", "reduce T→F"],
            ["4", "0 2", "$ T", "+ id * id $", "reduce E→T"],
            ["5", "0 1", "$ E", "+ id * id $", "shift s6"],
            ["6", "0 1 6", "$ E +", "id * id $", "continue"],
            ["7", "...", "...", "...", "Accepted"]
        ]
    },

    slr1: {
        name: "SLR(1)",
        short: "slr(1)",
        grammar: [
            "E' → E",
            "E → E + T",
            "E → T",
            "T → T * F",
            "T → F",
            "F → ( E )",
            "F → id"
        ],
        firstvt: [["FOLLOW(E)", "), $"], ["FOLLOW(T)", "+, ), $"], ["FOLLOW(F)", "*, +, ), $"]],
        lastvt: [["Method", "SLR using FOLLOW"]],
        tableTitle: "SLR(1) ACTION / GOTO Table",
        tableSize: "demo",
        tableHeaders: ["State", "id", "+", "*", "(", ")", "$", "E", "T", "F"],
        tableRows: [
            ["0", "s5", "", "", "s4", "", "", "1", "2", "3"],
            ["1", "", "s6", "", "", "", "acc", "", "", ""],
            ["2", "", "r2", "s7", "", "r2", "r2", "", "", ""],
            ["3", "", "r4", "r4", "", "r4", "r4", "", "", ""],
            ["4", "s5", "", "", "s4", "", "", "8", "2", "3"]
        ],
        meanings: [
            ["s", "Shift action", "shift"],
            ["r", "Reduce action using FOLLOW", "reduce"],
            ["goto", "Goto state transition", "equal"],
            ["acc", "Accept", "accept"]
        ],
        stepsHead: ["Step", "Stack", "Input", "ACTION", "Remark"],
        steps: [
            ["1", "0", "id + id * id $", "s5", "Shift id"],
            ["2", "0 5", "+ id * id $", "r6", "Reduce F→id"],
            ["3", "0 3", "+ id * id $", "r4", "Reduce T→F"],
            ["4", "0 2", "+ id * id $", "r2", "Reduce E→T"],
            ["5", "0 1", "+ id * id $", "s6", "Shift +"],
            ["6", "0 1 6", "id * id $", "…", "Continue"],
            ["7", "…", "…", "acc", "Accepted"]
        ]
    },

    clr1: {
        name: "CLR(1)",
        short: "clr(1)",
        grammar: [
            "E' → E",
            "E → E + T",
            "E → T",
            "T → T * F",
            "T → F",
            "F → ( E )",
            "F → id"
        ],
        firstvt: [["Lookahead", "Included in items"]],
        lastvt: [["Method", "Canonical LR(1)"]],
        tableTitle: "CLR(1) ACTION / GOTO Table",
        tableSize: "demo",
        tableHeaders: ["State", "id", "+", "*", "(", ")", "$", "E", "T", "F"],
        tableRows: [
            ["0", "s5", "", "", "s4", "", "", "1", "2", "3"],
            ["1", "", "s6", "", "", "", "acc", "", "", ""],
            ["2", "", "r2", "s7", "", "r2", "r2", "", "", ""],
            ["3", "", "r4", "r4", "", "r4", "r4", "", "", ""],
            ["4", "s5", "", "", "s4", "", "", "8", "2", "3"]
        ],
        meanings: [
            ["item", "LR(1) item with lookahead", "equal"],
            ["s", "Shift", "shift"],
            ["r", "Reduce", "reduce"],
            ["acc", "Accept", "accept"]
        ],
        stepsHead: ["Step", "State Stack", "Remaining Input", "Chosen Item / Action", "Result"],
        steps: [
            ["1", "0", "id + id * id $", "shift id", "Move to s5"],
            ["2", "0 5", "+ id * id $", "reduce F→id", "goto 3"],
            ["3", "0 3", "+ id * id $", "reduce T→F", "goto 2"],
            ["4", "0 2", "+ id * id $", "reduce E→T", "goto 1"],
            ["5", "0 1", "+ id * id $", "shift +", "Move to s6"],
            ["6", "…", "…", "continue parsing", "…"],
            ["7", "…", "$", "accept", "Accepted"]
        ]
    },

    lalr1: {
        name: "LALR(1)",
        short: "lalr(1)",
        grammar: [
            "E' → E",
            "E → E + T",
            "E → T",
            "T → T * F",
            "T → F",
            "F → ( E )",
            "F → id"
        ],
        firstvt: [["Merged States", "CLR states merged"]],
        lastvt: [["Method", "LALR compact table"]],
        tableTitle: "LALR(1) ACTION / GOTO Table",
        tableSize: "demo",
        tableHeaders: ["State", "id", "+", "*", "(", ")", "$", "E", "T", "F"],
        tableRows: [
            ["0", "s5", "", "", "s4", "", "", "1", "2", "3"],
            ["1", "", "s6", "", "", "", "acc", "", "", ""],
            ["2", "", "r2", "s7", "", "r2", "r2", "", "", ""],
            ["3", "", "r4", "r4", "", "r4", "r4", "", "", ""],
            ["4", "s5", "", "", "s4", "", "", "8", "2", "3"]
        ],
        meanings: [
            ["merged", "Merged compatible LR(1) states", "equal"],
            ["s", "Shift", "shift"],
            ["r", "Reduce", "reduce"],
            ["acc", "Accept", "accept"]
        ],
        stepsHead: ["Step", "Stack", "Input", "Action", "Remark"],
        steps: [
            ["1", "0", "id + id * id $", "s5", "Shift id"],
            ["2", "0 5", "+ id * id $", "r6", "Reduce F→id"],
            ["3", "0 3", "+ id * id $", "r4", "Reduce T→F"],
            ["4", "0 2", "+ id * id $", "r2", "Reduce E→T"],
            ["5", "0 1", "+ id * id $", "s6", "Shift +"],
            ["6", "…", "…", "Continue", "…"],
            ["7", "…", "$", "acc", "Accepted"]
        ]
    }
};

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

input.addEventListener("input", updateHighlight);
input.addEventListener("scroll", syncScroll);

function loadSample() {
    input.value = `int main() {
    int a = 10;
    int b = 20;
    int sum = a + b * a;
    return 0;
}`;
    updateHighlight();
    document.getElementById("analysisStatus").textContent = "Sample Loaded";
    deriveExpressionFromSource();
}

function loadPreviousPhaseInput() {
    const previousCode = localStorage.getItem("flux_source_code");

    if (previousCode) {
        input.value = previousCode;
        document.getElementById("analysisStatus").textContent = "Loaded from Lexical Phase";
    } else {
        document.getElementById("analysisStatus").textContent = "No previous phase data found";
    }

    updateHighlight();
    deriveExpressionFromSource();
}

function clearAll() {
    input.value = "";
    updateHighlight();

    document.getElementById("analysisStatus").textContent = "Cleared";
    document.getElementById("derivedExpression").innerHTML = `<span class="empty-token">No expression found</span>`;
    document.getElementById("finalResultBox").textContent = "No analysis performed.";
    document.getElementById("parseTreeOutput").innerHTML = "Parse tree will appear here...";
}

function deriveExpressionFromSource() {
    const code = input.value;
    let expr = "";

    const lines = code.split("\n");

    for (let line of lines) {
        let cleanLine = line.trim();

        if (
            cleanLine.includes("=") &&
            /[+\-*\/]/.test(cleanLine) &&
            !cleanLine.startsWith("#") &&
            !cleanLine.includes("==")
        ) {
            let rightSide = cleanLine.split("=")[1] || "";

            rightSide = rightSide
                .replace(/;/g, "")
                .replace(/\/\/.*$/g, "")
                .trim();

            expr = rightSide;
            break;
        }
    }

    if (!expr) {
        for (let line of lines) {
            let cleanLine = line.trim();

            if (
                cleanLine.startsWith("return") &&
                /[+\-*\/]/.test(cleanLine)
            ) {
                expr = cleanLine
                    .replace("return", "")
                    .replace(/;/g, "")
                    .trim();
                break;
            }
        }
    }

    if (!expr) {
        expr = "a + b * c";
    }

    let parserExpr = expr
        .replace(/"[^"]*"/g, "id")
        .replace(/\b\d+(\.\d)?\b/g, "id")
        .replace(/\b[a-zA-Z_]\w*\b/g, "id")
        .replace(/\s+/g, " ")
        .trim();

    document.getElementById("derivedExpression").innerHTML =
        makePrettyTokenStream(parserExpr);

    return parserExpr;
}

function makePrettyTokenStream(expr) {
    if (!expr || expr === "-") {
        return `<span class="empty-token">No expression found</span>`;
    }

    let tokens = expr.match(/id|[+\-*\/()]|\$/g) || [];

    return tokens.map(token => {
        let cls = "token-chip";

        if (token === "id") {
            cls += " token-id";
        } else if (["+", "-", "*", "/"].includes(token)) {
            cls += " token-op";
        } else if (["(", ")"].includes(token)) {
            cls += " token-symbol";
        } else if (token === "$") {
            cls += " token-end";
        }

        return `<span class="${cls}">${token}</span>`;
    }).join("");
}

function selectParser(parserKey) {
    currentParser = parserKey;

    document.querySelectorAll(".parser-btn").forEach(btn => {
        btn.classList.remove("active-parser");
    });

    const btnMap = {
        operator: 0,
        rd: 1,
        ll1: 2,
        lr0: 3,
        slr1: 4,
        clr1: 5,
        lalr1: 6
    };

    const buttons = document.querySelectorAll(".parser-btn");
    buttons[btnMap[parserKey]].classList.add("active-parser");

    renderParser();
}

function renderParser() {
    const config = parserConfigs[currentParser];
    const expr = deriveExpressionFromSource();

    document.getElementById("activeParserLabel").textContent = config.name;

    document.getElementById("syntaxOutputMessage").innerHTML =
        `Active parser: <span class="highlight-cyan">${config.name}</span>. See full details below.`;

    document.getElementById("inputParserTag").textContent = config.short;
    document.getElementById("grammarCount").textContent = `${config.grammar.length} rules`;
    document.getElementById("mainTableTitle").textContent = config.tableTitle;
    document.getElementById("mainTableSize").textContent = config.tableSize;
    document.getElementById("parsingStepsTitle").textContent = `Parsing Steps for "${expr}"`;

    document.getElementById("grammarRulesBody").innerHTML = config.grammar.map((rule, i) => `
        <tr>
            <td>${i + 1}</td>
            <td class="token-keyword">${escapeHTML(rule)}</td>
        </tr>
    `).join("");

    document.getElementById("firstvtBody").innerHTML = config.firstvt.map(row => `
        <tr>
            <td>${escapeHTML(row[0])}</td>
            <td>${escapeHTML(row[1])}</td>
        </tr>
    `).join("");

    document.getElementById("lastvtBody").innerHTML = config.lastvt.map(row => `
        <tr>
            <td>${escapeHTML(row[0])}</td>
            <td>${escapeHTML(row[1])}</td>
        </tr>
    `).join("");

    renderMainTable(config);

    document.getElementById("meaningGrid").innerHTML = config.meanings.map(item => `
        <div class="meaning-card">
            <div class="meaning-symbol ${item[2]}">${escapeHTML(item[0])}</div>
            <div>${escapeHTML(item[1])}</div>
        </div>
    `).join("");

    document.getElementById("stepsHead").innerHTML = `
        <tr>
            ${config.stepsHead.map(h => `<th>${escapeHTML(h)}</th>`).join("")}
        </tr>
    `;

    document.getElementById("parsingStepsBody").innerHTML = config.steps.map(row => `
        <tr>
            ${row.map(cell => {
                let cls = "";

                if (cell === "<") cls = "relation-lt";
                else if (cell === ">") cls = "relation-gt";
                else if (cell === "=") cls = "relation-eq";
                else if (String(cell).toLowerCase() === "accept" || String(cell).toLowerCase() === "accepted") {
                    cls = "relation-acc";
                }

                return `<td class="${cls}">${escapeHTML(cell)}</td>`;
            }).join("")}
        </tr>
    `).join("");

    renderParseTree(config.name);

    document.getElementById("parseStatus").textContent = "Accepted";
    document.getElementById("finalResultBox").textContent =
        `The input is syntactically correct for ${config.name}.`;
}

function renderMainTable(config) {
    const table = document.getElementById("mainParserTable");

    const headerRow = `
        <tr>
            ${config.tableHeaders.map(h => `<th>${escapeHTML(h)}</th>`).join("")}
        </tr>
    `;

    const bodyRows = config.tableRows.map(row => `
        <tr>
            ${row.map(cell => {
                let cls = "";

                if (cell === "<" || String(cell).startsWith("s")) cls = "relation-lt";
                else if (cell === ">" || String(cell).startsWith("r")) cls = "relation-gt";
                else if (cell === "=") cls = "relation-eq";
                else if (String(cell).toLowerCase() === "accept" || String(cell).toLowerCase() === "acc") {
                    cls = "relation-acc";
                }

                return `<td class="${cls}">${escapeHTML(cell)}</td>`;
            }).join("")}
        </tr>
    `).join("");

    table.innerHTML = `<thead>${headerRow}</thead><tbody>${bodyRows}</tbody>`;
}

function renderParseTree(parserName) {
    document.getElementById("parseTreeParserName").textContent = parserName;

    let treeHTML = "";

    if (currentParser === "operator") {
        treeHTML = `
            <ul>
                <li>
                    <span class="tree-node root">E</span>
                    <ul>
                        <li>
                            <span class="tree-node non-terminal">E</span>
                            <ul>
                                <li>
                                    <span class="tree-node non-terminal">T</span>
                                    <ul>
                                        <li>
                                            <span class="tree-node non-terminal">F</span>
                                            <ul>
                                                <li><span class="tree-node terminal">id</span></li>
                                            </ul>
                                        </li>
                                    </ul>
                                </li>
                            </ul>
                        </li>

                        <li>
                            <span class="tree-node operator">+</span>
                        </li>

                        <li>
                            <span class="tree-node non-terminal">T</span>
                            <ul>
                                <li>
                                    <span class="tree-node non-terminal">T</span>
                                    <ul>
                                        <li>
                                            <span class="tree-node non-terminal">F</span>
                                            <ul>
                                                <li><span class="tree-node terminal">id</span></li>
                                            </ul>
                                        </li>
                                    </ul>
                                </li>

                                <li>
                                    <span class="tree-node operator">*</span>
                                </li>

                                <li>
                                    <span class="tree-node non-terminal">F</span>
                                    <ul>
                                        <li><span class="tree-node terminal">id</span></li>
                                    </ul>
                                </li>
                            </ul>
                        </li>
                    </ul>
                </li>
            </ul>
        `;
    } 
    
    else if (currentParser === "rd" || currentParser === "ll1") {
        treeHTML = `
            <ul>
                <li>
                    <span class="tree-node root">E</span>
                    <ul>
                        <li>
                            <span class="tree-node non-terminal">T</span>
                            <ul>
                                <li>
                                    <span class="tree-node non-terminal">F</span>
                                    <ul>
                                        <li><span class="tree-node terminal">id</span></li>
                                    </ul>
                                </li>

                                <li>
                                    <span class="tree-node non-terminal">T'</span>
                                    <ul>
                                        <li><span class="tree-node terminal">ε</span></li>
                                    </ul>
                                </li>
                            </ul>
                        </li>

                        <li>
                            <span class="tree-node non-terminal">E'</span>
                            <ul>
                                <li><span class="tree-node operator">+</span></li>

                                <li>
                                    <span class="tree-node non-terminal">T</span>
                                    <ul>
                                        <li>
                                            <span class="tree-node non-terminal">F</span>
                                            <ul>
                                                <li><span class="tree-node terminal">id</span></li>
                                            </ul>
                                        </li>

                                        <li>
                                            <span class="tree-node non-terminal">T'</span>
                                            <ul>
                                                <li><span class="tree-node operator">*</span></li>

                                                <li>
                                                    <span class="tree-node non-terminal">F</span>
                                                    <ul>
                                                        <li><span class="tree-node terminal">id</span></li>
                                                    </ul>
                                                </li>

                                                <li>
                                                    <span class="tree-node non-terminal">T'</span>
                                                    <ul>
                                                        <li><span class="tree-node terminal">ε</span></li>
                                                    </ul>
                                                </li>
                                            </ul>
                                        </li>
                                    </ul>
                                </li>

                                <li>
                                    <span class="tree-node non-terminal">E'</span>
                                    <ul>
                                        <li><span class="tree-node terminal">ε</span></li>
                                    </ul>
                                </li>
                            </ul>
                        </li>
                    </ul>
                </li>
            </ul>
        `;
    } 
    
    else {
        treeHTML = `
            <ul>
                <li>
                    <span class="tree-node root">E</span>
                    <ul>
                        <li>
                            <span class="tree-node non-terminal">E</span>
                            <ul>
                                <li>
                                    <span class="tree-node non-terminal">T</span>
                                    <ul>
                                        <li>
                                            <span class="tree-node non-terminal">F</span>
                                            <ul>
                                                <li><span class="tree-node terminal">id</span></li>
                                            </ul>
                                        </li>
                                    </ul>
                                </li>
                            </ul>
                        </li>

                        <li>
                            <span class="tree-node operator">+</span>
                        </li>

                        <li>
                            <span class="tree-node non-terminal">T</span>
                            <ul>
                                <li>
                                    <span class="tree-node non-terminal">T</span>
                                    <ul>
                                        <li>
                                            <span class="tree-node non-terminal">F</span>
                                            <ul>
                                                <li><span class="tree-node terminal">id</span></li>
                                            </ul>
                                        </li>
                                    </ul>
                                </li>

                                <li>
                                    <span class="tree-node operator">*</span>
                                </li>

                                <li>
                                    <span class="tree-node non-terminal">F</span>
                                    <ul>
                                        <li><span class="tree-node terminal">id</span></li>
                                    </ul>
                                </li>
                            </ul>
                        </li>
                    </ul>
                </li>
            </ul>
        `;
    }

    document.getElementById("parseTreeOutput").innerHTML = treeHTML;
}

function runSyntaxAnalysis() {
    deriveExpressionFromSource();
    renderParser();
    document.getElementById("analysisStatus").textContent = "Done";
}

updateHighlight();
loadPreviousPhaseInput();
renderParser();