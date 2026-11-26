let documentFile = null;

let goodnotes = null;

let drawing = false;

let tool = "pen";

let currentStroke = null;

const strokes = [];


const canvas =
    document.getElementById("pageCanvas");

const ctx =
    canvas.getContext("2d");


const templateInput =
    document.getElementById("templateInput");

const templateInfo =
    document.getElementById("templateInfo");

const status =
    document.getElementById("status");

const penButton =
    document.getElementById("penButton");

const eraserButton =
    document.getElementById("eraserButton");

const penWidth =
    document.getElementById("penWidth");

const penColor =
    document.getElementById("penColor");

const clearButton =
    document.getElementById("clearButton");

const generateButton =
    document.getElementById("generateButton");


/* --------------------------------
   CANVAS
-------------------------------- */


function setupCanvas() {

    const scale =
        window.devicePixelRatio || 1;

    canvas.width =
        794 * scale;

    canvas.height =
        1123 * scale;

    ctx.scale(
        scale,
        scale
    );

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    clearCanvas();
}


function clearCanvas() {

    ctx.fillStyle = "white";

    ctx.fillRect(
        0,
        0,
        794,
        1123
    );

    strokes.length = 0;
}


function canvasPosition(event) {

    const rect =
        canvas.getBoundingClientRect();

    return {

        x:
            (event.clientX - rect.left)
            * (794 / rect.width),

        y:
            (event.clientY - rect.top)
            * (1123 / rect.height)

    };
}


/* --------------------------------
   DRAWING
-------------------------------- */


canvas.addEventListener(
    "pointerdown",
    event => {

        drawing = true;

        canvas.setPointerCapture(
            event.pointerId
        );

        const p =
            canvasPosition(event);

        currentStroke = {

            points: [p],

            width:
                Number(penWidth.value),

            color:
                penColor.value

        };

        ctx.beginPath();

        ctx.moveTo(
            p.x,
            p.y
        );
    }
);


canvas.addEventListener(
    "pointermove",
    event => {

        if (!drawing) {
            return;
        }

        const p =
            canvasPosition(event);

        currentStroke.points.push(p);


        if (tool === "eraser") {

            ctx.save();

            ctx.globalCompositeOperation =
                "destination-out";

            ctx.lineWidth =
                Number(penWidth.value) * 5;

            ctx.lineTo(
                p.x,
                p.y
            );

            ctx.stroke();

            ctx.restore();

        } else {

            ctx.strokeStyle =
                penColor.value;

            ctx.lineWidth =
                Number(penWidth.value);

            ctx.lineTo(
                p.x,
                p.y
            );

            ctx.stroke();
        }
    }
);


function finishStroke() {

    if (!drawing) {
        return;
    }

    drawing = false;

    if (
        currentStroke &&
        currentStroke.points.length > 1
    ) {

        strokes.push(
            currentStroke
        );
    }

    currentStroke = null;
}


canvas.addEventListener(
    "pointerup",
    finishStroke
);

canvas.addEventListener(
    "pointercancel",
    finishStroke
);


/* --------------------------------
   TOOLS
-------------------------------- */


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


clearButton.onclick = () => {

    clearCanvas();

};


/* --------------------------------
   TEMPLATE LOADING
-------------------------------- */


templateInput.addEventListener(
    "change",
    async event => {

        const file =
            event.target.files[0];

        if (!file) {
            return;
        }

        try {

            status.textContent =
                "Loading Goodnotes file...";

            const buffer =
                await file.arrayBuffer();

            goodnotes =
                new GoodnotesDocument(
                    buffer
                );

            await goodnotes.load();

            documentFile = file;

            const entries =
                await goodnotes.inspect();

            templateInfo.classList.remove(
                "hidden"
            );

            templateInfo.innerHTML = `
                <strong>${escapeHTML(file.name)}</strong>
                <br>
                ${entries.length} archive entries
                <br>
                ${(file.size / 1024).toFixed(1)} KB
            `;

            status.textContent =
                "Goodnotes template loaded.";

        } catch (error) {

            console.error(error);

            status.textContent =
                "Could not read this .goodnotes file.";

        }
    }
);


/* --------------------------------
   EXPORT
-------------------------------- */


generateButton.onclick =
    async () => {

        if (!goodnotes) {

            status.textContent =
                "Please upload a Goodnotes template first.";

            return;
        }


        try {

            status.textContent =
                "Generating notebook...";


            /*
             * Store our editor data inside the archive.
             *
             * This is intentionally a separate namespace.
             *
             * Later this data will be converted into the
             * native Goodnotes protobuf/event structures.
             */

            const editorData = {

                version: 1,

                documentName:
                    document.getElementById(
                        "documentName"
                    ).value,

                pageCount:
                    Number(
                        document.getElementById(
                            "pageCount"
                        ).value
                    ),

                page: {

                    width: 794,

                    height: 1123,

                    strokes

                }

            };


            goodnotes.addFile(

                "goodnotes-generator/editor.json",

                JSON.stringify(
                    editorData,
                    null,
                    2
                )

            );


            const blob =
                await goodnotes.export();


            const name =
                sanitizeFilename(
                    editorData.documentName
                ) + ".goodnotes";


            downloadBlob(
                blob,
                name
            );


            status.textContent =
                "Done.";

        } catch (error) {

            console.error(error);

            status.textContent =
                "Generation failed: " +
                error.message;
        }
    };


/* --------------------------------
   HELPERS
-------------------------------- */


function sanitizeFilename(name) {

    return name

        .trim()

        .replace(
            /[<>:"/\\|?*]/g,
            "_"
        )

        .replace(
            /\s+/g,
            " "
        )

        || "My Notes";
}


function downloadBlob(
    blob,
    filename
) {

    const url =
        URL.createObjectURL(blob);

    const a =
        document.createElement("a");

    a.href = url;

    a.download = filename;

    document.body.appendChild(a);

    a.click();

    a.remove();

    URL.revokeObjectURL(url);
}


function escapeHTML(value) {

    return String(value)

        .replace(
            /&/g,
            "&amp;"
        )

        .replace(
            /</g,
            "&lt;"
        )

        .replace(
            />/g,
            "&gt;"
        )

        .replace(
            /"/g,
            "&quot;"
        )

        .replace(
            /'/g,
            "&#039;"
        );
}


setupCanvas();
