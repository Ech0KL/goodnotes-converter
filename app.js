
let goodnotes = null;
let extractedData = null;

let drawing = false;
let tool = "pen";
let currentStroke = null;

const strokes = [];

const canvas = document.getElementById("pageCanvas");
const ctx = canvas.getContext("2d");

const templateInput = document.getElementById("templateInput");
const templateInfo = document.getElementById("templateInfo");
const status = document.getElementById("status");

const penButton = document.getElementById("penButton");
const eraserButton = document.getElementById("eraserButton");
const penWidth = document.getElementById("penWidth");
const penColor = document.getElementById("penColor");
const clearButton = document.getElementById("clearButton");
const generateButton = document.getElementById("generateButton");


/* -----------------------------
   ADD TEXT INPUT
----------------------------- */

const editor = document.createElement("section");

editor.innerHTML = `
    <label for="handwritingText">
        Text to write
    </label>

    <textarea
        id="handwritingText"
        rows="8"
        placeholder="Type the text you want handwritten..."
        style="width:100%; margin-top:8px; padding:12px;"
    ></textarea>

    <p id="profileStatus">
        Upload your Penvy sample to inspect its handwriting.
    </p>
`;

templateInfo.parentNode.insertBefore(
    editor,
    templateInfo.nextSibling
);

const handwritingText =
    document.getElementById("handwritingText");

const profileStatus =
    document.getElementById("profileStatus");


/* -----------------------------
   CANVAS
----------------------------- */

function setupCanvas() {
    const scale = window.devicePixelRatio || 1;

    canvas.width = 794 * scale;
    canvas.height = 1123 * scale;

    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    clearCanvas();
}

function clearCanvas() {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 794, 1123);

    strokes.length = 0;
}

function canvasPosition(event) {
    const rect = canvas.getBoundingClientRect();

    return {
        x: (event.clientX - rect.left) * (794 / rect.width),
        y: (event.clientY - rect.top) * (1123 / rect.height)
    };
}


/* -----------------------------
   DRAWING TOOLS
----------------------------- */

canvas.addEventListener("pointerdown", event => {
    drawing = true;
    canvas.setPointerCapture(event.pointerId);

    const point = canvasPosition(event);

    currentStroke = {
        points: [point],
        width: Number(penWidth.value),
        color: penColor.value
    };

    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
});

canvas.addEventListener("pointermove", event => {
    if (!drawing) return;

    const point = canvasPosition(event);

    currentStroke.points.push(point);

    if (tool === "eraser") {
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.lineWidth = Number(penWidth.value) * 5;
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
        ctx.restore();
    } else {
        ctx.strokeStyle = penColor.value;
        ctx.lineWidth = Number(penWidth.value);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
    }
});

function finishStroke() {
    if (!drawing) return;

    drawing = false;

    if (currentStroke && currentStroke.points.length > 1) {
        strokes.push(currentStroke);
    }

    currentStroke = null;
}

canvas.addEventListener("pointerup", finishStroke);
canvas.addEventListener("pointercancel", finishStroke);

penButton.onclick = () => {
    tool = "pen";
    penButton.classList.add("active");
    eraserButton.classList.remove("active");
};

eraserButton.onclick = () => {
    tool = "eraser";
    eraserButton.classList.add("active");
    penButton.classList.remove("active");
};

clearButton.onclick = clearCanvas;


/* -----------------------------
   LOAD PEN VY FILE
----------------------------- */

templateInput.addEventListener("change", async event => {
    const file = event.target.files[0];

    if (!file) return;

    try {
        status.textContent = "Connecting to handwriting service...";

        goodnotes = new GoodnotesDocument(file);

        await goodnotes.load();

        status.textContent = "Extracting your actual pen strokes...";

        extractedData = await goodnotes.extract();

        templateInfo.classList.remove("hidden");

        templateInfo.textContent =
            `${file.name} — ${extractedData.pageCount} pages, ` +
            `${extractedData.strokeCount} extracted strokes`;

        profileStatus.textContent =
            "Penvy strokes extracted. Letter recognition is not yet configured.";

        drawExtractedPage(0);

        status.textContent =
            "Handwriting extracted successfully.";

    } catch (error) {
        console.error(error);

        status.textContent = error.message;
        profileStatus.textContent =
            "Could not create a handwriting profile.";
    }
});


/* -----------------------------
   DISPLAY EXTRACTED STROKES
----------------------------- */

function drawExtractedPage(pageIndex) {
    if (!extractedData) return;

    const page = extractedData.pages[pageIndex];

    if (!page) return;

    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 794, 1123);

    const scaleX = 794 / page.width;
    const scaleY = 1123 / page.height;

    for (const stroke of page.strokes) {
        const points = stroke.points;

        if (!points.length) continue;

        ctx.beginPath();

        ctx.strokeStyle = stroke.color || "#202020";
        ctx.lineWidth = Math.max(0.7, stroke.width || 1.5);

        ctx.moveTo(
            points[0].x * scaleX,
            points[0].y * scaleY
        );

        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(
                points[i].x * scaleX,
                points[i].y * scaleY
            );
        }

        ctx.stroke();
    }
}


/* -----------------------------
   GENERATION STATUS
----------------------------- */

generateButton.onclick = () => {
    const text = handwritingText.value.trim();

    if (!text) {
        status.textContent = "Enter some text first.";
        return;
    }

    if (!extractedData) {
        status.textContent = "Upload your Penvy handwriting sample first.";
        return;
    }

    status.textContent =
        "Your handwriting strokes have been extracted, but the Penvy " +
        "letter-to-glyph mapping and native Goodnotes writer are not " +
        "implemented yet. No fake .goodnotes file has been created.";
};


/* -----------------------------
   START
----------------------------- */

setupCanvas();
