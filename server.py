
from __future__ import annotations

import os
import tempfile
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from goodnotes_re import GoodNotesDocument


app = FastAPI(title="Penvy Handwriting Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


MAX_FILE_SIZE = 40 * 1024 * 1024


def value_of(obj: Any, *names: str, default=None):
    """Read an attribute or dictionary field without assuming its type."""
    for name in names:
        if isinstance(obj, dict) and name in obj:
            return obj[name]

        if hasattr(obj, name):
            return getattr(obj, name)

    return default


def point_to_json(point: Any) -> dict:
    """Convert one parser point into browser-friendly coordinates."""
    if isinstance(point, dict):
        source = point
    else:
        source = {
            name: getattr(point, name)
            for name in (
                "x", "y", "pressure", "force",
                "timestamp", "time", "azimuth", "altitude"
            )
            if hasattr(point, name)
        }

    x = source.get("x")
    y = source.get("y")

    if x is None or y is None:
        return {}

    result = {
        "x": float(x),
        "y": float(y),
    }

    for key in ("pressure", "force", "timestamp", "time",
                "azimuth", "altitude"):
        if source.get(key) is not None:
            try:
                result[key] = float(source[key])
            except (TypeError, ValueError):
                pass

    return result


def stroke_to_json(stroke: Any) -> dict:
    points = value_of(stroke, "points", default=[]) or []

    converted_points = [
        point_to_json(point)
        for point in points
    ]

    converted_points = [
        point for point in converted_points
        if "x" in point and "y" in point
    ]

    color = value_of(
        stroke, "color_hex", "color", default="#202020"
    )

    width = value_of(
        stroke, "width", "line_width", "thickness", default=2
    )

    try:
        width = float(width)
    except (TypeError, ValueError):
        width = 2.0

    return {
        "id": str(value_of(stroke, "uuid", "id", default="")),
        "color": str(color),
        "width": width,
        "points": converted_points,
    }


@app.get("/api/health")
def health():
    return {
        "status": "online",
        "service": "Penvy Handwriting Service",
        "parser": "goodnotes_re",
    }


@app.post("/api/extract")
async def extract_handwriting(file: UploadFile = File(...)):
    filename = file.filename or ""

    if not filename.lower().endswith(".goodnotes"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a .goodnotes file."
        )

    content = await file.read()

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="The file is larger than 40 MB."
        )

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty."
        )

    temporary_path = None

    try:
        with tempfile.NamedTemporaryFile(
            suffix=".goodnotes",
            delete=False
        ) as temporary:
            temporary.write(content)
            temporary_path = Path(temporary.name)

        pages_output = []

        with GoodNotesDocument.open(str(temporary_path)) as document:
            pages = document.pages()

            for page in pages:
                dimensions = value_of(page, "dimensions")
                width = value_of(dimensions, "width", default=794)
                height = value_of(dimensions, "height", default=1123)

                strokes = [
                    stroke_to_json(stroke)
                    for stroke in (value_of(page, "strokes", default=[]) or [])
                ]

                strokes = [
                    stroke for stroke in strokes
                    if len(stroke["points"]) >= 1
                ]

                pages_output.append({
                    "index": int(value_of(page, "index", default=0)),
                    "width": float(width),
                    "height": float(height),
                    "strokes": strokes,
                })

        return {
            "filename": filename,
            "pageCount": len(pages_output),
            "strokeCount": sum(
                len(page["strokes"]) for page in pages_output
            ),
            "pages": pages_output,
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=422,
            detail=f"Goodnotes extraction failed: {error}"
        )

    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()
