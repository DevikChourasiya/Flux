const detailTitle = document.getElementById("detailTitle");
const detailText = document.getElementById("detailText");

const details = {
    lexical: {
        title: "Lexical Analysis",
        text: "Converts source code into tokens and records identifiers in the Symbol Table. Lexical errors go to Error Handling."
    },
    syntax: {
        title: "Syntax Analysis",
        text: "Checks grammar structure using parsers. Syntax errors are reported to Error Handling."
    },
    semantic: {
        title: "Semantic Analysis",
        text: "Checks declarations, types, scope and function calls using Symbol Table information."
    },
    intermediate: {
        title: "Intermediate Code Generation",
        text: "Creates TAC, Quadruples and Triples from semantically correct source code."
    },
    optimization: {
        title: "Code Optimization",
        text: "Improves intermediate code by removing unnecessary operations and optimizing expressions."
    },
    codegen: {
        title: "Code Generation",
        text: "Converts intermediate code into target assembly-like code using registers and memory."
    },
    symbol: {
        title: "Symbol Table",
        text: "Stores identifiers, data types, scope, categories and memory details required by multiple compiler phases."
    },
    error: {
        title: "Error Handling",
        text: "Collects and displays lexical, syntax, semantic and code generation errors."
    }
};

function clearActive() {
    document.querySelectorAll(".interactive").forEach(el => {
        el.classList.remove("active-box");
    });

    document.querySelectorAll(".flow-path").forEach(path => {
        path.classList.remove("active-line");
    });
}

function activateStep(step) {
    clearActive();

    document.querySelectorAll(`[data-step="${step}"]`).forEach(el => {
        if (el.classList.contains("interactive")) {
            el.classList.add("active-box");
        }

        if (el.classList.contains("flow-path")) {
            el.classList.add("active-line");
        }
    });

    if (
        step === "lexical" ||
        step === "syntax" ||
        step === "semantic" ||
        step === "intermediate" ||
        step === "optimization" ||
        step === "codegen"
    ) {
        document.querySelector(".symbol-box").classList.add("active-box");
        document.querySelector(".error-box").classList.add("active-box");

        document.querySelectorAll(".symbol-arrow").forEach(line => {
            line.classList.add("active-line");
        });

        document.querySelectorAll(".error-arrow").forEach(line => {
            line.classList.add("active-line");
        });
    }

    if (step === "symbol") {
        document.querySelectorAll(".symbol-arrow").forEach(line => {
            line.classList.add("active-line");
        });
    }

    if (step === "error") {
        document.querySelectorAll(".error-arrow").forEach(line => {
            line.classList.add("active-line");
        });
    }

    if (details[step]) {
        detailTitle.textContent = details[step].title;
        detailText.textContent = details[step].text;
    }
}

document.querySelectorAll(".interactive").forEach(item => {
    item.addEventListener("mouseenter", () => {
        activateStep(item.dataset.step);
    });

    item.addEventListener("mouseleave", () => {
        clearActive();

        detailTitle.textContent = "Hover on any phase";
        detailText.textContent = "Move your mouse over any compiler phase to highlight its relation with Symbol Table and Error Handling.";
    });
});